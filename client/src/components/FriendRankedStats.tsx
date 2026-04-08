import type { FriendStats } from "../services/friendService";

interface FriendRankedStatsProps {
  stats: FriendStats;
}

const tierLabels: Record<string, string> = {
  bronze: "Bronze",
  silver: "Silver",
  gold: "Gold",
  platinum: "Platinum",
  diamond: "Diamond",
};

/**
 * Displays a friend's ranked stats: Elo, tier, wins, losses, and win rate.
 */
export default function FriendRankedStats({ stats }: FriendRankedStatsProps) {
  const totalGames = stats.wins + stats.losses;
  const winRate = totalGames > 0 ? Math.round((stats.wins / totalGames) * 100) : 0;

  return (
    <div className="friendStatsSection">
      <h3>Ranked Stats</h3>
      <div className="friendStatsGrid">
        <div className="statCard">
          <span className="statValue">{stats.elo}</span>
          <span className="statLabel">Highest Elo Rating</span>
        </div>
        <div className="statCard">
          <span className={`statValue tierLabel tierLabel--${stats.tier}`}>
            {tierLabels[stats.tier] ?? stats.tier}
          </span>
          <span className="statLabel">Tier</span>
        </div>
        <div className="statCard">
          <span className="statValue">{stats.wins}</span>
          <span className="statLabel">Wins</span>
        </div>
        <div className="statCard">
          <span className="statValue">{stats.losses}</span>
          <span className="statLabel">Losses</span>
        </div>
        <div className="statCard">
          <span className="statValue">{winRate}%</span>
          <span className="statLabel">Win Rate</span>
        </div>
      </div>
    </div>
  );
}
