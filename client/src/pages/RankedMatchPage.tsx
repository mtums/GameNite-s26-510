import "./Game.css";
import { useEffect, useMemo, useState } from "react";
import useAuth from "../hooks/useAuth.ts";
import { useNavigate, useParams } from "react-router-dom";

interface RankedPlayer {
  username: string;
  display: string;
  createdAt: string;
}

interface RankedMatch {
  matchId: string;
  status: "waiting" | "in_progress" | "completed";
  players: RankedPlayer[];
  gameKey: string;
  winnerId: string | null;
  eloChanges: Record<string, number>;
  updatedRatings?: Record<string, number>;
  createdAt?: string;
  completedAt?: string | null;
  gameId?: string;
}

export default function RankedMatchPage() {
  const [gameMode, setGameMode] = useState("");
  const [err, setErr] = useState("");
  const [match, setMatch] = useState<RankedMatch | null>(null);
  const [joinMatchId, setJoinMatchId] = useState("");

  const auth = useAuth();
  const navigate = useNavigate();
  const { matchId } = useParams();

  const winnerDisplay = useMemo(() => {
    if (!match?.winnerId) {
      return "Unknown";
    }

    const winnerEntry = Object.entries(match.updatedRatings ?? {}).find(
      ([playerName]) => playerName === match.winnerId,
    );
    if (winnerEntry) {
      return winnerEntry[0];
    }

    const eloEntry = Object.entries(match.eloChanges ?? {}).find(
      ([playerName, change]) => change > 0,
    );
    if (eloEntry) {
      return eloEntry[0];
    }

    return match.winnerId;
  }, [match]);

  useEffect(() => {
    if (matchId) {
      return;
    }

    const savedMatchId = localStorage.getItem("activeRankedMatchId");
    if (!savedMatchId) {
      return;
    }

    const tryRestoreMatch = async () => {
      try {
        const response = await fetch(`/api/ranking/match/${savedMatchId}`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          localStorage.removeItem("activeRankedMatchId");
          return;
        }

        const data = (await response.json()) as RankedMatch;
        const isPlayerInMatch = data.players.some((player) => player.username === auth.username);

        if (!isPlayerInMatch) {
          localStorage.removeItem("activeRankedMatchId");
          return;
        }

        setMatch(data);

        if (data.status === "completed") {
          localStorage.removeItem("activeRankedMatchId");
          navigate(`/rankedmatch/${savedMatchId}`);
          return;
        }

        if (data.status === "in_progress" && data.gameId) {
          navigate(`/game/${data.gameId}`);
          return;
        }

        navigate(`/rankedmatch/${savedMatchId}`);
      } catch {
        localStorage.removeItem("activeRankedMatchId");
      }
    };

    void tryRestoreMatch();
  }, [matchId, navigate, auth.username]);

  const handleCreateMatch = async () => {
    if (!gameMode) {
      setErr("Please select a game mode.");
      return;
    }

    try {
      setErr("");

      const response = await fetch("/api/ranking/match/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          auth,
          payload: {
            gameKey: gameMode,
          },
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create ranked match.");
      }

      const data = (await response.json()) as RankedMatch;

      setMatch(data);
      localStorage.setItem("activeRankedMatchId", data.matchId);

      if (data.status === "in_progress" && data.gameId) {
        navigate(`/game/${data.gameId}`);
        return;
      }

      navigate(`/rankedmatch/${data.matchId}`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Something went wrong.");
    }
  };

  const handleJoinExistingMatch = async () => {
    if (!joinMatchId) {
      setErr("Please enter a match ID.");
      return;
    }

    try {
      setErr("");

      const response = await fetch(`/api/ranking/match/${joinMatchId}/join`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          auth,
          payload: {},
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to join ranked match.");
      }

      const data = (await response.json()) as RankedMatch;

      setMatch(data);
      localStorage.setItem("activeRankedMatchId", data.matchId);

      if (data.status === "in_progress" && data.gameId) {
        navigate(`/game/${data.gameId}`);
        return;
      }

      navigate(`/rankedmatch/${data.matchId}`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Something went wrong.");
    }
  };

  useEffect(() => {
    if (!match?.matchId || match.status === "completed") {
      return;
    }

    const intervalId = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/ranking/match/${match.matchId}`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Failed to refresh ranked match.");
        }

        const data = (await response.json()) as RankedMatch;

        setMatch(data);

        if (data.status === "completed") {
          localStorage.removeItem("activeRankedMatchId");
          return;
        }

        localStorage.setItem("activeRankedMatchId", data.matchId);

        if (data.status === "in_progress" && data.gameId) {
          navigate(`/game/${data.gameId}`);
        }
      } catch (error) {
        setErr(error instanceof Error ? error.message : "Something went wrong.");
      }
    }, 3000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [match?.matchId, match?.status, navigate]);

  useEffect(() => {
    if (!matchId) {
      return;
    }

    const loadMatch = async () => {
      try {
        setErr("");

        const response = await fetch(`/api/ranking/match/${matchId}`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Failed to load ranked match.");
        }

        const data = (await response.json()) as RankedMatch;

        setMatch(data);

        if (data.status === "completed") {
          localStorage.removeItem("activeRankedMatchId");
          return;
        }

        localStorage.setItem("activeRankedMatchId", data.matchId);

        if (
          data.status === "in_progress" &&
          data.gameId &&
          data.players.some((player) => player.username === auth.username)
        ) {
          navigate(`/game/${data.gameId}`);
        }
      } catch (error) {
        setErr(error instanceof Error ? error.message : "Something went wrong.");
      }
    };

    void loadMatch();
  }, [matchId, navigate, auth.username]);

  let statusMessage = "Not joined yet";

  if (match?.status === "waiting") {
    statusMessage = "Waiting for opponent...";
  }

  if (match?.status === "in_progress") {
    statusMessage = "Match in progress";
  }

  if (match?.status === "completed") {
    statusMessage = "Match complete";
  }

  function getPlayerName(username: string) {
    const player = match?.players.find((p) => p.username === username);
    return player?.display ?? username;
  }

  console.log("completed match", match);
  console.log("updatedRatings", match?.updatedRatings);
  console.log("eloChanges", match?.eloChanges);

  return (
    <>
      <h2>Ranked Matchmaking</h2>

      {(!match || match.status === "waiting") && (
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
            <option value="guess">Guess</option>
            <option value="connect4">Connect 4</option>
          </select>

          {err && <p className="error-message">{err}</p>}

          <div>
            <button className="primary narrow" onClick={handleCreateMatch}>
              Create Match
            </button>
          </div>

          <div>
            <input
              type="text"
              value={joinMatchId}
              placeholder="Enter match ID"
              onChange={(e) => {
                setJoinMatchId(e.target.value);
                if (err) {
                  setErr("");
                }
              }}
            />
            <button className="primary narrow" onClick={handleJoinExistingMatch}>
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
                  <li key={player.username}>{player.display}</li>
                ))}
              </ul>
            </div>
          </>
        )}

        {match?.status === "completed" && (
          <div>
            <p>Winner: {winnerDisplay}</p>

            <p>Elo Changes:</p>
            <ul>
              {Object.entries(match.eloChanges ?? {}).map(([player, change]) => (
                <li key={`elo-${player}`}>
                  {player}: {change > 0 ? `+${change}` : change}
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
          </div>
        )}
      </div>
    </>
  );
}
