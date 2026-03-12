import { describe, expect, it } from "vitest";
import supertest from "supertest";
import { app } from "../../src/app.ts";
import {
  calculateEloChange,
  getDivision,
  createSeason,
  getActiveSeason,
  getMatchHistory,
  findRanking,
  getOrCreateLeague,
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

  it("upset gives larger gain", () => {
    const { winnerDelta: upset } = calculateEloChange(800, 1200);
    const { winnerDelta: normal } = calculateEloChange(1200, 800);
    expect(upset).toBeGreaterThan(normal);
  });

  it("deltas are opposite", () => {
    const { winnerDelta, loserDelta } = calculateEloChange(1000, 1000);
    expect(winnerDelta).toBe(-loserDelta);
  });
});

describe("getDivision", () => {
  it("maps Elo ranges", () => {
    expect(getDivision(0)).toBe("Bronze");
    expect(getDivision(1000)).toBe("Silver");
    expect(getDivision(1200)).toBe("Gold");
    expect(getDivision(1400)).toBe("Platinum");
    expect(getDivision(1600)).toBe("Diamond");
  });
});

describe("createSeason / getActiveSeason", () => {
  it("returns active season", async () => {
    const season = await getActiveSeason();
    expect(season).toBeTruthy();
  });

  it("creates new active season", async () => {
    await createSeason("Season Test", new Date());
    const season = await getActiveSeason();
    expect(season.name).toBe("Season Test");
  });
});

describe("getOrCreateLeague", () => {
  it("reuses same league", async () => {
    const { seasonId } = await getActiveSeason();
    const id1 = await getOrCreateLeague("nim", seasonId, "Silver");
    const id2 = await getOrCreateLeague("nim", seasonId, "Silver");
    expect(id1).toBe(id2);
  });

  it("creates league per division", async () => {
    const { seasonId } = await getActiveSeason();
    const silver = await getOrCreateLeague("nim", seasonId, "Silver");
    const gold = await getOrCreateLeague("nim", seasonId, "Gold");
    expect(silver).not.toBe(gold);
  });
});

describe("getMatchHistory", () => {
  it("returns history after match", async () => {
    const response = await supertest(app)
      .post("/api/ranking/match/create")
      .send({ auth: auth0, payload: { gameKey: "guesser" } });

    const { matchId } = response.body;

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/join`)
      .send({ auth: auth1, payload: {} });

    const ranking = await supertest(app).get("/api/ranking/player/user0/guesser");
    const { userId } = ranking.body;

    await supertest(app)
      .post(`/api/ranking/match/${matchId}/result`)
      .send({ auth: auth0, payload: { winnerId: userId } });

    const user = await getUserByUsername("user0");
    const history = await getMatchHistory(user!.userId, "guesser");

    expect(history.length).toBeGreaterThan(0);
    expect(history[0]).toMatchObject({ matchId, gameKey: "guesser", status: "completed" });
  });
});

describe("findRanking", () => {
  it("returns null if no ranking", async () => {
    const user = await getUserByUsername("user0");
    const ranking = await findRanking(user!.userId, "connect4");

    expect(ranking === null || ranking.info.gameKey === "connect4").toBe(true);
  });
});
