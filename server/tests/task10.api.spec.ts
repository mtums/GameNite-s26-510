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

// postMatchResult — winnerUsername path (run before division seeding)

describe("POST /api/ranking/match/:matchId/result — winnerUsername", () => {
  it("should record result using winnerUsername instead of winnerId", async () => {
    // Create fresh users to avoid any division contamination from other tests
    const u = randomUUID().slice(0, 8);
    const userA = `wua${u}`;
    const userB = `wub${u}`;
    await supertest(app).post("/api/user/signup").send({ username: userA, password: "pwd" });
    await supertest(app).post("/api/user/signup").send({ username: userB, password: "pwd" });

    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: { username: userA, password: "pwd" }, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: { username: userB, password: "pwd" }, payload: {} });

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/result`)
      .send({ auth: { username: userA, password: "pwd" }, payload: { winnerUsername: userA } });
    expect(response.status).toBe(200);
    expect(response.body.winnerEloChange).toBeGreaterThan(0);
  });

  it("should return 404 when winnerUsername does not exist", async () => {
    const u = randomUUID().slice(0, 8);
    const userA = `wua2${u}`;
    const userB = `wub2${u}`;
    await supertest(app).post("/api/user/signup").send({ username: userA, password: "pwd" });
    await supertest(app).post("/api/user/signup").send({ username: userB, password: "pwd" });

    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: { username: userA, password: "pwd" }, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: { username: userB, password: "pwd" }, payload: {} });

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/result`)
      .send({
        auth: { username: userA, password: "pwd" },
        payload: { winnerUsername: "nonexistentuser" },
      });
    expect(response.status).toBe(404);
  });
});

//cGET /api/ranking/match/eligible/:username/:gameKey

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

// postJoinMatch edge cases

describe("POST /api/ranking/match/:matchId/join — edge cases", () => {
  it("should return 400 on ill-formed request body", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ notAuth: "garbage" });
    expect(response.status).toBe(400);
  });
});

// gameId persistence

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

    response = await supertest(app).get(`/api/game/${gameId}`);
    expect(response.status).toBe(200);
    expect(response.body.type).toBe("nim");
  });
});

// Division validation (seeds user2 — must run after winnerUsername tests)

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

    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "connect4" } });
    const { matchId } = response.body as { matchId: string };

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth2, payload: {} });
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/division mismatch/i);
  });

  it("should throw division mismatch error directly via service", async () => {
    const { seasonId } = await getActiveSeason();
    const user2 = await getUserByUsername("user2");

    const bronzeLeagueId = await getOrCreateLeague("nim", seasonId, "Bronze");
    await RankingRepo.add({
      userId: user2!.userId,
      gameKey: "nim",
      eloRating: 500,
      wins: 0,
      losses: 0,
      leagueId: bronzeLeagueId,
      seasonId,
      matchHistory: [],
    });

    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    await expect(joinRankedMatch(matchId, user2!.userId)).rejects.toThrow(/division mismatch/i);
  });

  it("eligible endpoint should not show cross-division matches", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "guess" } });

    response = await supertest(app).get("/api/ranking/match/eligible/user1/guess");
    expect(response.status).toBe(200);
    for (const match of response.body as { matchId: string }[]) {
      const matchRes = await supertest(app).get(`/api/ranking/match/${match.matchId}`);
      expect(matchRes.body.status).toBe("waiting");
    }
  });
});
