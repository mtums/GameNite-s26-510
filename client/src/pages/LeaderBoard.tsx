import { useState } from "react";
import { gameNames } from "../util/consts.ts";
import "./LeaderBoard.css";
import useLeaderBoard from "../hooks/useLeaderBoard.ts";
import useLoginContext from "../hooks/useLoginContext.ts";

export default function LeaderBoard() {
  const [selectedGameKey, setSelectedGameKey] = useState("");
  const {
    userEntry,
    loadUserEntry,
    leaderboardEntries,
    errorMessage,
    setErrorMessage,
    loadLeaderboard,
  } = useLeaderBoard();
  const user = useLoginContext();
  const userIndex = leaderboardEntries.findIndex(
    (player) => player.user.username === user.user.username,
  );

  return (
    <div className="content">
      <div className="spaceSection">
        <h2>Leader Board</h2>

        <div
          style={{
            display: "flex",
            gap: "0.5rem",
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <div>
            <select
              value={selectedGameKey}
              aria-label="Game selection"
              onChange={(e) => {
                setSelectedGameKey(e.target.value);
                if (errorMessage) setErrorMessage("");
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

          <div>
            <button
              className="primary narrow"
              onClick={() => {
                if (!selectedGameKey) {
                  setErrorMessage("Please select a game mode.");
                  return;
                }
                void loadLeaderboard(selectedGameKey);
                void loadUserEntry(selectedGameKey);
              }}
            >
              Select
            </button>
          </div>

          {errorMessage && <p className="error-message">{errorMessage}</p>}
        </div>

        <div>
          <br />
          <h3>Your Ranking:</h3>
          <p>Rank: {userIndex >= 0 && userIndex + 1}</p>
          <p>Division: {userEntry?.division}</p>
          <p>Elo: {userEntry?.eloRating}</p>
          <p>Wins: {userEntry?.wins}</p>
          <p>Losses: {userEntry?.losses}</p>
        </div>

        <hr />

        <div>
          <h3>Global League:</h3>
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Player</th>
                <th>Division</th>
                <th>Elo</th>
                <th>Wins</th>
                <th>Losses</th>
              </tr>
            </thead>
            <tbody>
              {leaderboardEntries.map((player, index) => (
                <tr key={player.rankingId}>
                  <td>{index + 1}</td>
                  <td>{player.user.display}</td>
                  <td>{player.division}</td>
                  <td>{player.eloRating}</td>
                  <td>{player.wins}</td>
                  <td>{player.losses}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
