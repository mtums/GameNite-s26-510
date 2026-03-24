/**
 * friendService.ts
 *
 * Temporary mock implementations for the friends feature.
 * TODO: replace all mock functions with real fetch calls once
 * backend endpoints are available (Task 14).
 *
 * Expected endpoints (TBD):
 *   GET  /api/friends/:username/stats    → FriendStats
 *   GET  /api/friends/:username/matches  → MatchRecord[]
 *   GET  /api/friends/list               → SafeUserInfo[]
 *   POST /api/friends/add/:username      → void
 *   POST /api/friends/remove/:username   → void
 */

export type Tier = "bronze" | "silver" | "gold" | "platinum" | "diamond";

export interface FriendStats {
  elo: number;
  tier: Tier;
  wins: number;
  losses: number;
}

export interface MatchRecord {
  matchId: string;
  playerUsername: string;
  opponentUsername: string;
  opponentDisplay: string;
  winnerUsername: string;
  gameType: string;
  eloChange: number;
  playedAt: Date;
}

// Mock helpers — delete these once real endpoints exist

export function getMockFriendStats(_username: string): FriendStats {
  return {
    elo: 1342,
    tier: "gold",
    wins: 18,
    losses: 9,
  };
}

export function getMockMatchHistory(playerUsername: string): MatchRecord[] {
  const now = Date.now();
  return [
    {
      matchId: "m1",
      playerUsername,
      opponentUsername: "user2",
      opponentDisplay: "Yāo",
      winnerUsername: playerUsername,
      gameType: "nim",
      eloChange: +18,
      playedAt: new Date(now - 1000 * 60 * 30),
    },
    {
      matchId: "m2",
      playerUsername,
      opponentUsername: "user3",
      opponentDisplay: "The Knight Of Games",
      winnerUsername: "user3",
      gameType: "connect4",
      eloChange: -14,
      playedAt: new Date(now - 1000 * 60 * 60 * 3),
    },
    {
      matchId: "m3",
      playerUsername,
      opponentUsername: "user0",
      opponentDisplay: "R. Simmons",
      winnerUsername: playerUsername,
      gameType: "nim",
      eloChange: +16,
      playedAt: new Date(now - 1000 * 60 * 60 * 24),
    },
  ];
}
