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
 * Friend API calls are stubbed and ready for Task 14 backend integration.
 *
 * Once backend is merged, replace the stub implementations below
 * with real fetch calls to the friend endpoints.
 */
export default function useFriends() {
  const auth = useAuth();
  const [friends, setFriends] = useState<FriendInfo[]>([]);
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // Stub: replace with GET /api/friends when feature 14 merges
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
      // Stub: silently fail until backend exists
      setFriends([]);
    } finally {
      setLoading(false);
    }
  }, [auth.username]);

  // Stub: replace with GET /api/friends/requests/incoming
  const fetchIncoming = useCallback(async () => {
    try {
      const res = await fetch(`/api/friends/requests/incoming`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const data = (await res.json()) as FriendRequest[];
      setIncoming(data);
    } catch {
      setIncoming([]);
    }
  }, []);

  // Stub: replace with POST /api/friends/request
  const sendFriendRequest = useCallback(
    async (toUsername: string): Promise<{ success: boolean; message: string }> => {
      try {
        const res = await fetch("/api/friends/request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ auth, payload: { toUsername } }),
        });
        if (!res.ok) throw new Error("Failed to send friend request");
        return { success: true, message: "Friend request sent!" };
      } catch {
        return {
          success: false,
          message: "Friend requests not available yet — backend coming soon!",
        };
      }
    },
    [auth],
  );

  // Stub: replace with POST /api/friends/request/:id/respond
  const respondToRequest = useCallback(
    async (requestId: string, accept: boolean): Promise<void> => {
      try {
        await fetch(`/api/friends/request/${requestId}/respond`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ auth, payload: { accept } }),
        });
        await fetchIncoming();
        await fetchFriends();
      } catch {
        setErr("Could not respond to request");
      }
    },
    [auth, fetchFriends, fetchIncoming],
  );

  // Stub: replace with DELETE /api/friends/:username
  const removeFriend = useCallback(
    async (friendUsername: string): Promise<void> => {
      try {
        await fetch(`/api/friends/${friendUsername}`, {
          method: "DELETE",
          credentials: "include",
          body: JSON.stringify({ auth }),
        });
        setFriends((prev) => prev.filter((f) => f.username !== friendUsername));
      } catch {
        setErr("Could not remove friend");
      }
    },
    [auth],
  );

  useEffect(() => {
    void fetchFriends();
    void fetchIncoming();
  }, [fetchFriends, fetchIncoming]);

  return {
    friends,
    incoming,
    loading,
    err,
    sendFriendRequest,
    respondToRequest,
    removeFriend,
    refetch: fetchFriends,
  };
}
