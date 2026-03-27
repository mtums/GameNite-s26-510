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
import "./Game.css";
import { gameNames } from "../util/consts.ts";
import useAuth from "../hooks/useAuth";

export default function FriendProfile() {
  const { username } = useParams<{ username: string }>();
  const { user } = useLoginContext();
  const { friends, sendFriendRequest, removeFriend } = useFriends();

  const [friendUser, setFriendUser] = useState<SafeUserInfo | null>(null);
  const [stats, setStats] = useState<FriendStats | null>(null);
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [requestMsg, setRequestMsg] = useState("");
  const [challengeGame, setChallengeGame] = useState("");
  const [challengeMsg, setChallengeMsg] = useState("");
  const auth = useAuth();

  const isOwnProfile = username === user.username;
  // Derive friend status from the live friends list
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
      })
      .catch(() => setError("Could not load profile."));
  }, [username]);

  // Only fetch ranked stats and match history if the viewer is friends with this user
  useEffect(() => {
    if (!username || !isFriend) return;

    void Promise.all([getFriendStats(username), getFriendMatchHistory(username)]).then(
      ([fetchedStats, fetchedHistory]) => {
        if (fetchedStats) setStats(fetchedStats);
        setMatchHistory(fetchedHistory);
      },
    );
  }, [username, isFriend]);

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

  const handleChallenge = async () => {
    if (!challengeGame || !username) return;
    const res = await fetch("/api/ranking/match/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        auth,
        payload: { gameKey: challengeGame, challengedUsername: username },
      }),
    });
    if (!res.ok) {
      setChallengeMsg("Could not send challenge.");
      return;
    }
    setChallengeMsg("Challenge sent! Go to the Ranked Match tab to play!");
  };

  return (
    <div className="content spacedSection friendProfilePage">
      <div className="friendProfileHeader">
        <div>
          <h2>{friendUser.display}</h2>
          <span className="smallAndGray">@{friendUser.username}</span>
          {!isFriend && (
            <p className="smallAndGray" style={{ marginTop: "0.25rem" }}>
              Member since {new Date(friendUser.createdAt).toLocaleDateString()}
            </p>
          )}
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

      {/* Friends can invite friends to play regardless of if either person has played a game yet */}
      {isFriend && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: "15rem" }}>
          <div>
            <h3>Start a game with this friend</h3>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <select
                value={challengeGame}
                aria-label="Challenge game selection"
                onChange={(e) => setChallengeGame(e.target.value)}
              >
                <option value="">Select a game</option>
                {Object.entries(gameNames).map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
              <button className="primary narrow" onClick={() => void handleChallenge()}>
                Send Challenge
              </button>
            </div>
            {challengeMsg && <p>{challengeMsg}</p>}
          </div>
        </div>
      )}

      {/* Full ranked stats and match history only visible to friends */}
      {isFriend && stats && <FriendRankedStats stats={stats} />}
      {isFriend && <FriendMatchHistory matches={matchHistory} currentUsername={user.username} />}
      {!isFriend && (
        <p className="smallAndGray">
          Add this player as a friend to see their ranked stats and match history.
        </p>
      )}
    </div>
  );
}
