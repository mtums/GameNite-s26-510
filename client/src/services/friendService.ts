/**
 * friendService.ts
 *
 * Real fetch implementations for the friends feature, backed by Task 14 endpoints.
 * Replaces the mock implementations that were used during Task 15 frontend development.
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
 * Uses the best Elo rating as the headline figure and sums wins/losses.
 *
 * @param username - The player to fetch stats for
 * @returns Aggregated FriendStats, or null if the player has no ranked history
 */
export async function getFriendStats(username: string): Promise<FriendStats | null> {
  try {
    const res = await fetch(`/api/ranking/player/${username}`, { credentials: "include" });
    if (!res.ok) return null;
    const rankings = (await res.json()) as RankingApiInfo[];
    if (rankings.length === 0) return null;

    // Headline Elo is the best across all games; wins/losses are totalled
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
 * Calls the per-game history endpoint for each game the player has ranked in.
 *
 * @param username - The player to fetch match history for
 * @returns A list of MatchRecord objects sorted by most recent first
 */
export async function getFriendMatchHistory(username: string): Promise<MatchRecord[]> {
  try {
    // Get rankings to discover which games the player has played and their userId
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
        // Use eloChange sign to determine win/loss without needing the opponent's userId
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

    // Most recent first
    allMatches.sort((a, b) => b.playedAt.getTime() - a.playedAt.getTime());
    return allMatches;
  } catch {
    return [];
  }
}
