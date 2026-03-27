import "./Game.css";
import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import useRankedMatch from "../hooks/useRankedMatch.ts";
import { gameNames } from "../util/consts.ts";
import useAuth from "../hooks/useAuth.ts";

export default function RankedMatchPage() {
  const { matchId } = useParams();
  const { match, err, setErr, createMatch, joinMatch } = useRankedMatch(matchId);

  interface ChallengeMatch {
    matchId: string;
    gameKey: string;
    players: { display: string; userId: string }[];
  }

  const auth = useAuth();
  const [challenges, setChallenges] = useState<ChallengeMatch[]>([]);

  useEffect(() => {
    fetch(`/api/ranking/match/challenges/${auth.username}`, {
      credentials: "include",
    })
      .then((r) => r.json())
      .then((data) => setChallenges(data as ChallengeMatch[]))
      .catch(() => {});
  }, [auth.username]);

  const [gameMode, setGameMode] = useState("");
  const [joinMatchId, setJoinMatchId] = useState("");

  let statusMessage = "Not joined yet";

  if (match?.status === "waiting") statusMessage = "Waiting for opponent...";
  if (match?.status === "in_progress") statusMessage = "Match in progress";
  if (match?.status === "completed") statusMessage = "Match complete";

  function getPlayerName(id: string) {
    const player = match?.players.find((p) => p.userId === id);
    return player?.display ?? id;
  }

  return (
    <div className="content">
      <div className="spaceSection">
        <h2>Ranked Matchmaking</h2>

        {challenges.length > 0 && (
          <div>
            <h3>Pending Challenges</h3>
            {challenges.map((challenge) => (
              <div
                key={challenge.matchId}
                style={{
                  display: "flex",
                  gap: "0.5rem",
                  alignItems: "center",
                  marginBottom: "0.5rem",
                }}
              >
                <span>
                  {challenge.players[0]?.display} challenged you to a game of{" "}
                  {gameNames[challenge.gameKey as keyof typeof gameNames] ?? challenge.gameKey}
                </span>
                <span className="smallAndGray">Match ID: {challenge.matchId}</span>
                <button
                  className="primary narrow"
                  onClick={() => void joinMatch(challenge.matchId)}
                >
                  Accept
                </button>
              </div>
            ))}
            <hr />
          </div>
        )}

        {(!match || match.status === "waiting") && (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <div>
              <select
                value={gameMode}
                aria-label="Game selection"
                onChange={(e) => {
                  setGameMode(e.target.value);
                  if (err) setErr("");
                }}
              >
                <option value="">— Select a game —</option>
                {Object.entries(gameNames).map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            {err && <p className="error-message">{err}</p>}
            <div>
              <button
                className="primary narrow"
                onClick={() => {
                  if (!gameMode) {
                    setErr("Please select a game mode.");
                    return;
                  }
                  void createMatch(gameMode);
                }}
              >
                Create New Match
              </button>
            </div>

            <hr />

            <div style={{ display: "flex", flexDirection: "row", gap: "0.5rem" }}>
              <input
                type="text"
                value={joinMatchId}
                placeholder="Enter match ID"
                onChange={(e) => {
                  setJoinMatchId(e.target.value);
                  if (err) setErr("");
                }}
              />
              <button
                className="primary narrow"
                onClick={() => {
                  if (!joinMatchId) {
                    setErr("Please enter a match ID.");
                    return;
                  }
                  void joinMatch(joinMatchId);
                }}
              >
                Join Existing Match
              </button>
            </div>
          </div>
        )}

        <div>
          <p>Status: {statusMessage}</p>

          {match && (
            <>
              <p>Match ID: {match.matchId}</p>
              <p>Game Mode: {match.gameKey}</p>
              <p>Players Joined: {match.players.length}</p>
              <div>
                <p>Players:</p>
                <ul>
                  {match.players.map((player) => (
                    <li key={player.userId}>{player.display}</li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {match?.status === "completed" && (
            <strong>
              <hr />

              <p>Winner: {match.winnerId ? getPlayerName(match.winnerId) + " 🎉" : "Unknown"}</p>

              <p>Elo Changes:</p>
              <ul>
                {Object.entries(match.eloChanges ?? {}).map(([playerId, change]) => (
                  <li key={playerId}>
                    {getPlayerName(playerId)}: {change > 0 ? `+${change}` : change}
                  </li>
                ))}
              </ul>

              <p>Updated Ratings:</p>
              <ul>
                {Object.entries(match.updatedRatings ?? {}).map(([playerId, rating]) => (
                  <li key={playerId}>
                    {getPlayerName(playerId)}: {rating}
                  </li>
                ))}
              </ul>
            </strong>
          )}
        </div>
      </div>
    </div>
  );
}
