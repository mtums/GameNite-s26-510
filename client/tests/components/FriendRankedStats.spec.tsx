import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import FriendRankedStats from "../../src/components/FriendRankedStats";

describe("FriendRankedStats", () => {
  it("renders all stat labels", () => {
    render(<FriendRankedStats stats={{ elo: 1200, tier: "gold", wins: 10, losses: 5 }} />);
    expect(screen.getByText("Highest Elo Rating")).not.toBeNull();
    expect(screen.getByText("Tier")).not.toBeNull();
    expect(screen.getByText("Wins")).not.toBeNull();
    expect(screen.getByText("Losses")).not.toBeNull();
    expect(screen.getByText("Win Rate")).not.toBeNull();
  });

  it("renders elo, wins, and losses correctly", () => {
    render(<FriendRankedStats stats={{ elo: 1342, tier: "gold", wins: 18, losses: 9 }} />);
    expect(screen.getByText("1342")).not.toBeNull();
    expect(screen.getByText("18")).not.toBeNull();
    expect(screen.getByText("9")).not.toBeNull();
  });

  it("renders the human-readable tier label", () => {
    render(<FriendRankedStats stats={{ elo: 1000, tier: "platinum", wins: 5, losses: 2 }} />);
    expect(screen.getByText("Platinum")).not.toBeNull();
  });

  it("falls back to raw tier string for unknown tiers", () => {
    render(
      // @ts-expect-error intentional unknown tier for test
      <FriendRankedStats stats={{ elo: 1000, tier: "legend", wins: 1, losses: 0 }} />,
    );
    expect(screen.getByText("legend")).not.toBeNull();
  });

  it("calculates win rate correctly", () => {
    render(<FriendRankedStats stats={{ elo: 1200, tier: "silver", wins: 3, losses: 1 }} />);
    expect(screen.getByText("75%")).not.toBeNull();
  });

  it("shows 0% win rate when no games played", () => {
    render(<FriendRankedStats stats={{ elo: 1000, tier: "bronze", wins: 0, losses: 0 }} />);
    expect(screen.getByText("0%")).not.toBeNull();
  });

  it("shows 100% win rate when no losses", () => {
    render(<FriendRankedStats stats={{ elo: 1500, tier: "diamond", wins: 10, losses: 0 }} />);
    expect(screen.getByText("100%")).not.toBeNull();
  });

  it("renders the section heading", () => {
    render(<FriendRankedStats stats={{ elo: 1000, tier: "bronze", wins: 0, losses: 0 }} />);
    expect(screen.getByText("Ranked Stats")).not.toBeNull();
  });
});
