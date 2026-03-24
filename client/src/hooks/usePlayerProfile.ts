import { useCallback, useEffect, useState } from "react";

export interface RankingInfo {
  rankingId: string;
  userId: string;
  gameKey: string;
  eloRating: number;
  wins: number;
  losses: number;
  division: string;
  leagueId: string;
  seasonId: string;
  matchHistory: string[];
  user: { username: string; display: string; createdAt: string };
}

export interface RankedMatchInfo {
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
 * Fetches a player's rankings across all games and their match history
 * for a given game. Uses the existing ranking endpoints.
 *
 * @param username - The username of the player to look up
 */
export default function usePlayerProfile(username: string | undefined) {
  const [rankings, setRankings] = useState<RankingInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const fetchProfile = useCallback(async () => {
    if (!username) return;
    setLoading(true);
    setErr("");
    try {
      const res = await fetch(`/api/ranking/player/${username}`, {
        credentials: "include",
      });
      if (!res.ok) {
        if (res.status === 404) {
          setRankings([]);
          return;
        }
        throw new Error("Failed to load player profile");
      }
      const data = (await res.json()) as RankingInfo[];
      setRankings(data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  return { rankings, loading, err, refetch: fetchProfile };
}
