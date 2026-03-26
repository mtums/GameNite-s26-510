import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LeaderBoard from "../../src/pages/LeaderBoard.tsx";

const { mockedUseLeaderBoard, mockedUseLoginContext } = vi.hoisted(() => ({
  mockedUseLeaderBoard: vi.fn(),
  mockedUseLoginContext: vi.fn(),
}));

vi.mock("../../src/hooks/useLeaderBoard.ts", () => ({
  default: mockedUseLeaderBoard,
}));

vi.mock("../../src/hooks/useLoginContext.ts", () => ({
  default: mockedUseLoginContext,
}));

describe("LeaderBoard", () => {
  const setErrorMessage = vi.fn();
  const loadLeaderboard = vi.fn();
  const loadUserEntry = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    mockedUseLoginContext.mockReturnValue({
      user: {
        username: "user0",
      },
    });

    mockedUseLeaderBoard.mockReturnValue({
      userEntry: null,
      loadUserEntry,
      leaderboardEntries: [],
      errorMessage: "",
      setErrorMessage,
      loadLeaderboard,
    });
  });

  it("renders page title and controls", () => {
    render(<LeaderBoard />);

    expect(screen.getByRole("heading", { name: "Leader Board" })).not.toBeNull();
    expect(screen.getByLabelText("Game selection")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Select" })).not.toBeNull();
    expect(screen.getByRole("heading", { name: "Your Ranking:" })).not.toBeNull();
    expect(screen.getByRole("heading", { name: "Global League:" })).not.toBeNull();
  });

  it("shows error when Select is clicked without choosing a game", () => {
    render(<LeaderBoard />);

    fireEvent.click(screen.getByRole("button", { name: "Select" }));

    expect(setErrorMessage).toHaveBeenCalledWith("Please select a game mode.");
    expect(loadLeaderboard).not.toHaveBeenCalled();
    expect(loadUserEntry).not.toHaveBeenCalled();
  });

  it("clears existing error when user changes selected game", () => {
    mockedUseLeaderBoard.mockReturnValue({
      userEntry: null,
      loadUserEntry,
      leaderboardEntries: [],
      errorMessage: "Old error",
      setErrorMessage,
      loadLeaderboard,
    });

    render(<LeaderBoard />);

    fireEvent.change(screen.getByLabelText("Game selection"), {
      target: { value: "nim" },
    });

    expect(setErrorMessage).toHaveBeenCalledWith("");
  });

  it("calls leaderboard and user entry loaders when a game is selected", () => {
    render(<LeaderBoard />);

    fireEvent.change(screen.getByLabelText("Game selection"), {
      target: { value: "connect4" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Select" }));

    expect(loadLeaderboard).toHaveBeenCalledWith("connect4");
    expect(loadUserEntry).toHaveBeenCalledWith("connect4");
  });

  it("renders current user's ranking info", () => {
    mockedUseLeaderBoard.mockReturnValue({
      userEntry: {
        rankingId: "r1",
        userId: "u1",
        user: {
          userId: "u1",
          username: "user0",
          display: "User Zero",
        },
        gameKey: "nim",
        eloRating: 1260,
        wins: 10,
        losses: 4,
        division: "Gold",
        seasonId: "s1",
        matchHistory: [],
      },
      loadUserEntry,
      leaderboardEntries: [
        {
          rankingId: "r2",
          userId: "u2",
          user: {
            userId: "u2",
            username: "userA",
            display: "Player A",
          },
          gameKey: "nim",
          eloRating: 1400,
          wins: 12,
          losses: 3,
          division: "Platinum",
          seasonId: "s1",
          matchHistory: [],
        },
        {
          rankingId: "r1",
          userId: "u1",
          user: {
            userId: "u1",
            username: "user0",
            display: "User Zero",
          },
          gameKey: "nim",
          eloRating: 1260,
          wins: 10,
          losses: 4,
          division: "Gold",
          seasonId: "s1",
          matchHistory: [],
        },
      ],
      errorMessage: "",
      setErrorMessage,
      loadLeaderboard,
    });

    render(<LeaderBoard />);

    expect(screen.getByText("Rank: 2")).not.toBeNull();
    expect(screen.getByText("Division: Gold")).not.toBeNull();
    expect(screen.getByText("Elo: 1260")).not.toBeNull();
    expect(screen.getByText("Wins: 10")).not.toBeNull();
    expect(screen.getByText("Losses: 4")).not.toBeNull();
  });

  it("renders leaderboard table rows", () => {
    mockedUseLeaderBoard.mockReturnValue({
      userEntry: null,
      loadUserEntry,
      leaderboardEntries: [
        {
          rankingId: "r1",
          userId: "u1",
          user: {
            userId: "u1",
            username: "userA",
            display: "Player A",
          },
          gameKey: "guess",
          eloRating: 1500,
          wins: 20,
          losses: 5,
          division: "Platinum",
          seasonId: "s1",
          matchHistory: [],
        },
        {
          rankingId: "r2",
          userId: "u2",
          user: {
            userId: "u2",
            username: "userB",
            display: "Player B",
          },
          gameKey: "guess",
          eloRating: 1320,
          wins: 14,
          losses: 7,
          division: "Gold",
          seasonId: "s1",
          matchHistory: [],
        },
      ],
      errorMessage: "",
      setErrorMessage,
      loadLeaderboard,
    });

    render(<LeaderBoard />);

    expect(screen.getByText("Player A")).not.toBeNull();
    expect(screen.getByText("Player B")).not.toBeNull();
    expect(screen.getByText("Platinum")).not.toBeNull();
    expect(screen.getByText("Gold")).not.toBeNull();
    expect(screen.getByText("1500")).not.toBeNull();
    expect(screen.getByText("1320")).not.toBeNull();
  });

  it("shows error message from hook", () => {
    mockedUseLeaderBoard.mockReturnValue({
      userEntry: null,
      loadUserEntry,
      leaderboardEntries: [],
      errorMessage: "Failed to load leaderboard.",
      setErrorMessage,
      loadLeaderboard,
    });

    render(<LeaderBoard />);

    expect(screen.getByText("Failed to load leaderboard.")).not.toBeNull();
  });

  it("shows blank rank when current user is not in leaderboardEntries", () => {
    mockedUseLeaderBoard.mockReturnValue({
      userEntry: {
        rankingId: "r9",
        userId: "u9",
        user: {
          userId: "u9",
          username: "user0",
          display: "User Zero",
        },
        gameKey: "nim",
        eloRating: 1100,
        wins: 5,
        losses: 5,
        division: "Silver",
        seasonId: "s1",
        matchHistory: [],
      },
      loadUserEntry,
      leaderboardEntries: [
        {
          rankingId: "r1",
          userId: "u1",
          user: {
            userId: "u1",
            username: "otherUser",
            display: "Other Player",
          },
          gameKey: "nim",
          eloRating: 1200,
          wins: 8,
          losses: 3,
          division: "Gold",
          seasonId: "s1",
          matchHistory: [],
        },
      ],
      errorMessage: "",
      setErrorMessage,
      loadLeaderboard,
    });

    render(<LeaderBoard />);

    expect(screen.getByText("Rank:")).not.toBeNull();
  });
});
