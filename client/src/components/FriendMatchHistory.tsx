import { NavLink } from "react-router-dom";
import useTimeSince from "../hooks/useTimeSince";
import type { MatchRecord } from "../services/friendService";
import { gameNames } from "../util/consts";

const gameNamesMap: Record<string, string> = gameNames;

interface FriendMatchHistoryProps {
  matches: MatchRecord[];
  currentUsername: string;
}

export default function FriendMatchHistory({ matches, currentUsername }: FriendMatchHistoryProps) {
  const timeSince = useTimeSince();

  if (matches.length === 0) {
    return (
      <div className="friendMatchSection">
        <h3>Match History</h3>
        <p className="smallAndGray">No ranked matches played yet.</p>
      </div>
    );
  }

  return (
    <div className="friendMatchSection">
      <h3>Match History</h3>
      <div className="matchList" role="list">
        {matches.map((match) => {
          const didWin = match.winnerUsername === match.playerUsername;
          const isH2H = match.opponentUsername === currentUsername;

          return (
            <div
              key={match.matchId}
              className={`matchRow ${didWin ? "matchRow--win" : "matchRow--loss"} ${isH2H ? "matchRow--h2h" : ""}`}
              role="listitem"
            >
              <span className={`matchResult ${didWin ? "matchResult--win" : "matchResult--loss"}`}>
                {didWin ? "W" : "L"}
              </span>
              <span className="matchGame">{gameNamesMap[match.gameType] ?? match.gameType}</span>
              <span className="matchOpponent">
                vs{" "}
                <NavLink to={`/friends/${match.opponentUsername}`}>{match.opponentDisplay}</NavLink>
                {isH2H && <span className="h2hBadge"> · vs you</span>}
              </span>
              <span className="matchEloChange">
                {match.eloChange >= 0 ? "+" : ""}
                {match.eloChange} Elo
              </span>
              <span className="matchTime smallAndGray">{timeSince(match.playedAt)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
