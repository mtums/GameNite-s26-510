import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import FriendMatchHistory from "../../src/components/FriendMatchHistory";
import type { MatchRecord } from "../../src/services/friendService";

vi.mock("../../src/hooks/useTimeSince", () => ({
  default: () => () => "2 hours ago",
}));

const makeMatch = (overrides: Partial<MatchRecord> = {}): MatchRecord => ({
  matchId: "m1",
  playerUsername: "user1",
  opponentUsername: "user2",
  opponentDisplay: "Yāo",
  winnerUsername: "user1",
  gameType: "nim",
  eloChange: 18,
  playedAt: new Date(),
  ...overrides,
});

const renderWithRouter = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe("FriendMatchHistory", () => {
  it("shows empty state when no matches", () => {
    renderWithRouter(<FriendMatchHistory matches={[]} currentUsername="user0" />);
    expect(screen.getByText("No ranked matches played yet.")).not.toBeNull();
    expect(screen.getByText("Match History")).not.toBeNull();
  });

  it("renders a win row with W label", () => {
    const match = makeMatch({ winnerUsername: "user1", playerUsername: "user1" });
    renderWithRouter(<FriendMatchHistory matches={[match]} currentUsername="user0" />);
    expect(screen.getByText("W")).not.toBeNull();
  });

  it("renders a loss row with L label", () => {
    const match = makeMatch({ winnerUsername: "user2", playerUsername: "user1" });
    renderWithRouter(<FriendMatchHistory matches={[match]} currentUsername="user0" />);
    expect(screen.getByText("L")).not.toBeNull();
  });

  it("renders opponent display name as a link", () => {
    const match = makeMatch({ opponentDisplay: "Yāo", opponentUsername: "user2" });
    renderWithRouter(<FriendMatchHistory matches={[match]} currentUsername="user0" />);
    expect(screen.getByRole("link", { name: "Yāo" })).not.toBeNull();
  });

  it("renders positive elo change with + prefix", () => {
    const match = makeMatch({ eloChange: 18 });
    renderWithRouter(<FriendMatchHistory matches={[match]} currentUsername="user0" />);
    expect(screen.getByText("+18 Elo")).not.toBeNull();
  });

  it("renders negative elo change without + prefix", () => {
    const match = makeMatch({ eloChange: -14 });
    renderWithRouter(<FriendMatchHistory matches={[match]} currentUsername="user0" />);
    expect(screen.getByText("-14 Elo")).not.toBeNull();
  });

  it("shows h2h badge when opponent is current user", () => {
    const match = makeMatch({ opponentUsername: "user0" });
    renderWithRouter(<FriendMatchHistory matches={[match]} currentUsername="user0" />);
    expect(screen.getByText("· vs you")).not.toBeNull();
  });

  it("does not show h2h badge when opponent is not current user", () => {
    const match = makeMatch({ opponentUsername: "user2" });
    renderWithRouter(<FriendMatchHistory matches={[match]} currentUsername="user0" />);
    expect(screen.queryByText("· vs you")).toBeNull();
  });

  it("renders known game type name", () => {
    const match = makeMatch({ gameType: "nim" });
    renderWithRouter(<FriendMatchHistory matches={[match]} currentUsername="user0" />);
    expect(screen.getByText("Nim")).not.toBeNull();
  });

  it("falls back to raw game type for unknown games", () => {
    const match = makeMatch({ gameType: "unknowngame" });
    renderWithRouter(<FriendMatchHistory matches={[match]} currentUsername="user0" />);
    expect(screen.getByText("unknowngame")).not.toBeNull();
  });

  it("renders multiple matches", () => {
    const matches = [
      makeMatch({ matchId: "m1", opponentDisplay: "Yāo" }),
      makeMatch({ matchId: "m2", opponentDisplay: "Mika" }),
    ];
    renderWithRouter(<FriendMatchHistory matches={matches} currentUsername="user0" />);
    expect(screen.getByText("Yāo")).not.toBeNull();
    expect(screen.getByText("Mika")).not.toBeNull();
  });

  it("renders time since for each match", () => {
    const match = makeMatch();
    renderWithRouter(<FriendMatchHistory matches={[match]} currentUsername="user0" />);
    expect(screen.getByText("2 hours ago")).not.toBeNull();
  });
});
