import { type SafeUserInfo } from "@gamenite/shared";
import { RankingRepo, RankedMatchRepo, LeagueRepo, SeasonRepo } from "../repository.ts";
import { populateSafeUserInfo } from "./user.service.ts";
import type {
  RankedGameKey,
  RankingRecord,
  RankedMatchRecord,
  Division,
  RecordId,
} from "../models.ts";
import { getUserByUsername } from "./auth.service.ts";

const DEFAULT_ELO = 1000;

/**
 * Elo K-factor: flat 32 as per spec (configurable for tuning after live data).
 */
const K_FACTOR = 32;

/**
 * Division thresholds per spec:
 *   Bronze 0–999 | Silver 1000–1499 | Gold 1500–1999 |
 *   Platinum 2000–2499 | Diamond 2500+
 */
const DIVISION_THRESHOLDS: { division: Division; min: number; max: number }[] = [
  { division: "Bronze", min: 0, max: 999 },
  { division: "Silver", min: 1000, max: 1199 },
  { division: "Gold", min: 1200, max: 1399 },
  { division: "Platinum", min: 1400, max: 1599 },
  { division: "Diamond", min: 1600, max: Infinity },
];

/** All ranked game keys, used for iterating over a player's rankings. */
const ALL_RANKED_GAME_KEYS: RankedGameKey[] = ["nim", "guess", "connect4"];

export interface RankingInfo {
  rankingId: RecordId;
  userId: RecordId;
  user: SafeUserInfo;
  gameKey: RankedGameKey;
  eloRating: number;
  wins: number;
  losses: number;
  division: Division;
  leagueId: RecordId;
  seasonId: RecordId;
  matchHistory: RecordId[];
}

export interface RankedMatchInfo {
  matchId: RecordId;
  gameKey: RankedGameKey;
  players: RankedPlayerInfo[];
  winnerId: RecordId | null;
  eloChanges: Record<RecordId, number>;
  updatedRatings?: Record<RecordId, number>;
  status: "waiting" | "in_progress" | "completed";
  gameId?: RecordId;
  createdAt: Date;
  completedAt: Date | null;
}

export interface RankedPlayerInfo extends SafeUserInfo {
  userId: RecordId;
}

export interface EloUpdateResult {
  winnerId: RecordId;
  loserId: RecordId;
  winnerEloChange: number;
  loserEloChange: number;
  winnerNewElo: number;
  loserNewElo: number;
}

export interface LeagueStandingsEntry {
  rank: number;
  userId: RecordId;
  user: SafeUserInfo;
  eloRating: number;
  wins: number;
  losses: number;
}

export interface LeagueSummary {
  leagueId: RecordId;
  division: Division;
  eloMin: number;
  eloMax: number;
  playerCount: number;
}

/**
 * Determines a player's division based on their current Elo rating.
 *
 * @param elo - The player's current Elo rating
 * @returns The division the player belongs to
 */
export function getDivision(elo: number): Division {
  return (
    DIVISION_THRESHOLDS.find(({ min, max }) => elo >= min && elo <= max)?.division ?? "Diamond"
  );
}

/**
 * Calculates Elo changes for a match result using the spec Elo formula:
 *   E_A = 1 / (1 + 10^((R_B - R_A) / 1000))
 *   R_A' = R_A + K * (S_A - E_A)
 * At a 1000-point gap this yields ~91% expected win probability.
 *
 * @param winnerElo - Current Elo of the winner
 * @param loserElo - Current Elo of the loser
 * @returns The Elo delta for the winner (positive) and loser (negative)
 */
export function calculateEloChange(
  winnerElo: number,
  loserElo: number,
): { winnerDelta: number; loserDelta: number } {
  const expectedWinner = 1 / (1 + Math.pow(10, (loserElo - winnerElo) / 1000));
  const expectedLoser = 1 - expectedWinner;
  const winnerDelta = Math.round(K_FACTOR * (1 - expectedWinner));
  const loserDelta = Math.round(K_FACTOR * (0 - expectedLoser));
  return { winnerDelta, loserDelta };
}

/**
 * Populates a RankingInfo object from a stored RankingRecord.
 *
 * @param rankingId - The ID of the ranking record
 * @param record - The raw ranking record from the database
 * @returns A fully populated RankingInfo object
 */
async function populateRankingInfo(
  rankingId: RecordId,
  record: RankingRecord,
): Promise<RankingInfo> {
  return {
    rankingId,
    userId: record.userId,
    user: await populateSafeUserInfo(record.userId),
    gameKey: record.gameKey,
    eloRating: record.eloRating,
    wins: record.wins,
    losses: record.losses,
    division: getDivision(record.eloRating),
    leagueId: record.leagueId,
    seasonId: record.seasonId,
    matchHistory: record.matchHistory,
  };
}

/**
 * Populates a RankedMatchInfo object from a stored RankedMatchRecord.
 *
 * @param matchId - The ID of the match record
 * @param record - The raw match record from the database
 * @returns A fully populated RankedMatchInfo object
 */
async function populateMatchInfo(
  matchId: RecordId,
  record: RankedMatchRecord,
): Promise<RankedMatchInfo> {
  return {
    matchId,
    gameKey: record.gameKey,
    players: await Promise.all(
      record.players.map(async (userId) => ({
        userId,
        ...(await populateSafeUserInfo(userId)),
      })),
    ),
    winnerId: record.winnerId,
    eloChanges: record.eloChanges,
    updatedRatings: record.updatedRatings,
    status: record.status,
    gameId: record.gameId,
    createdAt: new Date(record.createdAt),
    completedAt: record.completedAt ? new Date(record.completedAt) : null,
  };
}

/**
 * Retrieves the currently active season.
 * If no active season exists, a default season is automatically created.
 *
 * @returns The active season ID and name.
 */
export async function getActiveSeason(): Promise<{ seasonId: RecordId; name: string }> {
  const keys = await SeasonRepo.getAllKeys();
  for (const key of keys) {
    const season = await SeasonRepo.get(key);
    if (season.active) return { seasonId: key, name: season.name };
  }
  return {
    seasonId: await SeasonRepo.add({
      name: "Season 1",
      startDate: new Date().toISOString(),
      endDate: null,
      active: true,
    }),
    name: "Season 1",
  };
}

/**
 * Creates a new season and marks all others as inactive.
 *
 * @param name - The name for the new season
 * @param startDate - When the season starts
 * @returns The ID of the newly created season
 */
export async function createSeason(name: string, startDate: Date): Promise<RecordId> {
  const keys = await SeasonRepo.getAllKeys();
  for (const key of keys) {
    const season = await SeasonRepo.get(key);
    if (season.active) {
      await SeasonRepo.set(key, { ...season, active: false, endDate: startDate.toISOString() });
    }
  }
  return SeasonRepo.add({
    name,
    startDate: startDate.toISOString(),
    endDate: null,
    active: true,
  });
}

/**
 * Finds the ranking record for a specific user and game in the active season.
 *
 * @param userId - The user to look up
 * @param gameKey - The game to look up the ranking for
 * @returns The ranking ID and populated info, or null if no ranking exists yet
 */
export async function findRanking(
  userId: RecordId,
  gameKey: RankedGameKey,
): Promise<{ rankingId: RecordId; info: RankingInfo } | null> {
  const { seasonId } = await getActiveSeason();
  const keys = await RankingRepo.getAllKeys();
  for (const key of keys) {
    const record = await RankingRepo.get(key);
    if (record.userId === userId && record.gameKey === gameKey && record.seasonId === seasonId) {
      return { rankingId: key, info: await populateRankingInfo(key, record) };
    }
  }
  return null;
}

/**
 * Gets or creates a ranking record for a player in the active season.
 * New players start at DEFAULT_ELO (1000), placing them in Silver division.
 *
 * @param userId - The user to get or create a ranking for
 * @param gameKey - The game to get or create the ranking for
 * @returns The ranking ID and populated info
 */
export async function getOrCreateRanking(
  userId: RecordId,
  gameKey: RankedGameKey,
): Promise<{ rankingId: RecordId; info: RankingInfo }> {
  const existing = await findRanking(userId, gameKey);
  if (existing) return existing;

  const { seasonId } = await getActiveSeason();

  // Find or create the appropriate league for this player's starting Elo
  const leagueId = await getOrCreateLeague(gameKey, seasonId, getDivision(DEFAULT_ELO));

  // Register the player in their starting league's playerIds
  const league = await LeagueRepo.get(leagueId);
  if (!league.playerIds.includes(userId)) {
    await LeagueRepo.set(leagueId, {
      ...league,
      playerIds: [...league.playerIds, userId],
    });
  }

  const record: RankingRecord = {
    userId,
    gameKey,
    eloRating: DEFAULT_ELO,
    wins: 0,
    losses: 0,
    leagueId,
    seasonId,
    matchHistory: [],
  };
  const rankingId = await RankingRepo.add(record);
  return { rankingId, info: await populateRankingInfo(rankingId, record) };
}

/**
 * Gets a player's ranking info by ranking ID.
 *
 * @param rankingId - The ID of the ranking record to retrieve
 * @returns The populated ranking info
 * @throws If no record exists for the given ID
 */
export async function getRankingById(rankingId: RecordId): Promise<RankingInfo> {
  const record = await RankingRepo.get(rankingId);
  return populateRankingInfo(rankingId, record);
}

/**
 * Returns all rankings for a given game in the active season, sorted by Elo descending.
 *
 * @param gameKey - The game to retrieve the leaderboard for
 * @returns A list of ranking infos sorted by Elo descending
 */
export async function getLeaderboard(gameKey: RankedGameKey): Promise<RankingInfo[]> {
  const { seasonId } = await getActiveSeason();
  const keys = await RankingRepo.getAllKeys();
  const results: RankingInfo[] = [];
  for (const key of keys) {
    const record = await RankingRepo.get(key);
    if (record.gameKey === gameKey && record.seasonId === seasonId) {
      results.push(await populateRankingInfo(key, record));
    }
  }
  return results.sort((a, b) => b.eloRating - a.eloRating);
}

/**
 * Returns all rankings across every ranked game for a given user in the active
 * season. Games with no ranking record are omitted. Used to power the
 * "league per game" section on a user profile.
 *
 * @param userId - The user to retrieve rankings for
 * @returns A list of ranking infos, one per game the player has ranked in
 */
export async function getAllRankingsForUser(userId: RecordId): Promise<RankingInfo[]> {
  const results = await Promise.all(
    ALL_RANKED_GAME_KEYS.map((gameKey) => findRanking(userId, gameKey)),
  );
  return results.filter(Boolean).map((r) => r!.info);
}

/**
 * Gets or creates a league for a given game, season, and division.
 *
 * @param gameKey - The game this league belongs to
 * @param seasonId - The season this league belongs to
 * @param division - The division tier for this league
 * @returns The ID of the existing or newly created league
 */
export async function getOrCreateLeague(
  gameKey: RankedGameKey,
  seasonId: RecordId,
  division: Division,
): Promise<RecordId> {
  const keys = await LeagueRepo.getAllKeys();
  for (const key of keys) {
    const league = await LeagueRepo.get(key);
    if (
      league.gameKey === gameKey &&
      league.seasonId === seasonId &&
      league.division === division
    ) {
      return key;
    }
  }
  const threshold = DIVISION_THRESHOLDS.find((t) => t.division === division)!;
  return LeagueRepo.add({
    division,
    gameKey,
    seasonId,
    eloMin: threshold.min,
    eloMax: threshold.max === Infinity ? 9999 : threshold.max,
    playerIds: [],
  });
}

/**
 * Moves a player to the correct league based on their updated Elo.
 * Removes them from their old league and adds them to their new one.
 *
 * @param userId - The player to reassign
 * @param gameKey - The game this league belongs to
 * @param seasonId - The season this league belongs to
 * @param oldLeagueId - The player's current league ID
 * @param newElo - The player's updated Elo rating
 * @returns The ID of the league the player now belongs to
 */
async function updatePlayerLeague(
  userId: RecordId,
  gameKey: RankedGameKey,
  seasonId: RecordId,
  oldLeagueId: RecordId,
  newElo: number,
): Promise<RecordId> {
  const newDivision = getDivision(newElo);
  const newLeagueId = await getOrCreateLeague(gameKey, seasonId, newDivision);

  if (oldLeagueId !== newLeagueId) {
    // Remove from old league
    const oldLeague = await LeagueRepo.get(oldLeagueId);
    await LeagueRepo.set(oldLeagueId, {
      ...oldLeague,
      playerIds: oldLeague.playerIds.filter((id) => id !== userId),
    });
    // Add to new league
    const newLeague = await LeagueRepo.get(newLeagueId);
    if (!newLeague.playerIds.includes(userId)) {
      await LeagueRepo.set(newLeagueId, {
        ...newLeague,
        playerIds: [...newLeague.playerIds, userId],
      });
    }
  }
  return newLeagueId;
}

/**
 * Returns a summary of every division in the active season for a given game,
 * ordered Bronze → Diamond. Used to populate a "pick a division" selector.
 *
 * @param gameKey - The game to retrieve leagues for
 * @returns A list of league summaries ordered Bronze → Diamond
 */
export async function getAllLeaguesForGame(gameKey: RankedGameKey): Promise<LeagueSummary[]> {
  const { seasonId } = await getActiveSeason();
  const keys = await LeagueRepo.getAllKeys();
  const summaries: LeagueSummary[] = [];

  for (const key of keys) {
    const league = await LeagueRepo.get(key);
    if (league.gameKey === gameKey && league.seasonId === seasonId) {
      summaries.push({
        leagueId: key,
        division: league.division,
        eloMin: league.eloMin,
        eloMax: league.eloMax,
        playerCount: league.playerIds.length,
      });
    }
  }

  const divisionOrder: Division[] = ["Bronze", "Silver", "Gold", "Platinum", "Diamond"];
  summaries.sort((a, b) => divisionOrder.indexOf(a.division) - divisionOrder.indexOf(b.division));
  return summaries;
}

/**
 * Returns the ordered standings for a single division within the active season.
 * Players are sorted by Elo descending; rank is 1-indexed.
 *
 * @param gameKey - The game to retrieve standings for
 * @param division - The division tier to retrieve standings for
 * @returns A ranked list of players in the division, sorted by Elo descending
 */
export async function getLeagueStandings(
  gameKey: RankedGameKey,
  division: Division,
): Promise<LeagueStandingsEntry[]> {
  const { seasonId } = await getActiveSeason();

  const leagueKeys = await LeagueRepo.getAllKeys();
  let leaguePlayerIds: RecordId[] = [];
  for (const key of leagueKeys) {
    const league = await LeagueRepo.get(key);
    if (
      league.gameKey === gameKey &&
      league.seasonId === seasonId &&
      league.division === division
    ) {
      leaguePlayerIds = league.playerIds;
      break;
    }
  }

  if (leaguePlayerIds.length === 0) return [];

  const rankingKeys = await RankingRepo.getAllKeys();
  const entries: Omit<LeagueStandingsEntry, "rank">[] = [];

  for (const key of rankingKeys) {
    const record = await RankingRepo.get(key);
    if (
      record.gameKey === gameKey &&
      record.seasonId === seasonId &&
      leaguePlayerIds.includes(record.userId)
    ) {
      entries.push({
        userId: record.userId,
        user: await populateSafeUserInfo(record.userId),
        eloRating: record.eloRating,
        wins: record.wins,
        losses: record.losses,
      });
    }
  }

  entries.sort((a, b) => b.eloRating - a.eloRating);
  return entries.map((e, i) => ({ rank: i + 1, ...e }));
}

/**
 * Creates a new ranked match record with status "waiting".
 *
 * @param userId - The player creating the match
 * @param gameKey - Which game this match is for
 * @param createdAt - When the match was created
 * @returns The new match info
 */
export async function createRankedMatch(
  userId: RecordId,
  gameKey: RankedGameKey,
  createdAt: Date,
  challengedUsername?: string,
): Promise<RankedMatchInfo> {
  // Ensure the player has a ranking before creating a match
  await getOrCreateRanking(userId, gameKey);
  const record: RankedMatchRecord = {
    gameKey,
    players: [userId],
    winnerId: null,
    eloChanges: {},
    ranked: true,
    status: "waiting",
    createdAt: createdAt.toISOString(),
    completedAt: null,
    challengedUsername,
  };
  const matchId = await RankedMatchRepo.add(record);
  return populateMatchInfo(matchId, record);
}

/**
 * Adds a second player to a waiting ranked match, setting status to "in_progress".
 * Validates that both players are in the same league division before allowing
 * the match to start — players may only compete within their own division.
 *
 * @param matchId - The match to join
 * @param userId - The joining player
 * @returns The updated match info
 * @throws If the match is not found, not waiting, the player is already in it,
 *         or the players are in different divisions
 */
export async function joinRankedMatch(
  matchId: RecordId,
  userId: RecordId,
): Promise<RankedMatchInfo> {
  const match = await RankedMatchRepo.find(matchId);
  if (!match) throw new Error(`Ranked match ${matchId} not found`);
  if (match.status !== "waiting") throw new Error(`Match ${matchId} is not open to join`);
  if (match.players.includes(userId)) throw new Error(`Player already in match ${matchId}`);

  // Friend challenges: only invited players can join private games
  const challengedUsername: string | undefined = match.challengedUsername;
  if (challengedUsername) {
    const challengedUser = await getUserByUsername(challengedUsername);
    if (!challengedUser || challengedUser.userId !== userId) {
      throw new Error(
        "This match is a private challenge and can only be joined by the invited player",
      );
    }
  }

  // Get or create rankings for both players
  const creatorRanking = await getOrCreateRanking(match.players[0], match.gameKey);
  const joinerRanking = await getOrCreateRanking(userId, match.gameKey);

  // Validate that both players are in the same division, only enforce for open matches, not friend challenges
  if (!match.challengedUsername) {
    const creatorDivision = creatorRanking.info.division;
    const joinerDivision = joinerRanking.info.division;
    if (creatorDivision !== joinerDivision) {
      throw new Error(
        `Division mismatch: you are in ${joinerDivision} but this match requires ${creatorDivision} players`,
      );
    }
  }

  const updated: RankedMatchRecord = {
    ...match,
    players: [...match.players, userId],
    status: "in_progress",
  };
  await RankedMatchRepo.set(matchId, updated);
  return populateMatchInfo(matchId, updated);
}

/**
 * Records the result of a completed ranked match and updates both players'
 * Elo ratings, win/loss records, match histories, and league assignments.
 *
 * @param matchId - The match to complete
 * @param winnerId - The player who won
 * @param completedAt - When the match ended
 * @returns The Elo update result with both players' changes
 * @throws If the match is not found, already completed, or the winner is not a player
 */
export async function recordMatchResult(
  matchId: RecordId,
  winnerId: RecordId,
  completedAt: Date,
): Promise<EloUpdateResult> {
  const match = await RankedMatchRepo.find(matchId);
  if (!match) throw new Error(`Ranked match ${matchId} not found`);
  if (match.status === "completed") throw new Error(`Match ${matchId} already completed`);
  if (!match.players.includes(winnerId)) throw new Error(`Winner ${winnerId} not in match`);

  const loserId = match.players.find((id) => id !== winnerId)!;

  // Get current rankings for both players
  const winnerRanking = await getOrCreateRanking(winnerId, match.gameKey);
  const loserRanking = await getOrCreateRanking(loserId, match.gameKey);

  const winnerElo = winnerRanking.info.eloRating;
  const loserElo = loserRanking.info.eloRating;

  // Calculate Elo deltas
  const { winnerDelta, loserDelta } = calculateEloChange(winnerElo, loserElo);
  const winnerNewElo = winnerElo + winnerDelta;
  const loserNewElo = loserElo + loserDelta;

  // Update winner ranking
  const winnerRecord = await RankingRepo.get(winnerRanking.rankingId);
  const winnerNewLeagueId = await updatePlayerLeague(
    winnerId,
    match.gameKey,
    winnerRecord.seasonId,
    winnerRecord.leagueId,
    winnerNewElo,
  );
  await RankingRepo.set(winnerRanking.rankingId, {
    ...winnerRecord,
    eloRating: winnerNewElo,
    wins: winnerRecord.wins + 1,
    leagueId: winnerNewLeagueId,
    matchHistory: [...winnerRecord.matchHistory, matchId],
  });

  // Update loser ranking
  const loserRecord = await RankingRepo.get(loserRanking.rankingId);
  const loserNewLeagueId = await updatePlayerLeague(
    loserId,
    match.gameKey,
    loserRecord.seasonId,
    loserRecord.leagueId,
    loserNewElo,
  );
  await RankingRepo.set(loserRanking.rankingId, {
    ...loserRecord,
    eloRating: Math.max(0, loserNewElo),
    losses: loserRecord.losses + 1,
    leagueId: loserNewLeagueId,
    matchHistory: [...loserRecord.matchHistory, matchId],
  });

  // Mark match as completed
  await RankedMatchRepo.set(matchId, {
    ...match,
    winnerId,
    eloChanges: { [winnerId]: winnerDelta, [loserId]: loserDelta },
    updatedRatings: { [winnerId]: winnerNewElo, [loserId]: loserNewElo },
    status: "completed",
    completedAt: completedAt.toISOString(),
  });

  return {
    winnerId,
    loserId,
    winnerEloChange: winnerDelta,
    loserEloChange: loserDelta,
    winnerNewElo,
    loserNewElo,
  };
}

/**
 * Retrieves a ranked match by ID.
 *
 * @param matchId - The ID of the match to retrieve
 * @returns The populated match info, or null if not found
 */
export async function getRankedMatchById(matchId: RecordId): Promise<RankedMatchInfo | null> {
  const match = await RankedMatchRepo.find(matchId);
  if (!match) return null;
  return populateMatchInfo(matchId, match);
}

/**
 * Returns a player's full ranked match history for a given game.
 *
 * @param userId - The player to retrieve history for
 * @param gameKey - The game to retrieve match history for
 * @returns A list of populated match infos in chronological order, or an empty
 *          array if the player has no ranking record for this game
 */
export async function getMatchHistory(
  userId: RecordId,
  gameKey: RankedGameKey,
): Promise<RankedMatchInfo[]> {
  const ranking = await findRanking(userId, gameKey);
  if (!ranking) return [];
  const matches = await Promise.all(
    ranking.info.matchHistory.map((matchId) => RankedMatchRepo.get(matchId)),
  );
  return Promise.all(
    matches.map((match, i) => populateMatchInfo(ranking.info.matchHistory[i], match)),
  );
}

/**
 * Returns all open ranked matches that a player is eligible to join —
 * i.e. matches with status "waiting" for the same game and division.
 * If the player has no ranking yet, they are auto-placed at Silver (DEFAULT_ELO).
 *
 * @param userId - The player looking for a match
 * @param gameKey - The game to find matches for
 * @returns A list of eligible waiting matches
 */

// add a stale match guard: if a match has been waiting for more than 10 min,
// it's likely the creator abandoned it, so we can ignore it in the eligible list
const STALE_MATCH_MINUTES = 10;

export async function getEligibleMatches(
  userId: RecordId,
  gameKey: RankedGameKey,
): Promise<RankedMatchInfo[]> {
  const ranking = await getOrCreateRanking(userId, gameKey);
  const playerDivision = ranking.info.division;

  const keys = await RankedMatchRepo.getAllKeys();
  const now = Date.now();

  // Fetch all matches in parallel instead of sequentially
  const allMatches = await Promise.all(
    keys.map(async (key) => ({ key, match: await RankedMatchRepo.find(key) })),
  );

  // Filter down to candidates before making any more DB calls
  const candidates = allMatches.filter(({ match }) => {
    if (!match) return false;
    if (match.status !== "waiting") return false;
    if (match.gameKey !== gameKey) return false;
    if (match.players.includes(userId)) return false;
    if (match.challengedUsername) return false; // skip private challenges

    // Skip stale matches-creator likely abandoned
    const ageMinutes = (now - new Date(match.createdAt).getTime()) / 60000;
    if (ageMinutes > STALE_MATCH_MINUTES) return false;

    return true;
  });

  // Only now fetch creator rankings, and only for candidates
  const eligible: RankedMatchInfo[] = [];
  for (const { key, match } of candidates) {
    const creatorRanking = await findRanking(match!.players[0], gameKey);
    // Use getDivision on raw elo if ranking doesn't exist yet
    const creatorDivision = creatorRanking?.info.division ?? getDivision(DEFAULT_ELO);
    if (creatorDivision === playerDivision) {
      eligible.push(await populateMatchInfo(key, match!));
    }
  }

  return eligible;
}

/**
 * Gets all pending matches where the challengedUsername matches the current user
 *
 * @param username the username to be checked against challengedUsername; the invited player
 * @returns an array of RankedMatchInfo for every match the user was invited to
 */
export async function getPendingChallenges(username: string): Promise<RankedMatchInfo[]> {
  const keys = await RankedMatchRepo.getAllKeys();
  const challenges: RankedMatchInfo[] = [];

  for (const key of keys) {
    const match = await RankedMatchRepo.find(key);
    if (!match) continue;
    if (match.status !== "waiting") continue;
    if (match.challengedUsername !== username) continue;
    challenges.push(await populateMatchInfo(key, match));
  }

  return challenges;
}
