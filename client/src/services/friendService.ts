/**
 * friendService.ts
 *
 * Real fetch implementations for the friends feature, backed by Task 14 endpoints.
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

// Local types matching the ranking API response shape
interface RankingApiInfo {
  rankingId: string;
  userId: string;
  gameKey: string;
  eloRating: number;
  wins: number;
  losses: number;
  division: string;
  user: { username: string; display: string; createdAt: string };
}

interface MatchApiInfo {
  matchId: string;
  gameKey: string;
  status: string;
  winnerId: string | null;
  eloChanges: Record<string, number>;
  players: { username: string; display: string; createdAt: string }[];
  createdAt: string;
  completedAt: string | null;
}

/**
 * Fetches a player's ranked stats aggregated across all games.
 */
export async function getFriendStats(username: string): Promise<FriendStats | null> {
  try {
    const res = await fetch(`/api/ranking/player/${username}`, { credentials: "include" });
    if (!res.ok) return null;
    const rankings = (await res.json()) as RankingApiInfo[];
    if (rankings.length === 0) return null;

    const bestRanking = rankings.reduce(
      (best, r) => (r.eloRating > best.eloRating ? r : best),
      rankings[0],
    );
    const totalWins = rankings.reduce((sum, r) => sum + r.wins, 0);
    const totalLosses = rankings.reduce((sum, r) => sum + r.losses, 0);

    return {
      elo: bestRanking.eloRating,
      tier: bestRanking.division.toLowerCase() as Tier,
      wins: totalWins,
      losses: totalLosses,
    };
  } catch {
    return null;
  }
}

/**
 * Fetches a player's ranked match history across all games, sorted newest first.
 */
export async function getFriendMatchHistory(username: string): Promise<MatchRecord[]> {
  try {
    const rankRes = await fetch(`/api/ranking/player/${username}`, { credentials: "include" });
    if (!rankRes.ok) return [];
    const rankings = (await rankRes.json()) as RankingApiInfo[];

    const allMatches: MatchRecord[] = [];

    for (const ranking of rankings) {
      const histRes = await fetch(`/api/ranking/player/${username}/${ranking.gameKey}/history`, {
        credentials: "include",
      });
      if (!histRes.ok) continue;
      const matches = (await histRes.json()) as MatchApiInfo[];

      for (const match of matches) {
        if (match.status !== "completed") continue;

        const opponent = match.players.find((p) => p.username !== username);
        const eloChange = match.eloChanges[ranking.userId] ?? 0;
        const didWin = eloChange > 0;

        allMatches.push({
          matchId: match.matchId,
          playerUsername: username,
          opponentUsername: opponent?.username ?? "Unknown",
          opponentDisplay: opponent?.display ?? "Unknown",
          winnerUsername: didWin ? username : (opponent?.username ?? "Unknown"),
          gameType: match.gameKey,
          eloChange,
          playedAt: new Date(match.completedAt ?? match.createdAt),
        });
      }
    }

    allMatches.sort((a, b) => b.playedAt.getTime() - a.playedAt.getTime());
    return allMatches;
  } catch {
    return [];
  }
}
