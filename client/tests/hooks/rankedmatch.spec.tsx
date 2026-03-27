import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import RankedMatchPage from "../../src/pages/RankedMatchPage.tsx";

const { mockedUseRankedMatch } = vi.hoisted(() => ({
  mockedUseRankedMatch: vi.fn(),
}));

vi.mock("../../src/hooks/useRankedMatch.ts", () => ({
  default: mockedUseRankedMatch,
}));

vi.mock("../../src/hooks/useTimeSince.ts", () => ({
  default: () => () => "2 minutes ago",
}));

vi.mock("../../src/components/UserLink.tsx", () => ({
  default: ({ user }: { user: { display: string } }) => <span>{user.display}</span>,
}));

vi.mock("react-router-dom", async () => {
  const mod = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...mod,
    useParams: () => ({ matchId: undefined }),
  };
});

vi.mock("../../src/hooks/useAuth.ts", () => ({
  default: () => ({ username: "user0" }),
}));

const mockedSetErr = vi.fn();
const mockedCreateMatch = vi.fn();
const mockedJoinMatch = vi.fn();
const mockedLoadEligibleMatches = vi.fn();

describe("RankedMatchPage", () => {
  beforeEach(() => {
    mockedUseRankedMatch.mockReset();
    mockedSetErr.mockReset();
    mockedCreateMatch.mockReset();
    mockedJoinMatch.mockReset();
    mockedLoadEligibleMatches.mockReset();

    mockedUseRankedMatch.mockReturnValue({
      match: null,
      err: "",
      setErr: mockedSetErr,
      createMatch: mockedCreateMatch,
      joinMatch: mockedJoinMatch,
      loadEligibleMatches: mockedLoadEligibleMatches,
      eligibleMatches: [],
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([]),
      }),
    );
  });

  it("renders the ranked matchmaking page", () => {
    render(<RankedMatchPage />);

    expect(screen.getByText("Ranked Matchmaking")).not.toBeNull();
    expect(screen.getByText("Status: Not joined yet")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Create New Match" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Load Joinable Matches" })).not.toBeNull();
    expect(screen.getByLabelText("Game selection")).not.toBeNull();
    expect(screen.getByText("Joinable Matches:")).not.toBeNull();
  });

  it("shows error when creating match without selecting game", () => {
    render(<RankedMatchPage />);

    fireEvent.click(screen.getByRole("button", { name: "Create New Match" }));

    expect(mockedSetErr).toHaveBeenCalledExactlyOnceWith("Please select a game mode.");
  });

  it("shows error when loading joinable matches without selecting game", () => {
    render(<RankedMatchPage />);

    fireEvent.click(screen.getByRole("button", { name: "Load Joinable Matches" }));

    expect(mockedSetErr).toHaveBeenCalledExactlyOnceWith("Please select a game mode.");
    expect(mockedLoadEligibleMatches).not.toHaveBeenCalled();
  });

  it("calls createMatch when valid game is selected", () => {
    render(<RankedMatchPage />);

    fireEvent.change(screen.getByLabelText("Game selection"), {
      target: { value: "nim" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create New Match" }));

    expect(mockedCreateMatch).toHaveBeenCalledExactlyOnceWith("nim");
  });

  it("calls loadEligibleMatches when valid game is selected", () => {
    render(<RankedMatchPage />);

    fireEvent.change(screen.getByLabelText("Game selection"), {
      target: { value: "nim" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Load Joinable Matches" }));

    expect(mockedLoadEligibleMatches).toHaveBeenCalledExactlyOnceWith("nim");
  });

  it("clears error when selecting game", () => {
    mockedUseRankedMatch.mockReturnValue({
      match: null,
      err: "some error",
      setErr: mockedSetErr,
      createMatch: mockedCreateMatch,
      joinMatch: mockedJoinMatch,
      loadEligibleMatches: mockedLoadEligibleMatches,
      eligibleMatches: [],
    });

    render(<RankedMatchPage />);

    fireEvent.change(screen.getByLabelText("Game selection"), {
      target: { value: "nim" },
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
      loadEligibleMatches: mockedLoadEligibleMatches,
      eligibleMatches: [],
    });

    render(<RankedMatchPage />);

    expect(screen.getByText("Status: Waiting for opponent...")).not.toBeNull();
  });

  it("shows in-progress status when match is in progress", () => {
    mockedUseRankedMatch.mockReturnValue({
      match: {
        matchId: "match-123",
        status: "in_progress",
        players: [],
        gameKey: "nim",
        winnerId: null,
        eloChanges: {},
        updatedRatings: {},
      },
      err: "",
      setErr: mockedSetErr,
      createMatch: mockedCreateMatch,
      joinMatch: mockedJoinMatch,
      loadEligibleMatches: mockedLoadEligibleMatches,
      eligibleMatches: [],
    });

    render(<RankedMatchPage />);

    expect(screen.getByText("Status: Match in progress")).not.toBeNull();
  });

  it("renders joinable matches and joins when clicked", () => {
    mockedUseRankedMatch.mockReturnValue({
      match: null,
      err: "",
      setErr: mockedSetErr,
      createMatch: mockedCreateMatch,
      joinMatch: mockedJoinMatch,
      loadEligibleMatches: mockedLoadEligibleMatches,
      eligibleMatches: [
        {
          matchId: "match-1",
          status: "waiting",
          gameKey: "nim",
          players: [
            {
              userId: "u1",
              username: "alice",
              display: "Alice",
              createdAt: "2025-01-01T00:00:00.000Z",
            },
          ],
          winnerId: null,
          eloChanges: {},
        },
      ],
    });

    render(<RankedMatchPage />);

    expect(screen.getByText("match id: match-1")).not.toBeNull();
    expect(screen.getByText("Alice")).not.toBeNull();
    expect(screen.getByText(/waiting, 2 players/i)).not.toBeNull();

    fireEvent.click(screen.getByText(/waiting, 2 players/i));

    expect(mockedJoinMatch).toHaveBeenCalledExactlyOnceWith("match-1");
  });

  it("renders completed match results with player names", () => {
    mockedUseRankedMatch.mockReturnValue({
      match: {
        matchId: "match-123",
        status: "completed",
        gameKey: "nim",
        players: [
          {
            userId: "u1",
            username: "alice",
            display: "Alice",
            createdAt: "2025-01-01",
          },
          {
            userId: "u2",
            username: "bob",
            display: "Bob",
            createdAt: "2025-01-01",
          },
        ],
        winnerId: "u1",
        eloChanges: {
          u1: 20,
          u2: -20,
        },
        updatedRatings: {
          u1: 1020,
          u2: 980,
        },
      },
      err: "",
      setErr: mockedSetErr,
      createMatch: mockedCreateMatch,
      joinMatch: mockedJoinMatch,
      loadEligibleMatches: mockedLoadEligibleMatches,
      eligibleMatches: [],
    });

    render(<RankedMatchPage />);

    expect(screen.getByText("Status: Match complete")).not.toBeNull();
    expect(screen.getByText("Winner: Alice 🎉")).not.toBeNull();
    expect(screen.getByText("Elo Changes:")).not.toBeNull();
    expect(screen.getByText("Alice: +20")).not.toBeNull();
    expect(screen.getByText("Bob: -20")).not.toBeNull();
    expect(screen.getByText("Updated Ratings:")).not.toBeNull();
    expect(screen.getByText("Alice: 1020")).not.toBeNull();
    expect(screen.getByText("Bob: 980")).not.toBeNull();
  });

  it("shows Unknown when winnerId is null", () => {
    mockedUseRankedMatch.mockReturnValue({
      match: {
        matchId: "m1",
        status: "completed",
        gameKey: "nim",
        players: [],
        winnerId: null,
        eloChanges: {},
        updatedRatings: {},
      },
      err: "",
      setErr: mockedSetErr,
      createMatch: mockedCreateMatch,
      joinMatch: mockedJoinMatch,
      loadEligibleMatches: mockedLoadEligibleMatches,
      eligibleMatches: [],
    });

    render(<RankedMatchPage />);

    expect(screen.getByText(/Unknown/)).not.toBeNull();
  });

  it("falls back to raw player id when player is not found", () => {
    mockedUseRankedMatch.mockReturnValue({
      match: {
        matchId: "match-999",
        status: "completed",
        gameKey: "nim",
        players: [],
        winnerId: "missing-user",
        eloChanges: {
          "missing-user": 15,
        },
        updatedRatings: {
          "missing-user": 1015,
        },
      },
      err: "",
      setErr: mockedSetErr,
      createMatch: mockedCreateMatch,
      joinMatch: mockedJoinMatch,
      loadEligibleMatches: mockedLoadEligibleMatches,
      eligibleMatches: [],
    });

    render(<RankedMatchPage />);

    expect(screen.getByText("Winner: missing-user 🎉")).not.toBeNull();
    expect(screen.getByText("missing-user: +15")).not.toBeNull();
    expect(screen.getByText("missing-user: 1015")).not.toBeNull();
  });

  it("verifies that a challenge request appears once a player is challenged", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve([
          {
            matchId: "challenge-123",
            gameKey: "nim",
            players: [{ display: "Bob", userId: "u1" }],
          },
        ]),
    } as Response);

    render(<RankedMatchPage />);
    expect(await screen.findByText(/Bob challenged you to/i)).not.toBeNull();
    expect(screen.getByRole("button", { name: "Accept" })).not.toBeNull();
  });

  it("calls joinMatch when Accept button is click on a challenge", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve([
          {
            matchId: "challenge-123",
            gameKey: "nim",
            players: [{ display: "Bob", userId: "u1" }],
          },
        ]),
    } as Response);

    render(<RankedMatchPage />);

    await screen.findByText(/Bob challenged you to/i);
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(mockedJoinMatch).toHaveBeenCalledExactlyOnceWith("challenge-123");
  });

  it("should show a raw game key for an unrecognized game", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve([
          {
            matchId: "challenge-456",
            gameKey: "chess",
            players: [{ display: "Bob", userId: "u1" }],
          },
        ]),
    } as Response);

    render(<RankedMatchPage />);
    expect(await screen.findByText(/chess/i)).not.toBeNull();
  });
});
