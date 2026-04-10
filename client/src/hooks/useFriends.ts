import { useCallback, useEffect, useState } from "react";
import useAuth from "./useAuth.ts";
import useLoginContext from "./useLoginContext.ts";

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
  const { username, password } = auth;
  const [friends, setFriends] = useState<FriendInfo[]>([]);
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [challengeCount, setChallengeCount] = useState(0);
  const { socket } = useLoginContext();

  const fetchChallenges = useCallback(async () => {
    try {
      const res = await fetch(`/api/ranking/match/challenges/${username}`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { matchId: string }[];
      setChallengeCount(data.length);
    } catch {
      setChallengeCount(0);
    }
  }, [username]);

  const fetchFriends = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await fetch(`/api/friends/${username}`, {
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
  }, [username]);

  const fetchIncoming = useCallback(async () => {
    try {
      const res = await fetch(`/api/friends/${username}/requests/incoming`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const data = (await res.json()) as FriendRequest[];
      setIncoming(data);
    } catch {
      setIncoming([]);
    }
  }, [username]);

  const sendFriendRequest = useCallback(
    async (toUsername: string): Promise<{ success: boolean; message: string }> => {
      try {
        const res = await fetch("/api/friends/request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ auth: { username, password }, payload: { toUsername } }),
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
    [username, password],
  );

  const respondToRequest = useCallback(
    async (requestId: string, accept: boolean): Promise<void> => {
      try {
        await fetch(`/api/friends/request/${requestId}/respond`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ auth: { username, password }, payload: { accept } }),
        });
        // Immediately refresh both lists after responding
        await fetchIncoming();
        await fetchFriends();
      } catch {
        setErr("Could not respond to request");
      }
    },
    [username, password, fetchFriends, fetchIncoming],
  );

  const removeFriend = useCallback(
    async (friendUsername: string): Promise<void> => {
      try {
        await fetch(`/api/friends/${friendUsername}`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ auth: { username, password }, payload: {} }),
        });
        setFriends((prev) => prev.filter((f) => f.username !== friendUsername));
      } catch {
        setErr("Could not remove friend");
      }
    },
    [username, password],
  );

  // Initial fetch
  useEffect(() => {
    void fetchFriends();
    void fetchIncoming();
    void fetchChallenges();
  }, [fetchFriends, fetchIncoming, fetchChallenges]);

  // dont do a push/pull - use websocket architecture where we do 1 min, not 5 seconds to avoid
  // 502 errors and from overflowing the server with friend requests.

  //keep api the same, just add the push/pull architecture on the backend.
  // The client will still poll every 5 seconds,
  // but the server will only respond with new data if there have been changes to the friends list or incoming requests. This way we can keep the UI responsive without overwhelming the server with requests.

  // Poll every 5 seconds so new requests and accepted friendships
  // appear without requiring the user to navigate away and back
  useEffect(() => {
    socket.emit("friendsSubscribe", { auth: { username, password }, payload: username });

    const handleFriendsUpdated = () => {
      void fetchFriends();
      void fetchIncoming();
      void fetchChallenges();
    };
    socket.on("friendsUpdated", handleFriendsUpdated);
    return () => {
      socket.off("friendsUpdated", handleFriendsUpdated);
    };
  }, [socket, username, password, fetchFriends, fetchIncoming, fetchChallenges]);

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
