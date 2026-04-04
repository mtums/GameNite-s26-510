import { useState, useEffect } from "react";
import useLoginContext from "../hooks/useLoginContext";
import useTimeSince from "../hooks/useTimeSince";
import useEditProfileForm from "../hooks/useEditProfileForm";
import FriendMatchHistory from "../components/FriendMatchHistory";
import { getFriendMatchHistory } from "../services/friendService";
import type { MatchRecord } from "../services/friendService";
import { gameNames } from "../util/consts";

export default function UpdateProfile() {
  const [rankings, setRankings] = useState<
    { gameKey: string; eloRating: number; division: string }[]
  >([]);
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>([]);
  const { user } = useLoginContext();
  const timeSince = useTimeSince();
  const [showPass, setShowPass] = useState(false);
  const { display, setDisplay, password, setPassword, confirm, setConfirm, err, handleSubmit } =
    useEditProfileForm();

  useEffect(() => {
    fetch(`/api/ranking/player/${user.username}`)
      .then((r) => r.json())
      .then((data) =>
        setRankings(data as { gameKey: string; eloRating: number; division: string }[]),
      )
      .catch(() => {});
  }, [user.username]);

  useEffect(() => {
    void getFriendMatchHistory(user.username).then((history) => {
      setMatchHistory(history);
    });
  }, [user.username]);

  return (
    <form className="content spacedSection" onSubmit={handleSubmit}>
      <h2>Profile</h2>
      <div>
        <h3>General information</h3>
        <ul>
          <li>Username: {user.username}</li>
          <li>Account created {timeSince(user.createdAt)}</li>
        </ul>
      </div>
      <hr />
      <div className="spacedSection">
        <h3>Ranked Stats</h3>
        <ul>
          {rankings.map((r) => (
            <li key={r.gameKey}>
              Elo Rating for {gameNames[r.gameKey as keyof typeof gameNames] ?? r.gameKey}:{" "}
              {r.eloRating} ({r.division})
            </li>
          ))}
        </ul>
        <FriendMatchHistory matches={matchHistory} currentUsername={user.username} />
      </div>
      <hr />
      <div className="spacedSection">
        <h3>Display name</h3>
        <div style={{ display: "flex", flexDirection: "row", gap: "0.5rem" }}>
          <input
            className="widefill notTooWide"
            value={display}
            onChange={(e) => setDisplay(e.target.value)}
          />
          <button
            className="secondary narrow"
            onClick={(e) => {
              e.preventDefault();
              setDisplay(user.display);
            }}
          >
            Reset
          </button>
        </div>
      </div>
      <hr />
      <div className="spacedSection">
        <h3>Reset password</h3>
        <div style={{ display: "flex", flexDirection: "row", gap: "0.5rem" }}>
          <input
            type={showPass ? "input" : "password"}
            className="widefill notTooWide"
            placeholder="New password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            className="secondary narrow"
            onClick={(e) => {
              e.preventDefault();
              setPassword("");
              setConfirm("");
            }}
          >
            Reset
          </button>
          <button
            className="secondary narrow"
            aria-label="Toggle show password"
            onClick={(e) => {
              e.preventDefault();
              setShowPass((v) => !v);
            }}
          >
            {showPass ? "Hide" : "Reveal"}
          </button>
        </div>
        <div style={{ display: "flex", flexDirection: "row", gap: "0.5rem" }}>
          <input
            type={showPass ? "input" : "password"}
            className="widefill notTooWide"
            placeholder="Confirm new password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
      </div>
      <hr />
      {err && <p className="error-message">{err}</p>}
      <div>
        <button className="primary narrow">Submit</button>
      </div>
      <div className="smallAndGray">After updating your profile, you will be logged out</div>
    </form>
  );
}
