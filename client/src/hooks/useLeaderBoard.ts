import { useCallback, useState } from "react";
import useLoginContext from "./useLoginContext";

interface RankedUser {
  userId: string;
  username: string;
  display: string;
  createdAt?: string;
}

interface LeaderboardEntry {
  rankingId: string;
  userId: string;
  user: RankedUser;
  gameKey: string;
  eloRating: number;
  wins: number;
  losses: number;
  division: "Diamond" | "Platinum" | "Gold" | "Silver" | "Bronze";
  seasonId: string;
  matchHistory: string[];
}

export default function useLeaderBoard() {
  const [errorMessage, setErrorMessage] = useState("");
  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntry[]>([]);
  const [userEntry, setUserEntry] = useState<LeaderboardEntry | null>(null);
  const user = useLoginContext();

  /**
   * Converts an unknown thrown value into a readable error message for the UI.
   *
   * @param error - The thrown value from a failed request or other runtime error.
   */
  const handleError = useCallback((error: unknown) => {
    setErrorMessage(error instanceof Error ? error.message : "Something went wrong.");
  }, []);

  /**
   * Fetches the current user's ranking entry for a specific game
   * and stores it in state for display in the leaderboard UI.
   *
   * @param gameKey - The selected game key.
   */
  const loadUserEntry = useCallback(
    async (gameKey: string) => {
      const response = await fetch(`/api/ranking/player/${user.user.username}/${gameKey}`, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to load ranked match.");
      }

      const data = (await response.json()) as LeaderboardEntry;
      setUserEntry(data);
    },
    [user.user.username],
  );

  /**
   * Fetches leaderboard data for the selected ranked game and stores it in state.
   *
   * @param gameKey - The selected game key.
   */
  const loadLeaderboard = useCallback(
    async (gameKey: string) => {
      try {
        setErrorMessage("");

        const response = await fetch(`/api/ranking/leaderboard/${gameKey}`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Failed to load leaderboard.");
        }

        const data = (await response.json()) as LeaderboardEntry[];
        setLeaderboardEntries(data);
      } catch (error) {
        handleError(error);
      }
    },
    [handleError],
  );

  return {
    leaderboardEntries,
    errorMessage,
    setErrorMessage,
    loadLeaderboard,
    userEntry,
    loadUserEntry,
  };
}
