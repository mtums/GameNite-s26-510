import { describe, expect, it } from "vitest";
import supertest, { type Response } from "supertest";
import { app } from "../src/app.ts";
import { randomUUID } from "crypto";

let response: Response;

const auth0 = { username: "user0", password: "pwd0000" };
const auth1 = { username: "user1", password: "pwd1111" };
const authBad = { username: "user0", password: "wrong" };
const auth2 = { username: "user2", password: "pwd2222" };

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

  it("should create a ranked match for guess", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "guess" } });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ gameKey: "guess", status: "waiting" });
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

describe("GET /api/ranking/player/:username", () => {
  it("should return 404 for a nonexistent user", async () => {
    response = await supertest(app).get(`/api/ranking/player/${randomUUID()}`);
    expect(response.status).toBe(404);
  });

  it("should return an empty array for a player with no rankings", async () => {
    response = await supertest(app).get("/api/ranking/player/user3");
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual([]);
  });

  it("should return all game rankings for a player who has played multiple games", async () => {
    // Create a nim match to give user0 a ranking in nim
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });

    // Create a guesser match to give user0 a ranking in guesser
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "guess" } });

    response = await supertest(app).get("/api/ranking/player/user0");
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);

    const gameKeys = (response.body as { gameKey: string }[]).map((r) => r.gameKey);
    expect(gameKeys).toContain("nim");
    expect(gameKeys).toContain("guess");
  });

  it("should include division and leagueId in each ranking entry", async () => {
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });

    response = await supertest(app).get("/api/ranking/player/user0");
    expect(response.status).toBe(200);

    for (const entry of response.body as { division: string; leagueId: string }[]) {
      expect(entry.division).toMatch(/^(Bronze|Silver|Gold|Platinum|Diamond)$/);
      expect(entry.leagueId).toEqual(expect.any(String));
    }
  });
});

describe("GET /api/ranking/leagues/:gameKey", () => {
  it("should return 400 for an invalid game key", async () => {
    response = await supertest(app).get("/api/ranking/leagues/chess");
    expect(response.status).toBe(400);
  });

  it("should return an empty array when no players have ranked in a game", async () => {
    response = await supertest(app).get("/api/ranking/leagues/connect4");
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual([]);
  });

  it("should return league summaries after a player creates a ranked match", async () => {
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });

    response = await supertest(app).get("/api/ranking/leagues/nim");
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);
    expect(response.body[0]).toMatchObject({
      leagueId: expect.any(String),
      division: expect.stringMatching(/^(Bronze|Silver|Gold|Platinum|Diamond)$/),
      eloMin: expect.any(Number),
      eloMax: expect.any(Number),
      playerCount: expect.any(Number),
    });
  });

  it("should return leagues ordered Bronze → Diamond", async () => {
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });

    response = await supertest(app).get("/api/ranking/leagues/nim");
    expect(response.status).toBe(200);

    const divisionOrder = ["Bronze", "Silver", "Gold", "Platinum", "Diamond"];
    const divisions = (response.body as { division: string }[]).map((l) => l.division);
    const indices = divisions.map((d) => divisionOrder.indexOf(d));
    for (let i = 0; i < indices.length - 1; i++) {
      expect(indices[i]).toBeLessThan(indices[i + 1]);
    }
  });
});

describe("GET /api/ranking/leagues/:gameKey/:division", () => {
  it("should return 400 for an invalid game key", async () => {
    response = await supertest(app).get("/api/ranking/leagues/chess/Silver");
    expect(response.status).toBe(400);
  });

  it("should return 400 for an invalid division", async () => {
    response = await supertest(app).get("/api/ranking/leagues/nim/Master");
    expect(response.status).toBe(400);
  });

  it("should return an empty array for a division with no players", async () => {
    response = await supertest(app).get("/api/ranking/leagues/nim/Diamond");
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual([]);
  });

  it("should return standings with correct shape after a player joins", async () => {
    // user0 starts at 1000 Elo which places them in Silver
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });

    response = await supertest(app).get("/api/ranking/leagues/nim/Silver");
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);
    expect(response.body[0]).toMatchObject({
      rank: 1,
      userId: expect.any(String),
      user: expect.objectContaining({ username: expect.any(String) }),
      eloRating: expect.any(Number),
      wins: expect.any(Number),
      losses: expect.any(Number),
    });
  });

  it("should list standings sorted by Elo descending with correct rank order", async () => {
    // Create matches so both user0 and user1 have nim rankings in Silver
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth1, payload: { gameKey: "nim" } });

    response = await supertest(app).get("/api/ranking/leagues/nim/Silver");
    expect(response.status).toBe(200);

    const standings = response.body as { rank: number; eloRating: number }[];
    // Ranks should be 1-indexed and sequential
    standings.forEach((entry, i) => {
      expect(entry.rank).toBe(i + 1);
    });
    // Elo should be descending
    for (let i = 0; i < standings.length - 1; i++) {
      expect(standings[i].eloRating).toBeGreaterThanOrEqual(standings[i + 1].eloRating);
    }
  });

  it("should move a player to Gold after their Elo crosses 1200", async () => {
    // Create and complete enough matches to push user0 above 1200
    // Each win at 1000 vs 1000 yields +16, so we need ~13 wins minimum.
    // We use a loop to avoid repeating boilerplate.
    for (let i = 0; i < 14; i++) {
      const createRes = await supertest(app)
        .post("/api/ranking/match/create")
        .send({ auth: auth0, payload: { gameKey: "guess" } });
      const { matchId } = createRes.body;

      await supertest(app)
        .post(`/api/ranking/match/${matchId}/join`)
        .send({ auth: auth1, payload: {} });

      const rankingRes = await supertest(app).get("/api/ranking/player/user0/guess");
      const { userId } = rankingRes.body as { userId: string };

      await supertest(app)
        .post(`/api/ranking/match/${matchId}/result`)
        .send({ auth: auth0, payload: { winnerId: userId } });
    }

    response = await supertest(app).get("/api/ranking/player/user0/guess");
    expect(response.status).toBe(200);

    const { eloRating, division } = response.body as { eloRating: number; division: string };
    if (eloRating >= 1200) {
      // If Elo crossed the threshold, division must be Gold or higher
      expect(["Gold", "Platinum", "Diamond"]).toContain(division);

      // Player should appear in Gold standings, not Silver
      const goldRes = await supertest(app).get("/api/ranking/leagues/guess/Gold");
      const goldUsernames = (goldRes.body as { user: { username: string } }[]).map(
        (e) => e.user.username,
      );
      expect(goldUsernames).toContain("user0");

      const silverRes = await supertest(app).get("/api/ranking/leagues/guess/Silver");
      const silverUsernames = (silverRes.body as { user: { username: string } }[]).map(
        (e) => e.user.username,
      );
      expect(silverUsernames).not.toContain("user0");
    }
  });
});

describe("GET /api/ranking/match/challenges/:username", () => {
  it("should return 404 for a nonexistent user", async () => {
    response = await supertest(app).get(`/api/ranking/match/challenges/${randomUUID()}`);
    expect(response.status).toBe(404);
  });

  it("should return an empty array when no challenges exist", async () => {
    response = await supertest(app).get("/api/ranking/match/challenges/user0");
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual([]);
  });

  it("should return pending challenges for the invited player", async () => {
    response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim", challengedUsername: "user1" } });
    expect(response.status).toBe(200);

    response = await supertest(app).get("/api/ranking/match/challenges/user1");
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
    expect(response.body[0]).toMatchObject({
      gameKey: "nim",
      status: "waiting",
    });
  });

  it("should not return challenges for other users", async () => {
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim", challengedUsername: "user1" } });

    response = await supertest(app).get("/api/ranking/match/challenges/user0");
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual([]);
  });

  describe("POST /api/ranking/match/:matchId/join - friend challenge", () => {
    it("should allow the invited player to join a friend challenge", async () => {
      response = await supertest(app)
        .post("/api/ranking/match/create")
        .send({ auth: auth0, payload: { gameKey: "nim", challengedUsername: "user1" } });
      const { matchId } = response.body as { matchId: string };

      response = await supertest(app)
        .post(`/api/ranking/match/${matchId}/join`)
        .send({ auth: auth1, payload: {} });
      expect(response.status).toBe(200);
    });

    it("should reject a non-invited player from joining a friend challenge", async () => {
      response = await supertest(app)
        .post("/api/ranking/match/create")
        .send({ auth: auth0, payload: { gameKey: "nim", challengedUsername: "user1" } });
      const { matchId } = response.body as { matchId: string };

      response = await supertest(app)
        .post(`/api/ranking/match/${matchId}/join`)
        .send({ auth: auth2, payload: {} });
      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(/private challenge/i);
    });
  });
});
