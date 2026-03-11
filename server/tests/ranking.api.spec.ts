import { describe, expect, it } from "vitest";
import supertest, { type Response } from "supertest";
import { app } from "../src/app.ts";
import { randomUUID } from "crypto";

let response: Response;

const auth0 = { username: "user0", password: "pwd0000" };
const auth1 = { username: "user1", password: "pwd1111" };
const authBad = { username: "user0", password: "wrong" };

describe("POST /api/ranking/match/create", () => {
  it("should return 400 on ill-formed payload", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "invalidGame" } });
    expect(response.status).toBe(400);
  });

  it("should return 403 with bad auth", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: authBad, payload: { gameKey: "nim" } });
    expect(response.status).toBe(403);
  });

  it("should create a ranked match for nim", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      matchId: expect.any(String),
      gameKey: "nim",
      status: "waiting",
      winnerId: null,
      completedAt: null,
      players: [{ username: "user0" }],
    });
  });

  it("should create a ranked match for guesser", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "guesser" } });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ gameKey: "guesser", status: "waiting" });
  });
});

describe("POST /api/ranking/match/:matchId/join", () => {
  it("should return 403 with bad auth", async () => {
    // First create a match
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body;

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: authBad, payload: {} });
    expect(response.status).toBe(403);
  });

  it("should return 400 for a nonexistent match", async () => {
    response = await supertest(app)
      .post(`/api/ranking/match/${randomUUID()}/join`)
      .send({ auth: auth1, payload: {} });
    expect(response.status).toBe(400);
  });

  it("should allow a second player to join a waiting match", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body;

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      matchId,
      status: "in_progress",
      players: expect.arrayContaining([
        expect.objectContaining({ username: "user0" }),
        expect.objectContaining({ username: "user1" }),
      ]),
    });
  });

  it("should return 400 if the same player tries to join their own match", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body;

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth0, payload: {} });
    expect(response.status).toBe(400);
  });
});

describe("POST /api/ranking/match/:matchId/result", () => {
  it("should return 400 on ill-formed payload", async () => {
    response = await supertest(app)
      .post(`/api/ranking/match/${randomUUID()}/result`)
      .send({ auth: auth0, payload: {} });
    expect(response.status).toBe(400);
  });

  it("should return 403 with bad auth", async () => {
    response = await supertest(app)
      .post(`/api/ranking/match/${randomUUID()}/result`)
      .send({ auth: authBad, payload: { winnerId: "someId" } });
    expect(response.status).toBe(403);
  });

  it("should return 400 for a nonexistent match", async () => {
    response = await supertest(app)
      .post(`/api/ranking/match/${randomUUID()}/result`)
      .send({ auth: auth0, payload: { winnerId: "someId" } });
    expect(response.status).toBe(400);
  });

  it("should record a match result and update Elo ratings", async () => {
    // Create a match
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body;

    // Join as second player
    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });

    // Get user0's userId from their ranking
    response = await supertest(app).get("/api/ranking/player/user0/nim");
    expect(response.status).toBe(200);
    const { userId } = response.body;

    // Record result with user0 as winner
    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/result`)
      .send({ auth: auth0, payload: { winnerId: userId } });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      winnerId: userId,
      winnerEloChange: expect.any(Number),
      loserEloChange: expect.any(Number),
      winnerNewElo: expect.any(Number),
      loserNewElo: expect.any(Number),
    });
    expect(response.body.winnerEloChange).toBeGreaterThan(0);
    expect(response.body.loserEloChange).toBeLessThan(0);

    // Verify rankings updated
    response = await supertest(app).get("/api/ranking/player/user0/nim");
    expect(response.body.wins).toBe(1);
    expect(response.body.eloRating).toBeGreaterThan(1000);

    response = await supertest(app).get("/api/ranking/player/user1/nim");
    expect(response.body.losses).toBe(1);
    expect(response.body.eloRating).toBeLessThan(1000);
  });

  it("should return 400 if match is already completed", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body;

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });

    // Get user0's userId
    const rankingRes = await supertest(app).get("/api/ranking/player/user0/nim");
    const userId = rankingRes.body.userId as string;

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/result`)
      .send({ auth: auth0, payload: { winnerId: userId } });

    // Try to record again
    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/result`)
      .send({ auth: auth0, payload: { winnerId: userId } });
    expect(response.status).toBe(400);
  });
});

describe("GET /api/ranking/match/:matchId", () => {
  it("should return 404 for nonexistent match", async () => {
    response = await supertest(app).get(`/api/ranking/match/${randomUUID()}`);
    expect(response.status).toBe(404);
  });

  it("should return match info for a valid match", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body;

    response = await supertest(app).get(`/api/ranking/match/${matchId}`);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ matchId, gameKey: "nim", status: "waiting" });
  });
});

describe("GET /api/ranking/leaderboard/:gameKey", () => {
  it("should return 400 for an invalid game key", async () => {
    response = await supertest(app).get("/api/ranking/leaderboard/chess");
    expect(response.status).toBe(400);
  });

  it("should return a list sorted by Elo descending", async () => {
    response = await supertest(app).get("/api/ranking/leaderboard/nim");
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    // Verify sorted descending
    const elos: number[] = (response.body as { eloRating: number }[]).map((r) => r.eloRating);
    for (let i = 0; i < elos.length - 1; i++) {
      expect(elos[i]).toBeGreaterThanOrEqual(elos[i + 1]);
    }
  });
});

describe("GET /api/ranking/player/:username/:gameKey", () => {
  it("should return 400 for an invalid game key", async () => {
    response = await supertest(app).get("/api/ranking/player/user0/chess");
    expect(response.status).toBe(400);
  });

  it("should return 404 for a nonexistent user", async () => {
    response = await supertest(app).get(`/api/ranking/player/${randomUUID()}/nim`);
    expect(response.status).toBe(404);
  });

  it("should return 404 if the player has no ranking yet", async () => {
    response = await supertest(app).get("/api/ranking/player/user3/connect4");
    expect(response.status).toBe(404);
  });

  it("should return ranking info after a player creates a match", async () => {
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "connect4" } });

    response = await supertest(app).get("/api/ranking/player/user0/connect4");
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      eloRating: 1000,
      wins: 0,
      losses: 0,
      division: "Silver",
      gameKey: "connect4",
      user: { username: "user0" },
    });
  });
});

describe("GET /api/ranking/player/:username/:gameKey/history", () => {
  it("should return 400 for invalid game key", async () => {
    response = await supertest(app).get("/api/ranking/player/user0/chess/history");
    expect(response.status).toBe(400);
  });

  it("should return 404 for nonexistent user", async () => {
    response = await supertest(app).get(`/api/ranking/player/${randomUUID()}/nim/history`);
    expect(response.status).toBe(404);
  });

  it("should return empty array if player has no matches", async () => {
    response = await supertest(app).get("/api/ranking/player/user3/nim/history");
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual([]);
  });
});
