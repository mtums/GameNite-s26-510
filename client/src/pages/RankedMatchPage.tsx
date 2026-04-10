import "./Game.css";
import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import useRankedMatch from "../hooks/useRankedMatch.ts";
import { gameNames } from "../util/consts.ts";
import useAuth from "../hooks/useAuth.ts";
import UserLink from "../components/UserLink.tsx";
import type { SafeUserInfo } from "@gamenite/shared";
import useTimeSince from "../hooks/useTimeSince.ts";

export default function RankedMatchPage() {
  const { matchId } = useParams();
  const { match, err, setErr, createMatch, joinMatch, loadEligibleMatches, eligibleMatches } =
    useRankedMatch(matchId);

  interface ChallengeMatch {
    matchId: string;
    gameKey: string;
    players: { display: string; userId: string }[];
  }

  const auth = useAuth();
  const { username } = auth;
  const [challenges, setChallenges] = useState<ChallengeMatch[]>([]);

  useEffect(() => {
    fetch(`/api/ranking/match/challenges/${username}`, {
      credentials: "include",
    })
      .then((r) => r.json())
      .then((data) => setChallenges(data as ChallengeMatch[]))
      .catch(() => {});
  }, [username]);

  const [gameMode, setGameMode] = useState("");
  const timeSince = useTimeSince();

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
            <div style={{ display: "flex", flexDirection: "row", gap: "0.5rem" }}>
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
              <button
                className="primary narrow"
                onClick={() => {
                  if (!gameMode) {
                    setErr("Please select a game mode.");
                    return;
                  }
                  void loadEligibleMatches(gameMode);
                }}
              >
                Load Joinable Matches
              </button>
            </div>

            <hr />
          </div>
        )}

        <div>
          <p>Status: {statusMessage}</p>

          {match && (
            <>
              <p>Game Mode: {match.gameKey}</p>
              <p>Match ID: {match.matchId}</p>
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
          <h3
            style={{
              marginTop: "2rem",
              gap: "0.5rem",
            }}
          >
            Joinable Matches:
          </h3>
          {[...(eligibleMatches ?? [])].reverse().map((match) => {
            const createdAt = match.createdAt ? new Date(match.createdAt) : new Date();
            const convertedPlayer: SafeUserInfo = {
              username: match.players[0].username,
              display: match.players[0].display,
              createdAt,
            };

            return (
              <div
                onClick={() => joinMatch(match.matchId)}
                key={match.matchId}
                className="gameSummary"
                role="listitem"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  cursor: "pointer",
                }}
              >
                <div
                  style={{
                    display: "flex",
                  }}
                >
                  <div className="stats">
                    {match.status}
                    {match.status !== "completed" && `, 2 players`}
                  </div>
                  <p>match id: {match.matchId}</p>
                </div>

                <div className="lastActivity">
                  <UserLink user={convertedPlayer} capitalize /> created{" "}
                  {timeSince(convertedPlayer.createdAt)}
                </div>
              </div>
            );
          })}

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
