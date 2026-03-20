import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import RankedMatchPage from "../../src/pages/RankedMatchPage.tsx";

const { mockedUseRankedMatch } = vi.hoisted(() => ({
  mockedUseRankedMatch: vi.fn(),
}));

vi.mock("../../src/hooks/useRankedMatch.ts", () => ({
  default: mockedUseRankedMatch,
}));

vi.mock("react-router-dom", async () => {
  const mod = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...mod,
    useParams: () => ({ matchId: undefined }),
  };
});

const mockedSetErr = vi.fn();
const mockedCreateMatch = vi.fn();
const mockedJoinMatch = vi.fn();

describe("RankedMatchPage", () => {
  beforeEach(() => {
    mockedUseRankedMatch.mockReset();
    mockedSetErr.mockReset();
    mockedCreateMatch.mockReset();
    mockedJoinMatch.mockReset();

    mockedUseRankedMatch.mockReturnValue({
      match: null,
      err: "",
      setErr: mockedSetErr,
      createMatch: mockedCreateMatch,
      joinMatch: mockedJoinMatch,
    });
  });

  it("renders the ranked matchmaking page", () => {
    render(<RankedMatchPage />);

    expect(screen.getByText("Ranked Matchmaking")).not.toBeNull();
    expect(screen.getByText("Status: Not joined yet")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Create New Match" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Join Existing Match" })).not.toBeNull();
    expect(screen.getByLabelText("Game selection")).not.toBeNull();
    expect(screen.getByPlaceholderText("Enter match ID")).not.toBeNull();
  });

  it("shows error when creating match without selecting game", () => {
    render(<RankedMatchPage />);

    fireEvent.click(screen.getByRole("button", { name: "Create New Match" }));

    expect(mockedSetErr).toHaveBeenCalledExactlyOnceWith("Please select a game mode.");
  });

  it("calls createMatch when valid game is selected", () => {
    render(<RankedMatchPage />);

    fireEvent.change(screen.getByLabelText("Game selection"), {
      target: { value: "nim" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create New Match" }));

    expect(mockedCreateMatch).toHaveBeenCalledExactlyOnceWith("nim");
  });

  it("shows error when joining without match id", () => {
    render(<RankedMatchPage />);

    fireEvent.click(screen.getByRole("button", { name: "Join Existing Match" }));

    expect(mockedSetErr).toHaveBeenCalledExactlyOnceWith("Please enter a match ID.");
  });

  it("calls joinMatch when match id is entered", () => {
    render(<RankedMatchPage />);

    fireEvent.change(screen.getByPlaceholderText("Enter match ID"), {
      target: { value: "abc123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Join Existing Match" }));

    expect(mockedJoinMatch).toHaveBeenCalledExactlyOnceWith("abc123");
  });

  it("clears error when selecting game", () => {
    mockedUseRankedMatch.mockReturnValue({
      match: null,
      err: "some error",
      setErr: mockedSetErr,
      createMatch: mockedCreateMatch,
      joinMatch: mockedJoinMatch,
    });

    render(<RankedMatchPage />);

    fireEvent.change(screen.getByLabelText("Game selection"), {
      target: { value: "nim" },
    });

    expect(mockedSetErr).toHaveBeenCalledExactlyOnceWith("");
  });

  it("clears error when typing match id", () => {
    mockedUseRankedMatch.mockReturnValue({
      match: null,
      err: "some error",
      setErr: mockedSetErr,
      createMatch: mockedCreateMatch,
      joinMatch: mockedJoinMatch,
    });

    render(<RankedMatchPage />);

    fireEvent.change(screen.getByPlaceholderText("Enter match ID"), {
      target: { value: "123" },
    });

    expect(mockedSetErr).toHaveBeenCalledExactlyOnceWith("");
  });

  it("shows waiting status when match is waiting", () => {
    mockedUseRankedMatch.mockReturnValue({
      match: {
        matchId: "match-123",
        status: "waiting",
        players: [],
        gameKey: "nim",
        winnerId: null,
        eloChanges: {},
      },
      err: "",
      setErr: mockedSetErr,
      createMatch: mockedCreateMatch,
      joinMatch: mockedJoinMatch,
    });

    render(<RankedMatchPage />);

    expect(screen.getByText("Status: Waiting for opponent...")).not.toBeNull();
  });
});
