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
} from "../services/ranking.service.ts";
import { z } from "zod";
import { createGame, joinGame } from "../services/game.service.ts";
import { RankedMatchRepo } from "../repository.ts";

// zod validation
const zRankedGameKey = z.enum(["nim", "guess", "connect4"]);

const zCreateMatchPayload = z.object({
  gameKey: zRankedGameKey,
});

const zRecordResultPayload = z.union([
  z.object({ winnerId: z.string() }),
  z.object({ winnerUsername: z.string() }),
]);

/**
 * POST /api/ranking/match/create
 * creates a new ranked match for the authenticated user.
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
  const match = await createRankedMatch(user.userId, body.data.payload.gameKey, new Date());
  res.send(match);
};

// can add gameId into response
/**
 * POST /api/ranking/match/:matchId/join
 * joins an existing ranked match as the second player.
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

    // add connect4 once merged into main
    if (match.gameKey === "nim" || match.gameKey === "guess") {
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
 * records the result of a completed ranked match and updates Elo ratings.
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

  let winnerId: string;

  if ("winnerId" in body.data.payload) {
    winnerId = body.data.payload.winnerId;
  } else {
    const winner = await getUserByUsername(body.data.payload.winnerUsername);
    if (!winner) {
      res.status(404).send({ error: "Winner not found" });
      return;
    }
    winnerId = winner.userId;
  }

  try {
    const result = await recordMatchResult(req.params.matchId, winnerId, new Date());
    res.send(result);
  } catch (err) {
    res.status(400).send({ error: (err as Error).message });
  }
};

/**
 * GET /api/ranking/match/:matchId
 * returns information about a specific ranked match.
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
 * returns the global leaderboard for a given game, sorted by Elo descending.
 */
export const getLeaderboardByGame: RestAPI<object, { gameKey: string }> = async (req, res) => {
  const gameKey = zRankedGameKey.safeParse(req.params.gameKey);
  if (!gameKey.success) {
    res.status(400).send({ error: "Invalid game key" });
    return;
  }
  const leaderboard = await getLeaderboard(gameKey.data);
  res.send(leaderboard);
};

/**
 * GET /api/ranking/player/:username/:gameKey
 * returns the ranking info for a specific player and game.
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
  const { getUserByUsername } = await import("../services/auth.service.ts");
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
 * returns a player's ranked match history for a given game.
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
  const { getUserByUsername } = await import("../services/auth.service.ts");
  const user = await getUserByUsername(req.params.username);
  if (!user) {
    res.status(404).send({ error: "User not found" });
    return;
  }

  const history = await getMatchHistory(user.userId, gameKey.data);
  res.send(history);
};
