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

const DEFAULT_ELO = 1000;

/**
 * Elo K-factor: controls how much a single match can shift a player's rating.
 * We use 32 for players below 1200, 24 above
 */
function kFactor(elo: number): number {
  return elo < 1200 ? 32 : 24;
}

/**
 * Division thresholds - a player's division is determined by their Elo rating
 */
const DIVISION_THRESHOLDS: { division: Division; min: number; max: number }[] = [
  { division: "Bronze", min: 0, max: 999 },
  { division: "Silver", min: 1000, max: 1199 },
  { division: "Gold", min: 1200, max: 1399 },
  { division: "Platinum", min: 1400, max: 1599 },
  { division: "Diamond", min: 1600, max: Infinity },
];

export interface RankingInfo {
  rankingId: RecordId;
  userId: RecordId;
  user: SafeUserInfo;
  gameKey: RankedGameKey;
  eloRating: number;
  wins: number;
  losses: number;
  division: Division;
  seasonId: RecordId;
  matchHistory: RecordId[];
}

export interface RankedMatchInfo {
  matchId: RecordId;
  gameKey: RankedGameKey;
  players: SafeUserInfo[];
  winnerId: RecordId | null;
  eloChanges: Record<RecordId, number>;
  updatedRatings?: Record<RecordId, number>;
  status: "waiting" | "in_progress" | "completed";
  gameId?: RecordId;
  createdAt: Date;
  completedAt: Date | null;
}

export interface EloUpdateResult {
  winnerId: RecordId;
  loserId: RecordId;
  winnerEloChange: number;
  loserEloChange: number;
  winnerNewElo: number;
  loserNewElo: number;
}
/**
 * Determines a player's division based on their current Elo rating
 */
export function getDivision(elo: number): Division {
  for (const { division, min, max } of DIVISION_THRESHOLDS) {
    if (elo >= min && elo <= max) return division;
  }
  return "Diamond";
}

/**
 * Calculates Elo changes for a match result using the standard Elo formula:
 *   E_A = 1 / (1 + 10^((R_B - R_A) / 400))
 *   R_A' = R_A + K * (S_A - E_A)
 *
 * @param winnerElo - current Elo of the winner
 * @param loserElo - current Elo of the loser
 * @returns the Elo delta for winner (positive) and loser (negative)
 */
export function calculateEloChange(
  winnerElo: number,
  loserElo: number,
): { winnerDelta: number; loserDelta: number } {
  const expectedWinner = 1 / (1 + Math.pow(10, (loserElo - winnerElo) / 400));
  const expectedLoser = 1 - expectedWinner;
  const winnerDelta = Math.round(kFactor(winnerElo) * (1 - expectedWinner));
  const loserDelta = Math.round(kFactor(loserElo) * (0 - expectedLoser));
  return { winnerDelta, loserDelta };
}

/**
 * Populates a RankingInfo object from a stored RankingRecord.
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
    seasonId: record.seasonId,
    matchHistory: record.matchHistory,
  };
}

/**
 * Populates a RankedMatchInfo object from a stored RankedMatchRecord.
 */
async function populateMatchInfo(
  matchId: RecordId,
  record: RankedMatchRecord,
): Promise<RankedMatchInfo> {
  return {
    matchId,
    gameKey: record.gameKey,
    players: await Promise.all(record.players.map(populateSafeUserInfo)),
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
 * Returns the currently active season, or throws if none exists.
 */
export async function getActiveSeason(): Promise<{ seasonId: RecordId; name: string }> {
  const keys = await SeasonRepo.getAllKeys();
  for (const key of keys) {
    const season = await SeasonRepo.get(key);
    if (season.active) return { seasonId: key, name: season.name };
  }
  throw new Error("No active season found");
}

/**
 * Creates a new season and marks all others as inactive.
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
 * Returns null if no ranking exists yet.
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
 * New players start at DEFAULT_ELO (1000) in Silver division.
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
 * Gets a player's ranking info by ranking id.
 */
export async function getRankingById(rankingId: RecordId): Promise<RankingInfo> {
  const record = await RankingRepo.get(rankingId);
  return populateRankingInfo(rankingId, record);
}

/**
 * Returns all rankings for a given game in the active season, sorted by Elo descending.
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
 * Gets or creates a league for a given game, season, and division.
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
 * Creates a new ranked match record with status "waiting".
 *
 * @param userId - The player creating the match
 * @param gameKey - Which game this match is for
 * @param createdAt - When the match was created
 * @returns the new match info
 */
export async function createRankedMatch(
  userId: RecordId,
  gameKey: RankedGameKey,
  createdAt: Date,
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
  };
  const matchId = await RankedMatchRepo.add(record);
  return populateMatchInfo(matchId, record);
}

/**
 * Adds a second player to a waiting ranked match, setting status to "in_progress".
 *
 * @param matchId - The match to join
 * @param userId - The joining player
 * @returns the updated match info
 * @throws if the match is not found, not waiting, or the player is already in it
 */
export async function joinRankedMatch(
  matchId: RecordId,
  userId: RecordId,
): Promise<RankedMatchInfo> {
  const match = await RankedMatchRepo.find(matchId);
  if (!match) throw new Error(`Ranked match ${matchId} not found`);
  if (match.status !== "waiting") throw new Error(`Match ${matchId} is not open to join`);
  if (match.players.includes(userId)) throw new Error(`Player already in match ${matchId}`);

  await getOrCreateRanking(userId, match.gameKey);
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
 * @returns the Elo update result with both players' changes
 * @throws if the match is not found, already completed, or the winner is not a player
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
 * Retrieves a ranked match by id.
 */
export async function getRankedMatchById(matchId: RecordId): Promise<RankedMatchInfo | null> {
  const match = await RankedMatchRepo.find(matchId);
  if (!match) return null;
  return populateMatchInfo(matchId, match);
}

/**
 * Returns a player's full ranked match history for a given game.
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
