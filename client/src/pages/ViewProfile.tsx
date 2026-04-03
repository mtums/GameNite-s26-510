import type { SafeUserInfo } from "@gamenite/shared";
import { useEffect, useState } from "react";
import useTimeSince from "../hooks/useTimeSince";
import { getUserById } from "../services/userService";
import useFriends from "../hooks/useFriends";
import FriendMatchHistory from "../components/FriendMatchHistory";
import FriendRankedStats from "../components/FriendRankedStats";
import { getFriendMatchHistory, getFriendStats } from "../services/friendService";
import type { FriendStats, MatchRecord } from "../services/friendService";

interface ViewProfileProps {
  username: string;
}

export default function ViewProfile({ username }: ViewProfileProps) {
  const [componentState, setComponentState] = useState<
    { type: "waiting" } | { type: "error"; msg: string } | { type: "profile"; user: SafeUserInfo }
  >({ type: "waiting" });
  const timeSince = useTimeSince();
  const [stats, setStats] = useState<FriendStats | null>(null);
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>([]);
  const { friends, sendFriendRequest, removeFriend } = useFriends();
  const [requestMsg, setRequestMsg] = useState("");

  const isFriend = friends.some((f) => f.username === username);

  useEffect(() => {
    let cancel = false;

    getUserById(username)
      .then((response) => {
        if (cancel) return;
        if ("error" in response) {
          setComponentState({ type: "error", msg: response.error });
        } else {
          setComponentState({ type: "profile", user: response });
        }
      })
      .catch((err) => {
        if (cancel) return;
        setComponentState({ type: "error", msg: `${err}` });
      });

    return () => {
      cancel = true;
    };
  }, [username]);

  useEffect(() => {
    void Promise.all([getFriendStats(username), getFriendMatchHistory(username)]).then(
      ([fetchedStats, fetchedHistory]) => {
        if (fetchedStats) setStats(fetchedStats);
        setMatchHistory(fetchedHistory);
      },
    );
  }, [username]);

  const handleToggleFriend = async () => {
    setRequestMsg("");
    if (isFriend) {
      await removeFriend(username);
    } else {
      const result = await sendFriendRequest(username);
      setRequestMsg(result.message);
    }
  };

  switch (componentState.type) {
    case "error":
      return <div style={{ color: "#f00" }}>{componentState.msg}</div>;
    case "waiting":
      return <div>Loading...</div>;
    case "profile":
      return (
        <>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h2>Profile for {componentState.user.display}</h2>
            <div>
              <button
                className={`friendToggleBtn ${isFriend ? "friendToggleBtn--remove" : "friendToggleBtn--add"}`}
                onClick={() => void handleToggleFriend()}
              >
                {isFriend ? "Remove Friend" : "Add Friend"}
              </button>
              {requestMsg && (
                <p style={{ margin: "0.25rem 0 0", fontSize: "0.85rem" }}>{requestMsg}</p>
              )}
            </div>
          </div>
          <div>
            <ul>
              <li>Username: {componentState.user.username}</li>
              <li>Account created {timeSince(componentState.user.createdAt)}</li>
            </ul>
            <hr />
            <div className="spacedSection">
              {stats && <FriendRankedStats stats={stats} />}
              <FriendMatchHistory matches={matchHistory} currentUsername={username} />
            </div>
            <hr />
          </div>
        </>
      );
  }
}
