import { useCallback, useEffect, useState } from "react";
import useAuth from "./useAuth.ts";

export interface FriendInfo {
  username: string;
  display: string;
  createdAt: string;
}

export interface FriendRequest {
  requestId: string;
  from: FriendInfo;
  status: "pending" | "accepted" | "declined";
  createdAt: string;
}

/**
 * Manages the current user's friends list and friend requests.
 * Polls every 5 seconds so the UI stays in sync without requiring
 * a page navigation to pick up new requests or accepted friendships.
 */
export default function useFriends() {
  const auth = useAuth();
  const [friends, setFriends] = useState<FriendInfo[]>([]);
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [challengeCount, setChallengeCount] = useState(0);

  const fetchChallenges = useCallback(async () => {
    try {
      const res = await fetch(`/api/ranking/match/challenges/${auth.username}`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { matchId: string }[];
      setChallengeCount(data.length);
    } catch {
      setChallengeCount(0);
    }
  }, [auth.username]);

  const fetchFriends = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await fetch(`/api/friends/${auth.username}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load friends");
      const data = (await res.json()) as FriendInfo[];
      setFriends(data);
    } catch {
      setFriends([]);
    } finally {
      setLoading(false);
    }
  }, [auth.username]);

  const fetchIncoming = useCallback(async () => {
    try {
      const res = await fetch(`/api/friends/${auth.username}/requests/incoming`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const data = (await res.json()) as FriendRequest[];
      setIncoming(data);
    } catch {
      setIncoming([]);
    }
  }, [auth.username]);

  const sendFriendRequest = useCallback(
    async (toUsername: string): Promise<{ success: boolean; message: string }> => {
      try {
        const res = await fetch("/api/friends/request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ auth, payload: { toUsername } }),
        });
        if (!res.ok) {
          const body = (await res.json()) as { error: string };
          throw new Error(body.error);
        }
        return { success: true, message: "Friend request sent!" };
      } catch (e) {
        return {
          success: false,
          message: e instanceof Error ? e.message : "Could not send friend request",
        };
      }
    },
    [auth],
  );

  const respondToRequest = useCallback(
    async (requestId: string, accept: boolean): Promise<void> => {
      try {
        await fetch(`/api/friends/request/${requestId}/respond`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ auth, payload: { accept } }),
        });
        // Immediately refresh both lists after responding
        await fetchIncoming();
        await fetchFriends();
      } catch {
        setErr("Could not respond to request");
      }
    },
    [auth, fetchFriends, fetchIncoming],
  );

  const removeFriend = useCallback(
    async (friendUsername: string): Promise<void> => {
      try {
        await fetch(`/api/friends/${friendUsername}`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ auth, payload: {} }),
        });
        setFriends((prev) => prev.filter((f) => f.username !== friendUsername));
      } catch {
        setErr("Could not remove friend");
      }
    },
    [auth],
  );

  // Initial fetch
  useEffect(() => {
    void fetchFriends();
    void fetchIncoming();
    void fetchChallenges();
  }, [fetchFriends, fetchIncoming, fetchChallenges]);

  // Poll every 5 seconds so new requests and accepted friendships
  // appear without requiring the user to navigate away and back
  useEffect(() => {
    const interval = setInterval(() => {
      void fetchFriends();
      void fetchIncoming();
      void fetchChallenges();
    }, 5000);
    return () => clearInterval(interval);
  }, [fetchFriends, fetchIncoming, fetchChallenges]);

  return {
    friends,
    incoming,
    loading,
    err,
    challengeCount,
    sendFriendRequest,
    respondToRequest,
    removeFriend,
    refetch: fetchFriends,
  };
}
