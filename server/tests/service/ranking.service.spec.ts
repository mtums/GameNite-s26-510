import { describe, expect, it } from "vitest";
import supertest from "supertest";
import { app } from "../../src/app.ts";
import {
  calculateEloChange,
  getDivision,
  createSeason,
  getActiveSeason,
  getMatchHistory,
  getOrCreateLeague,
  getRankingById,
  getLeaderboard,
} from "../../src/services/ranking.service.ts";
import { getUserByUsername } from "../../src/services/auth.service.ts";

const auth0 = { username: "user0", password: "pwd0000" };
const auth1 = { username: "user1", password: "pwd1111" };

describe("calculateEloChange", () => {
  it("winner gains Elo and loser loses Elo", () => {
    const { winnerDelta, loserDelta } = calculateEloChange(1000, 1000);
    expect(winnerDelta).toBeGreaterThan(0);
    expect(loserDelta).toBeLessThan(0);
  });

  it("upset (lower rated beats higher rated) gives larger gain", () => {
    const { winnerDelta: upsetDelta } = calculateEloChange(800, 1200);
    const { winnerDelta: normalDelta } = calculateEloChange(1200, 800);
    expect(upsetDelta).toBeGreaterThan(normalDelta);
  });

  it("deltas are equal magnitude for equal rated players", () => {
    const { winnerDelta, loserDelta } = calculateEloChange(1000, 1000);
    expect(winnerDelta).toBe(-loserDelta);
  });
  it("uses flat K-factor of 32 regardless of rating", () => {
    const { winnerDelta: highDelta } = calculateEloChange(1400, 1400);
    const { winnerDelta: lowDelta } = calculateEloChange(1000, 1000);
    expect(highDelta).toBe(lowDelta);
  });
});

describe("getDivision", () => {
  it("returns Bronze for Elo below 1000", () => {
    expect(getDivision(0)).toBe("Bronze");
    expect(getDivision(999)).toBe("Bronze");
  });

  it("returns Silver for Elo 1000-1199", () => {
    expect(getDivision(1000)).toBe("Silver");
    expect(getDivision(1199)).toBe("Silver");
  });

  it("returns Gold for Elo 1200-1399", () => {
    expect(getDivision(1200)).toBe("Gold");
    expect(getDivision(1399)).toBe("Gold");
  });

  it("returns Platinum for Elo 1400-1599", () => {
    expect(getDivision(1400)).toBe("Platinum");
    expect(getDivision(1599)).toBe("Platinum");
  });

  it("returns Diamond for Elo 1600+", () => {
    expect(getDivision(1600)).toBe("Diamond");
    expect(getDivision(9999)).toBe("Diamond");
  });
});

describe("getMatchHistory", () => {
  it("returns match history after a completed match", async () => {
    let response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "guess" } });
    const { matchId } = response.body as { matchId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });

    response = await supertest(app).get("/api/ranking/player/user0/guess");
    const { userId } = response.body as { userId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/result`)
      .send({ auth: auth0, payload: { winnerId: userId } });

    const user0 = await getUserByUsername("user0");
    const history = await getMatchHistory(user0!.userId, "guess");
    expect(history.length).toBeGreaterThan(0);
    expect(history[0]).toMatchObject({
      matchId,
      gameKey: "guess",
      status: "completed",
    });
  });

  it("returns empty array for player with no matches in a game", async () => {
    const response = await supertest(app).get("/api/ranking/player/user3/nim/history");
    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual([]);
  });
});

describe("POST /api/ranking/match/:matchId/join — edge cases", () => {
  it("should return 400 if match is already in progress", async () => {
    let response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: { username: "user2", password: "pwd2222" }, payload: {} });
    expect(response.status).toBe(400);
  });

  it("returns 400 when trying to join a completed match", async () => {
    let response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    const { matchId } = response.body as { matchId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });

    response = await supertest(app).get("/api/ranking/player/user0/nim");
    const { userId } = response.body as { userId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/result`)
      .send({ auth: auth0, payload: { winnerId: userId } });

    response = await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: { username: "user2", password: "pwd2222" }, payload: {} });
    expect(response.status).toBe(400);
  });
});

describe("getOrCreateLeague", () => {
  it("returns same leagueId when called twice with same params", async () => {
    const { seasonId } = await getActiveSeason();
    const id1 = await getOrCreateLeague("nim", seasonId, "Silver");
    const id2 = await getOrCreateLeague("nim", seasonId, "Silver");
    expect(id1).toBe(id2);
  });

  it("creates different leagues for different divisions", async () => {
    const { seasonId } = await getActiveSeason();
    const silverId = await getOrCreateLeague("nim", seasonId, "Silver");
    const goldId = await getOrCreateLeague("nim", seasonId, "Gold");
    expect(silverId).not.toBe(goldId);
  });
});

describe("league division — updatePlayerLeague", () => {
  it("player remains in Silver after small Elo gain", async () => {
    let response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "guess" } });
    const { matchId } = response.body as { matchId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });

    response = await supertest(app).get("/api/ranking/player/user0/guess");
    const { userId } = response.body as { userId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/result`)
      .send({ auth: auth0, payload: { winnerId: userId } });

    response = await supertest(app).get("/api/ranking/player/user0/guess");
    expect(response.body.division).toBe("Silver");
    response = await supertest(app).get("/api/ranking/player/user1/guess");
    expect(["Bronze", "Silver"]).toContain(response.body.division);
  });

  it("winner stays in same league after small gain", async () => {
    let response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "guess" } });
    const { matchId } = response.body as { matchId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });

    response = await supertest(app).get("/api/ranking/player/user0/guess");
    const { userId } = response.body as { userId: string };

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/result`)
      .send({ auth: auth0, payload: { winnerId: userId } });

    response = await supertest(app).get("/api/ranking/player/user0/guess");
    expect(response.status).toBe(200);
    expect(response.body.wins).toBeGreaterThan(0);
  });
});

describe("getRankingById", () => {
  it("returns ranking info by rankingId", async () => {
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });

    const response = await supertest(app).get("/api/ranking/player/user0/nim");
    const { rankingId } = response.body as { rankingId: string };

    const info = await getRankingById(rankingId);
    expect(info.rankingId).toBe(rankingId);
    expect(info.gameKey).toBe("nim");
  });
});

describe("getLeaderboard", () => {
  it("filters out rankings from other games", async () => {
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "nim" } });
    await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "guess" } });

    const leaderboard = await getLeaderboard("nim");
    expect(leaderboard.every((r) => r.gameKey === "nim")).toBe(true);
  });
});

describe("getActiveSeason", () => {
  it("returns the active season when one already exists", async () => {
    const createdSeasonId = await createSeason("Season 2", new Date());

    const season = await getActiveSeason();

    expect(season).toStrictEqual({
      seasonId: createdSeasonId,
      name: "Season 2",
    });
  });

  it("creates and returns a default season when no active season exists", async () => {
    const season = await getActiveSeason();

    expect(season.seasonId).toEqual(expect.any(String));
    expect(season.name).toBe("Season 1");
  });

  it("returns the same default season on later calls instead of creating a new one", async () => {
    const firstSeason = await getActiveSeason();
    const secondSeason = await getActiveSeason();

    expect(firstSeason).toStrictEqual(secondSeason);
  });
});
describe("createSeason", () => {
  it("deactivates old season and creates new active one", async () => {
    await createSeason("Season 2", new Date());
    const season = await getActiveSeason();
    expect(season.name).toBe("Season 2");
  });

  it("deactivates a season that was already active", async () => {
    await createSeason("Season 3", new Date());
    const season = await getActiveSeason();
    expect(season.name).toBe("Season 3");
  });
});
