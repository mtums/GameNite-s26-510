import { withAuth } from "@gamenite/shared";
import { type RestAPI } from "../types.ts";
import { checkAuth, getUserByUsername } from "../services/auth.service.ts";
import {
  createRankedMatch,
  joinRankedMatch,
  recordMatchResult,
  getRankedMatchById,
  getLeaderboard,
  getMatchHistory,
  findRanking,
  getAllRankingsForUser,
  getLeagueStandings,
  getAllLeaguesForGame,
  getEligibleMatches,
  getPendingChallenges,
} from "../services/ranking.service.ts";
import { z } from "zod";
import type { Division } from "../models.ts";
import { createGame, joinGame } from "../services/game.service.ts";
import { RankedMatchRepo } from "../repository.ts";

// zod validation
const zRankedGameKey = z.enum(["nim", "guess", "connect4"]);
const zDivision = z.enum(["Bronze", "Silver", "Gold", "Platinum", "Diamond"]);

const zCreateMatchPayload = z.object({
  gameKey: zRankedGameKey,
  challengedUsername: z.string().optional(),
});

const zRecordResultPayload = z.object({
  winnerId: z.string(),
});

/**
 * POST /api/ranking/match/create
 * Creates a new ranked match for the authenticated user.
 */
export const postCreateMatch: RestAPI = async (req, res) => {
  const body = withAuth(zCreateMatchPayload).safeParse(req.body);
  if (!body.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  const match = await createRankedMatch(
    user.userId,
    body.data.payload.gameKey,
    new Date(),
    body.data.payload.challengedUsername,
  );
  res.send(match);
};

// can add gameId into response
/**
 * POST /api/ranking/match/:matchId/join
 * Joins an existing ranked match as the second player.
 */
export const postJoinMatch: RestAPI<object, { matchId: string }> = async (req, res) => {
  const body = withAuth(z.object({})).safeParse(req.body);
  if (!body.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  try {
    const match = await joinRankedMatch(req.params.matchId, user.userId);
    // Once both players have joined, create a real GameNite game for them to play

    if (match.gameKey === "nim" || match.gameKey === "guess" || match.gameKey === "connect4") {
      const creator = await getUserByUsername(match.players[0].username);
      if (creator) {
        const game = await createGame(
          { userId: creator.userId, username: creator.username },
          match.gameKey,
          new Date(),
        );
        await joinGame(game.gameId, { userId: user.userId, username: user.username });

        // Save gameId onto the ranked match record so GET match/:matchId can return it
        const matchRecord = await RankedMatchRepo.find(req.params.matchId);
        if (matchRecord) {
          await RankedMatchRepo.set(req.params.matchId, { ...matchRecord, gameId: game.gameId });
        }
        res.send({ ...match, gameId: game.gameId });
        return;
      }
    }
    res.send(match);
  } catch (err) {
    res.status(400).send({ error: (err as Error).message });
  }
};

/**
 * POST /api/ranking/match/:matchId/result
 * Records the result of a completed ranked match and updates Elo ratings.
 */
export const postMatchResult: RestAPI<object, { matchId: string }> = async (req, res) => {
  const body = withAuth(zRecordResultPayload).safeParse(req.body);
  if (!body.success) {
    res.status(400).send({ error: "Poorly-formed request" });
    return;
  }

  const user = await checkAuth(body.data.auth);
  if (!user) {
    res.status(403).send({ error: "Invalid credentials" });
    return;
  }

  try {
    const result = await recordMatchResult(
      req.params.matchId,
      body.data.payload.winnerId,
      new Date(),
    );
    res.send(result);
  } catch (err) {
    res.status(400).send({ error: (err as Error).message });
  }
};

/**
 * GET /api/ranking/match/:matchId
 * Returns information about a specific ranked match.
 */
export const getMatch: RestAPI<object, { matchId: string }> = async (req, res) => {
  const match = await getRankedMatchById(req.params.matchId);
  if (!match) {
    res.status(404).send({ error: "Match not found" });
    return;
  }
  res.send(match);
};

//create new game id
/**
 * GET /api/ranking/leaderboard/:gameKey
 * Returns the global leaderboard for a given game, sorted by Elo descending.
 */
export const getLeaderboardByGame: RestAPI<object, { gameKey: string }> = async (req, res) => {
  const gameKey = zRankedGameKey.safeParse(req.params.gameKey);
  if (!gameKey.success) {
    res.status(400).send({ error: "Invalid game key" });
    return;
  }
  res.send(await getLeaderboard(gameKey.data));
};

// ─── Player ranking / profile endpoints ──────────────────────────────────────

/**
 * GET /api/ranking/player/:username
 * Returns all game rankings for a player — one entry per ranked game they
 * have played. Each entry includes division and leagueId, so the frontend
 * can render a "league per game" section on the user profile.
 *
 * Returns an empty array (not 404) when the player has no ranked history.
 */
export const getAllPlayerRankings: RestAPI<object, { username: string }> = async (req, res) => {
  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }
  res.send(await getAllRankingsForUser(user.userId));
};

/**
 * GET /api/ranking/player/:username/:gameKey
 * Returns the ranking info for a specific player and game.
 */
export const getPlayerRanking: RestAPI<object, { username: string; gameKey: string }> = async (
  req,
  res,
) => {
  const gameKey = zRankedGameKey.safeParse(req.params.gameKey);
  if (!gameKey.success) {
    res.status(400).send({ error: "Invalid game key" });
    return;
  }

  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }

  const ranking = await findRanking(user.userId, gameKey.data);
  if (!ranking) {
    res.status(404).send({ error: "No ranking found for this player and game" });
    return;
  }
  res.send(ranking.info);
};

/**
 * GET /api/ranking/player/:username/:gameKey/history
 * Returns a player's ranked match history for a given game.
 */
export const getPlayerHistory: RestAPI<object, { username: string; gameKey: string }> = async (
  req,
  res,
) => {
  const gameKey = zRankedGameKey.safeParse(req.params.gameKey);
  if (!gameKey.success) {
    res.status(400).send({ error: "Invalid game key" });
    return;
  }

  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }

  res.send(await getMatchHistory(user.userId, gameKey.data));
};

// ─── League endpoints ─────────────────────────────────────────────────────────

/**
 * GET /api/ranking/leagues/:gameKey
 * Returns a summary of every active-season league for the given game,
 * including player counts, ordered Bronze → Diamond.
 */
export const getLeaguesByGame: RestAPI<object, { gameKey: string }> = async (req, res) => {
  const gameKey = zRankedGameKey.safeParse(req.params.gameKey);
  if (!gameKey.success) {
    res.status(400).send({ error: "Invalid game key" });
    return;
  }
  res.send(await getAllLeaguesForGame(gameKey.data));
};

/**
 * GET /api/ranking/leagues/:gameKey/:division
 * Returns the ordered standings for a single division in the active season.
 * Players are sorted by Elo descending with a 1-indexed rank field.
 */
export const getLeagueStandingsByDivision: RestAPI<
  object,
  { gameKey: string; division: string }
> = async (req, res) => {
  const gameKey = zRankedGameKey.safeParse(req.params.gameKey);
  if (!gameKey.success) {
    res.status(400).send({ error: "Invalid game key" });
    return;
  }

  const division = zDivision.safeParse(req.params.division);
  if (!division.success) {
    res
      .status(400)
      .send({ error: "Invalid division. Must be Bronze | Silver | Gold | Platinum | Diamond" });
    return;
  }

  res.send(await getLeagueStandings(gameKey.data, division.data as Division));
};

/**
 * GET /api/ranking/match/eligible/:username/:gameKey
 * Returns all open ranked matches that the given player is eligible to join —
 * i.e. waiting matches in the same game and division as the player.
 * If the player has no ranking yet, they are auto-placed at Silver (1000 Elo).
 *
 * @param username - The username of the player looking for a match
 * @param gameKey - The game to find eligible matches for
 * @returns A list of waiting RankedMatchInfo objects the player can join,
 *          or an empty array if none exist
 */
export const getEligibleMatchesForPlayer: RestAPI<
  object,
  { username: string; gameKey: string }
> = async (req, res) => {
  const gameKey = zRankedGameKey.safeParse(req.params.gameKey);
  if (!gameKey.success) {
    res.status(400).send({ error: "Invalid game key" });
    return;
  }
  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }
  res.send(await getEligibleMatches(user.userId, gameKey.data));
};

// ─── Friend challenge endpoints ─────────────────────────────────────────────────────────
/**
 * GET /api/ranking/match/challenges/:username
 * Returns all pending ranked match challenges for the given player.
 */
export const getPendingChallengesForPlayer: RestAPI<object, { username: string }> = async (
  req,
  res,
) => {
  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }
  res.send(await getPendingChallenges(req.params.username));
};
