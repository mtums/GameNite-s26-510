import type { SafeUserInfo, TaggedGameView } from "@gamenite/shared";
import { useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import useAuth from "./useAuth.ts";

interface RankedPlayer {
  userId: string;
  username: string;
  display: string;
  createdAt: string;
}

interface RankedMatch {
  matchId: string;
  status: "waiting" | "in_progress" | "completed";
  players: RankedPlayer[];
  gameKey: string;
  winnerId: string | null;
  eloChanges: Record<string, number>;
  updatedRatings?: Record<string, number>;
  createdAt?: string;
  completedAt?: string | null;
  gameId?: string;
}

interface UseRankedGameEndProps {
  view: TaggedGameView;
  players: SafeUserInfo[];
  userPlayerIndex: number;
}

/**
 * Custom hook to handle ranked game completion logic.
 *
 * Detects when a game ends, determines the winner, submits the result
 * to the backend (if the current user is the winner), and redirects users
 * back to the ranked match page.
 *
 * @param view - The current game view/state.
 * @param players - List of players in the game.
 * @param userPlayerIndex - Index of the current user in the players array.
 */
export default function useRankedGameEnd({
  view,
  players,
  userPlayerIndex,
}: UseRankedGameEndProps) {
  const auth = useAuth();
  const navigate = useNavigate();

  // Prevents duplicate result submissions or redirects
  const hasHandledGameEnd = useRef(false);

  /**
   * Retrieves the currently active ranked match ID from localStorage.
   */
  function getActiveRankedMatchId(): string | null {
    return localStorage.getItem("activeRankedMatchId");
  }

  /**
   * Navigates the user back to the ranked match page.
   *
   * @param matchId - The ranked match ID.
   */
  const goBackToRankedMatch = useCallback(
    (matchId: string) => {
      navigate(`/rankedmatch/${matchId}`);
    },
    [navigate],
  );

  /**
   * Returns the player object corresponding to the winner index.
   *
   * @param winnerIndex - Index of the winning player.
   */
  const getWinnerPlayer = useCallback(
    (winnerIndex: number): SafeUserInfo | undefined => {
      return players[winnerIndex];
    },
    [players],
  );

  /**
   * Fetches the ranked match data from the backend.
   *
   * @param matchId - The ranked match ID.
   */
  const fetchRankedMatch = useCallback(async (matchId: string): Promise<RankedMatch> => {
    const response = await fetch(`/api/ranking/match/${matchId}`, {
      method: "GET",
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error("Failed to load ranked match.");
    }

    return (await response.json()) as RankedMatch;
  }, []);

  /**
   * Finds the corresponding ranked player from the ranked match
   * based on the winner's username.
   *
   * @param rankedMatch - The ranked match data.
   * @param winnerPlayer - The winner from the game view.
   */
  function findWinnerInRankedMatch(
    rankedMatch: RankedMatch,
    winnerPlayer: SafeUserInfo,
  ): RankedPlayer | undefined {
    return rankedMatch.players.find((player) => player.username === winnerPlayer.username);
  }

  /**
   * Submits the ranked match result to the backend.
   *
   * Handles the case where the match has already been completed.
   *
   * @param matchId - The ranked match ID.
   * @param winnerId - The user ID of the winner.
   */
  const submitRankedMatchResult = useCallback(
    async (matchId: string, winnerId: string) => {
      const response = await fetch(`/api/ranking/match/${matchId}/result`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          auth,
          payload: {
            winnerId,
          },
        }),
      });

      const responseText = await response.text();

      if (!response.ok) {
        if (responseText.includes("already completed")) {
          window.setTimeout(() => goBackToRankedMatch(matchId), 1200);
          return;
        }

        throw new Error("Failed to record ranked match result.");
      }

      window.setTimeout(() => goBackToRankedMatch(matchId), 1200);
    },
    [auth, goBackToRankedMatch],
  );

  /**
   * Handles the full process of submitting the winner:
   * - Fetch ranked match
   * - Map winner to ranked player
   * - Submit result
   *
   * @param matchId - The ranked match ID.
   * @param winnerPlayer - The winner from the game view.
   */
  const handleWinnerSubmit = useCallback(
    async (matchId: string, winnerPlayer: SafeUserInfo) => {
      try {
        const rankedMatch = await fetchRankedMatch(matchId);
        const rankedWinner = findWinnerInRankedMatch(rankedMatch, winnerPlayer);

        if (!rankedWinner) {
          throw new Error("Winner not found in ranked match.");
        }

        await submitRankedMatchResult(matchId, rankedWinner.userId);
      } catch {
        // Allow retry if submission fails
        hasHandledGameEnd.current = false;
      }
    },
    [fetchRankedMatch, submitRankedMatchResult],
  );

  /**
   * Main effect that:
   * - Detects when the game ends
   * - Determines the winner
   * - Submits result (if current user is winner)
   * - Redirects all users back to ranked match page
   */
  useEffect(() => {
    const matchId = getActiveRankedMatchId();
    if (!matchId) {
      return;
    }

    if (hasHandledGameEnd.current) {
      return;
    }

    /**
     * Determines the winner index based on game type.
     */
    function getWinnerIndex(): number {
      if (view.type === "nim") {
        if (view.view.remaining !== 0) {
          return -1;
        }

        return view.view.nextPlayer;
      }

      if (view.type === "guess") {
        if (!view.view.finished) {
          return -1;
        }

        let bestIndex = -1;
        let bestDistance = Infinity;

        for (let i = 0; i < view.view.guesses.length; i++) {
          const guess = view.view.guesses[i];

          if (typeof guess !== "number") {
            continue;
          }

          const distance = Math.abs(guess - view.view.secret);

          if (distance < bestDistance) {
            bestDistance = distance;
            bestIndex = i;
          }

          //account for tie
          if (distance === bestDistance) {
            bestIndex = -2; //Value for tie
          }
        }

        return bestIndex;
      }

      if (view.type === "connect4") {
        if (view.view.winner === null) {
          return -1; // Game not over yet
        }

        if (view.view.winner === "tie") {
          return -2; // Value for tie
        }

        if (typeof view.view.winner === "number") {
          return view.view.winner;
        }
      }

      return -1;
    }

    const winnerIndex = getWinnerIndex();
    // Special case for ties in connect 4. For ties users are returned to the home page after a pause
    if (winnerIndex === -2) {
      hasHandledGameEnd.current = true;
      const timeoutId = window.setTimeout(() => {
        localStorage.removeItem("activeRankedMatchId");
        navigate("/");
      }, 5000);
      return () => window.clearTimeout(timeoutId);
    }

    if (winnerIndex < 0) {
      return;
    }

    const winnerPlayer = getWinnerPlayer(winnerIndex);
    if (!winnerPlayer) {
      return;
    }

    hasHandledGameEnd.current = true;

    // If current user is winner → submit result
    if (userPlayerIndex === winnerIndex) {
      void handleWinnerSubmit(matchId, winnerPlayer);
      return;
    }

    // Otherwise just redirect after short delay
    const timeoutId = window.setTimeout(() => {
      goBackToRankedMatch(matchId);
    }, 1200);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [view, userPlayerIndex, getWinnerPlayer, goBackToRankedMatch, handleWinnerSubmit, navigate]);
}
