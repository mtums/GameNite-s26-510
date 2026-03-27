import { useCallback, useEffect, useState } from "react";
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

/**
 * Custom hook to manage ranked match logic.
 *
 * Handles:
 * - loading a ranked match by ID
 * - restoring an active ranked match from localStorage
 * - creating a ranked match
 * - joining a ranked match
 * - polling match updates while a match is active
 * - redirecting users into the live game when the match starts
 *
 * @param matchId - Optional ranked match ID from the route.
 * @returns An object containing:
 *   - match: The current ranked match, or null if none is loaded.
 *   - err: The current error message.
 *   - setErr: Callback for updating the error message.
 *   - createMatch: Function to create a new ranked match.
 *   - joinMatch: Function to join an existing ranked match.
 */
export default function useRankedMatch(matchId?: string) {
  const [match, setMatch] = useState<RankedMatch | null>(null);
  const [err, setErr] = useState("");
  const [eligibleMatches, setEligibleMatches] = useState<RankedMatch[] | null>(null);
  const auth = useAuth();
  const navigate = useNavigate();

  /**
   * Checks whether the current authenticated user is one of the
   * players in the ranked match.
   *
   * @param data - The ranked match data.
   * @returns True if the current user is in the match, false otherwise.
   */
  const isCurrentUserInMatch = useCallback(
    (data: RankedMatch): boolean => {
      return data.players.some((player) => player.username === auth.username);
    },
    [auth.username],
  );

  /**
   * Saves the active ranked match ID to localStorage while the match
   * is still ongoing. Removes it when the match is completed.
   *
   * @param data - The ranked match data.
   */
  const saveOrClearActiveMatch = useCallback((data: RankedMatch) => {
    if (data.status === "completed") {
      localStorage.removeItem("activeRankedMatchId");
      return;
    }

    localStorage.setItem("activeRankedMatchId", data.matchId);
  }, []);

  /**
   * Redirects the user into the live game if the match is in progress
   * and the current user is one of the players.
   *
   * @param data - The ranked match data.
   * @returns True if navigation occurred, false otherwise.
   */
  const goToGameIfReady = useCallback(
    (data: RankedMatch): boolean => {
      if (data.status === "in_progress" && data.gameId && isCurrentUserInMatch(data)) {
        navigate(`/game/${data.gameId}`);
        return true;
      }

      return false;
    },
    [navigate, isCurrentUserInMatch],
  );

  /**
   * Updates local state and localStorage after receiving ranked match data.
   *
   * @param data - The ranked match data.
   */
  const applyMatchUpdate = useCallback(
    (data: RankedMatch) => {
      setMatch(data);
      saveOrClearActiveMatch(data);
    },
    [saveOrClearActiveMatch],
  );

  /**
   * Converts unknown errors into a user-friendly error message.
   *
   * @param error - The thrown error.
   */
  const handleError = useCallback((error: unknown) => {
    setErr(error instanceof Error ? error.message : "Something went wrong.");
  }, []);

  /**
   * Fetches a ranked match by ID from the backend.
   *
   * @param id - The ranked match ID.
   * @returns The ranked match data.
   */
  const fetchMatchById = useCallback(async (id: string): Promise<RankedMatch> => {
    const response = await fetch(`/api/ranking/match/${id}`, {
      method: "GET",
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error("Failed to load ranked match.");
    }

    return (await response.json()) as RankedMatch;
  }, []);

  /**
   * Loads a ranked match by ID, updates state, and redirects to the live
   * game if the match has already started.
   *
   * @param id - The ranked match ID.
   */
  const loadMatchById = useCallback(
    async (id: string) => {
      try {
        setErr("");

        const data = await fetchMatchById(id);
        applyMatchUpdate(data);
        goToGameIfReady(data);
      } catch (error) {
        handleError(error);
      }
    },
    [applyMatchUpdate, fetchMatchById, goToGameIfReady, handleError],
  );

  /**
   * Creates a new ranked match for the selected game.
   *
   * On success, stores the match and redirects the user either to the
   * ranked match page or directly into the game if already started.
   *
   * @param gameKey - The selected ranked game key.
   */
  const createMatch = useCallback(
    async (gameKey: string) => {
      try {
        setErr("");

        const response = await fetch("/api/ranking/match/create", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            auth,
            payload: { gameKey },
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to create ranked match.");
        }

        const data = (await response.json()) as RankedMatch;
        applyMatchUpdate(data);

        if (!goToGameIfReady(data)) {
          navigate(`/rankedmatch/${data.matchId}`);
        }
      } catch (error) {
        handleError(error);
      }
    },
    [auth, applyMatchUpdate, goToGameIfReady, handleError, navigate],
  );

  /**
   * Joins an existing ranked match by ID.
   *
   * On success, stores the match and redirects the user either to the
   * ranked match page or directly into the game if already started.
   *
   * @param joinMatchId - The ranked match ID to join.
   */
  const joinMatch = useCallback(
    async (joinMatchId: string) => {
      try {
        setErr("");

        const response = await fetch(`/api/ranking/match/${joinMatchId}/join`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            auth,
            payload: {},
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to join ranked match.");
        }

        const data = (await response.json()) as RankedMatch;
        applyMatchUpdate(data);

        if (!goToGameIfReady(data)) {
          navigate(`/rankedmatch/${data.matchId}`);
        }
      } catch (error) {
        handleError(error);
      }
    },
    [auth, applyMatchUpdate, goToGameIfReady, handleError, navigate],
  );

  /**
   * Fetches all ranked matches the current user is eligible to join
   * for a given game and stores them in state.
   *
   * @param gameKey - The selected game key.
   */
  const loadEligibleMatches = useCallback(
    async (gameKey: string) => {
      try {
        setErr("");

        const response = await fetch(`/api/ranking/match/eligible/${auth.username}/${gameKey}`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Failed to load eligible matches.");
        }

        const data = (await response.json()) as RankedMatch[];
        setEligibleMatches(data);
      } catch (error) {
        handleError(error);
      }
    },
    [auth, handleError],
  );

  /**
   * Loads the ranked match from the route parameter when a match ID
   * is present in the URL.
   */
  useEffect(() => {
    if (!matchId) {
      return;
    }

    void loadMatchById(matchId);
  }, [matchId, loadMatchById]);

  /**
   * Restores a previously active ranked match from localStorage when
   * the page is opened without a route match ID.
   *
   * If the saved match no longer exists or the current user is not part
   * of that match, the stored match ID is removed.
   */
  useEffect(() => {
    if (matchId) {
      return;
    }

    const savedMatchId = localStorage.getItem("activeRankedMatchId");
    if (!savedMatchId) {
      return;
    }

    const restoreMatch = async () => {
      try {
        const data = await fetchMatchById(savedMatchId);

        if (!isCurrentUserInMatch(data)) {
          localStorage.removeItem("activeRankedMatchId");
          return;
        }

        applyMatchUpdate(data);

        if (!goToGameIfReady(data)) {
          navigate(`/rankedmatch/${savedMatchId}`);
        }
      } catch {
        localStorage.removeItem("activeRankedMatchId");
      }
    };

    void restoreMatch();
  }, [matchId, fetchMatchById, isCurrentUserInMatch, applyMatchUpdate, goToGameIfReady, navigate]);

  /**
   * Polls the backend every 3 seconds while the ranked match is active.
   *
   * Keeps the UI updated and redirects the user into the live game once
   * the match moves into the "in_progress" state.
   */
  useEffect(() => {
    if (!match?.matchId || match.status === "completed") {
      return;
    }

    const intervalId = window.setInterval(async () => {
      try {
        const data = await fetchMatchById(match.matchId);
        applyMatchUpdate(data);
        goToGameIfReady(data);
      } catch (error) {
        handleError(error);
      }
    }, 3000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [
    match?.matchId,
    match?.status,
    fetchMatchById,
    applyMatchUpdate,
    goToGameIfReady,
    handleError,
  ]);

  return {
    match,
    err,
    setErr,
    createMatch,
    joinMatch,
    loadEligibleMatches,
    eligibleMatches,
  };
}
