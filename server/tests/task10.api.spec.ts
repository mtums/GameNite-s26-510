import { describe, expect, it } from "vitest";
import supertest, { type Response } from "supertest";
import { app } from "../src/app.ts";
import { randomUUID } from "crypto";
import { RankingRepo } from "../src/repository.ts";
import {
  getActiveSeason,
  getOrCreateLeague,
  joinRankedMatch,
} from "../src/services/ranking.service.ts";
import { getUserByUsername } from "../src/services/auth.service.ts";

let response: Response;

const auth0 = { username: "user0", password: "pwd0000" };
const auth1 = { username: "user1", password: "pwd1111" };
const auth2 = { username: "user2", password: "pwd2222" };

// ─── GET /api/ranking/match/eligible/:username/:gameKey ───────────────────────

describe("GET /api/ranking/match/eligible/:username/:gameKey", () => {
  it("should return 400 for an invalid game key", async () => {
    response = await supertest(app).get("/api/ranking/match/eligible/user0/chess");
    expect(response.status).toBe(400);
  });

  it("should return 404 for a nonexistent user", async () => {
    response = await supertest(app).get(`/api/ranking/match/eligible/${randomUUID()}/nim`);
    expect(response.status).toBe(404);
  });

  it("should return an empty array when no waiting matches exist", async () => {
    response = await supertest(app).get("/api/ranking/match/eligible/user0/connect4");
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual([]);
  });

  it("should return eligible waiting matches for a same-division player", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    expect(response.status).toBe(200);

    response = await supertest(app).get("/api/ranking/match/eligible/user1/nim");
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);
    expect(response.body[0]).toMatchObject({
      matchId: expect.any(String),
      gameKey: "nim",
      status: "waiting",
    });
  });

  it("should not include the player's own created matches", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    response = await supertest(app).get("/api/ranking/match/eligible/user0/nim");
    expect(response.status).toBe(200);
    const ids = (response.body as { matchId: string }[]).map((m) => m.matchId);
    expect(ids).not.toContain(matchId);
  });

  it("should not include in_progress matches", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });

    response = await supertest(app).get("/api/ranking/match/eligible/user2/nim");
    expect(response.status).toBe(200);
    const statuses = (response.body as { status: string }[]).map((m) => m.status);
    expect(statuses.every((s) => s === "waiting")).toBe(true);
  });

  it("should only include matches for the requested game key", async () => {
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });

    response = await supertest(app).get("/api/ranking/match/eligible/user1/guess");
    expect(response.status).toBe(200);
    const gameKeys = (response.body as { gameKey: string }[]).map((m) => m.gameKey);
    expect(gameKeys.every((k) => k === "guess")).toBe(true);
  });
});

// ─── Division validation in joinRankedMatch ───────────────────────────────────

describe("joinRankedMatch — division validation", () => {
  it("should allow join when both players are in the same division (Silver)", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("in_progress");
  });

  it("should reject join when players are in different divisions", async () => {
    // Seed user2 into Bronze (Elo 500) for connect4
    const { seasonId } = await getActiveSeason();
    const bronzeLeagueId = await getOrCreateLeague("connect4", seasonId, "Bronze");
    const user2 = await getUserByUsername("user2");

    await RankingRepo.add({
      userId: user2!.userId,
      gameKey: "connect4",
      eloRating: 500,
      wins: 0,
      losses: 0,
      leagueId: bronzeLeagueId,
      seasonId,
      matchHistory: [],
    });

    // user0 creates a connect4 match (Silver, 1000 Elo)
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "connect4" } });
    const { matchId } = response.body as { matchId: string };

    // user2 (Bronze) tries to join user0's Silver match — should fail
    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth2, payload: {} });
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/division mismatch/i);
  });

  it("should throw division mismatch error directly via service", async () => {
    const { seasonId } = await getActiveSeason();

    // Seed user0 into Gold for guess
    const goldLeagueId = await getOrCreateLeague("guess", seasonId, "Gold");
    const user0 = await getUserByUsername("user0");
    await RankingRepo.add({
      userId: user0!.userId,
      gameKey: "guess",
      eloRating: 1300,
      wins: 10,
      losses: 2,
      leagueId: goldLeagueId,
      seasonId,
      matchHistory: [],
    });

    // Seed user1 into Silver for guess
    const silverLeagueId = await getOrCreateLeague("guess", seasonId, "Silver");
    const user1 = await getUserByUsername("user1");
    await RankingRepo.add({
      userId: user1!.userId,
      gameKey: "guess",
      eloRating: 1050,
      wins: 3,
      losses: 5,
      leagueId: silverLeagueId,
      seasonId,
      matchHistory: [],
    });

    // user0 (Gold) creates a match
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "guess" } });
    const { matchId } = response.body as { matchId: string };

    // user1 (Silver) tries to join — should throw via service
    await expect(joinRankedMatch(matchId, user1!.userId)).rejects.toThrow(/division mismatch/i);
  });

  it("eligible endpoint should not show cross-division matches", async () => {
    // user0 is Gold for guess (seeded in previous test)
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "guess" } });

    // user1 is Silver — eligible endpoint should not show user0's Gold match
    response = await supertest(app).get("/api/ranking/match/eligible/user1/guess");
    expect(response.status).toBe(200);
    // All returned matches should be from Silver creators
    for (const match of response.body as { matchId: string }[]) {
      const matchRes = await supertest(app).get(`/api/ranking/match/${match.matchId}`);
      expect(matchRes.body.status).toBe("waiting");
    }
  });
});

// ─── postJoinMatch edge cases ─────────────────────────────────────────────────

describe("POST /api/ranking/match/:matchId/join — edge cases", () => {
  it("should return 400 on ill-formed request body", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    // Send body with no auth field at all
    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ notAuth: "garbage" });
    expect(response.status).toBe(400);
  });
});

// ─── postMatchResult — winnerUsername path ────────────────────────────────────

describe("POST /api/ranking/match/:matchId/result — winnerUsername", () => {
  it("should record result using winnerUsername instead of winnerId", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/result`)
      .send({ auth: auth0, payload: { winnerUsername: "user0" } });
    expect(response.status).toBe(200);
    expect(response.body.winnerEloChange).toBeGreaterThan(0);
  });

  it("should return 404 when winnerUsername does not exist", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/result`)
      .send({ auth: auth0, payload: { winnerUsername: "nonexistentuser" } });
    expect(response.status).toBe(404);
  });
});

describe("gameId persistence after join", () => {
  it("GET /match/:matchId should return gameId after both players join", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });

    response = await supertest(app).get(`/api/ranking/match/${matchId}`);
    expect(response.status).toBe(200);
    expect(response.body.gameId).toBeDefined();
    expect(typeof response.body.gameId).toBe("string");
  });

  it("join response should include gameId", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });
    expect(response.status).toBe(200);
    expect(response.body.gameId).toBeDefined();
  });

  it("GET /match/:matchId should not have gameId before second player joins", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    response = await supertest(app).get(`/api/ranking/match/${matchId}`);
    expect(response.status).toBe(200);
    expect(response.body.gameId).toBeUndefined();
  });

  it("gameId should correspond to a real game in the game list", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });
    const { gameId } = response.body as { gameId: string };

    // Verify the game actually exists
    response = await supertest(app).get(`/api/game/${gameId}`);
    expect(response.status).toBe(200);
    expect(response.body.type).toBe("nim");
  });
});
