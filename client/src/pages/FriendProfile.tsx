import { useEffect, useState } from "react";
import { useParams, NavLink } from "react-router-dom";
import useLoginContext from "../hooks/useLoginContext";
import { getUserById } from "../services/userService";
import type { SafeUserInfo } from "@gamenite/shared";
import FriendRankedStats from "../components/FriendRankedStats";
import FriendMatchHistory from "../components/FriendMatchHistory";
import { getFriendStats, getFriendMatchHistory } from "../services/friendService";
import type { FriendStats, MatchRecord } from "../services/friendService";
import useFriends from "../hooks/useFriends";

export default function FriendProfile() {
  const { username } = useParams<{ username: string }>();
  const { user } = useLoginContext();
  const { friends, sendFriendRequest, removeFriend } = useFriends();

  const [friendUser, setFriendUser] = useState<SafeUserInfo | null>(null);
  const [stats, setStats] = useState<FriendStats | null>(null);
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [requestMsg, setRequestMsg] = useState("");

  const isOwnProfile = username === user.username;
  // Derive friend status from the live friends list rather than local toggle state
  const isFriend = friends.some((f) => f.username === username);

  useEffect(() => {
    if (!username) return;

    getUserById(username)
      .then((res) => {
        if (!res || "error" in res) {
          setError("User not found.");
          return;
        }
        setFriendUser(res);
        // Fetch real ranked stats and match history in parallel
        return Promise.all([getFriendStats(username), getFriendMatchHistory(username)]);
      })
      .then((results) => {
        if (!results) return;
        const [fetchedStats, fetchedHistory] = results;
        if (fetchedStats) setStats(fetchedStats);
        setMatchHistory(fetchedHistory);
      })
      .catch(() => setError("Could not load profile."));
  }, [username]);

  const handleToggleFriend = async () => {
    if (!username) return;
    setRequestMsg("");
    if (isFriend) {
      await removeFriend(username);
    } else {
      const result = await sendFriendRequest(username);
      setRequestMsg(result.message);
    }
  };

  if (isOwnProfile) {
    return (
      <div className="content spacedSection">
        <p>
          This is your own profile.{" "}
          <NavLink to={`/profile/${user.username}`}>View your profile instead.</NavLink>
        </p>
      </div>
    );
  }

  if (error || !friendUser)
    return <div className="content spacedSection">{error ?? "User not found."}</div>;

  return (
    <div className="content spacedSection friendProfilePage">
      <div className="friendProfileHeader">
        <div>
          <h2>{friendUser.display}</h2>
          <span className="smallAndGray">@{friendUser.username}</span>
        </div>
        <div>
          <button
            className={`friendToggleBtn ${isFriend ? "friendToggleBtn--remove" : "friendToggleBtn--add"}`}
            onClick={() => void handleToggleFriend()}
          >
            {isFriend ? "Remove Friend" : "Add Friend"}
          </button>
          {requestMsg && <p>{requestMsg}</p>}
        </div>
      </div>

      {stats && <FriendRankedStats stats={stats} />}
      <FriendMatchHistory matches={matchHistory} currentUsername={user.username} />
    </div>
  );
}
