import { useEffect, useState } from "react";
import { useParams, NavLink } from "react-router-dom";
import useLoginContext from "../hooks/useLoginContext";
import { getUserById } from "../services/userService";
import type { SafeUserInfo } from "@gamenite/shared";
import FriendRankedStats from "../components/FriendRankedStats";
import FriendMatchHistory from "../components/FriendMatchHistory";
import { getMockFriendStats, getMockMatchHistory } from "../services/friendService";
import type { FriendStats, MatchRecord } from "../services/friendService";
import "../components/FriendProfile.css";

export default function FriendProfile() {
  const { username } = useParams<{ username: string }>();
  const { user } = useLoginContext();

  const [friendUser, setFriendUser] = useState<SafeUserInfo | null>(null);
  const [stats, setStats] = useState<FriendStats | null>(null);
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>([]);
  const [isFriend, setIsFriend] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isOwnProfile = username === user.username;

  useEffect(() => {
    if (!username) return;
    setLoading(true);
    setError(null);

    getUserById(username)
      .then((res) => {
        if (!res || "error" in res) {
          setError("User not found.");
          return;
        }
        setFriendUser(res);
        setStats(getMockFriendStats(username));
        setMatchHistory(getMockMatchHistory(username));
        setIsFriend(false);
      })
      .catch(() => setError("Could not load profile."))
      .finally(() => setLoading(false));
  }, [username]);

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

  if (loading) return <div className="content spacedSection">Loading...</div>;
  if (error || !friendUser)
    return <div className="content spacedSection">{error ?? "User not found."}</div>;

  return (
    <div className="content spacedSection friendProfilePage">
      <div className="friendProfileHeader">
        <div>
          <h2>{friendUser.display}</h2>
          <span className="smallAndGray">@{friendUser.username}</span>
        </div>
        <button
          className={`friendToggleBtn ${isFriend ? "friendToggleBtn--remove" : "friendToggleBtn--add"}`}
          onClick={() => setIsFriend((prev) => !prev)}
        >
          {isFriend ? "Remove Friend" : "Add Friend"}
        </button>
      </div>

      {stats && <FriendRankedStats stats={stats} />}
      <FriendMatchHistory matches={matchHistory} currentUsername={user.username} />
    </div>
  );
}
