import "./Game.css";
import { useState } from "react";

interface RankedMatch {
  matchId: string;
  status: "waiting" | "in_progress" | "completed";
  players: string[];
  gameMode: string;
  winnerId?: string;
  eloChanges?: Record<string, number>;
  updatedRatings?: Record<string, number>;
}

export default function RankedMatchPage() {
  const [gameMode, setGameMode] = useState("");
  const [err, setErr] = useState("");
  const [match, setMatch] = useState<RankedMatch | null>(null);

  const handleJoinGame = () => {
    if (!gameMode) {
      setErr("Please select a game mode.");
      return;
    }

    setErr("");

    const mockMatch: RankedMatch = {
      matchId: "match-123",
      status: "waiting",
      players: ["you"],
      gameMode: gameMode,
      winnerId: "opponent1",
      eloChanges: {
        you: -18,
        opponent1: +18,
      },
      updatedRatings: {
        you: 982,
        opponent1: 1018,
      },
    };

    setMatch(mockMatch);

    setTimeout(() => {
      setMatch({
        ...mockMatch,
        status: "in_progress",
        players: ["you", "opponent1"],
      });
    }, 3000);

    setTimeout(() => {
      setMatch({
        ...mockMatch,
        status: "completed",
        players: ["you", "opponent1"],
      });
    }, 6000);
  };

  let statusMessage = "Not joined yet";

  if (match?.status === "waiting") {
    statusMessage = "Searching for opponent...";
  }

  if (match?.status === "in_progress") {
    statusMessage = "Match in progress";
  }

  if (match?.status === "completed") {
    statusMessage = "Match complete";
  }

  return (
    <>
      <h2>Ranked Matchmaking</h2>

      <div>
        <select
          value={gameMode}
          aria-label="Game mode selection"
          onChange={(e) => {
            setGameMode(e.target.value);
            if (err) {
              setErr("");
            }
          }}
        >
          <option value="">— Select game mode —</option>
          <option value="nim">Nim</option>
          <option value="connect4">Connect 4</option>
        </select>
      </div>

      {err && <p className="error-message">{err}</p>}

      <div>
        <button className="primary narrow" onClick={handleJoinGame}>
          Join Match
        </button>
      </div>

      <div>
        <p>Status: {statusMessage}</p>

        {match && (
          <>
            <p>Match ID: {match.matchId}</p>
            <p>Game Mode: {match.gameMode}</p>
            <p>Players Joined: {match.players.length}</p>
            <div>
              <p>Players:</p>
              <ul>
                {match.players.map((player) => (
                  <li key={player}>{player}</li>
                ))}
              </ul>
            </div>
          </>
        )}

        {match?.status === "completed" && (
          <div>
            <p>Winner: {match.winnerId}</p>

            <p>Elo Changes:</p>
            <ul>
              {Object.entries(match.eloChanges ?? {}).map(([player, change]) => (
                <li key={player}>
                  {player}: {change > 0 ? `+${change}` : change}
                </li>
              ))}
            </ul>
          </div>
        )}

        <p>Updated Ratings:</p>
        <ul>
          {Object.entries(match?.updatedRatings ?? {}).map(([player, rating]) => (
            <li key={player}>
              {player}: {rating}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
