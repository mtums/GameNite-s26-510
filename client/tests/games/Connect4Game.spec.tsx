import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Connect4Game from "../../src/games/Connect4Game.tsx";
import type { Connect4View, SafeUserInfo } from "@gamenite/shared";

const EMPTY_BOARD: (0 | 1 | null)[][] = Array.from(
  { length: 6 },
  () => new Array(7).fill(null) as (0 | 1 | null)[],
);

const PLAYERS: SafeUserInfo[] = [
  { username: "user0", display: "Player One", createdAt: new Date() },
  { username: "user1", display: "Player Two", createdAt: new Date() },
];

const baseView: Connect4View = {
  board: EMPTY_BOARD,
  nextPlayer: 0,
  winner: null,
};

const liveView: Connect4View = {
  board: [
    [null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null],
    [1, 1, 1, null, 0, 0, 0],
  ],
  nextPlayer: 0,
  winner: null,
};

describe("Connect4Game component", () => {
  let makeMove: (move: number) => void;

  beforeEach(() => {
    makeMove = vi.fn() as (move: number) => void;
  });

  it("shows your turn message when it's your turn", () => {
    render(
      <Connect4Game view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />,
    );
    expect(screen.getByText(/It's your turn!/i)).not.toBeNull();
  });

  it("shows opponent's turn message when it's not your turn", () => {
    render(
      <Connect4Game view={baseView} players={PLAYERS} userPlayerIndex={1} makeMove={makeMove} />,
    );
    expect(screen.getByText(/Player One's turn/i)).not.toBeNull();
  });

  it("calls makeMove with correct column index when clicking a cell", () => {
    render(
      <Connect4Game view={baseView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />,
    );
    const cells = screen.getAllByRole("generic").filter((el) => el.style?.borderRadius === "50%");
    fireEvent.click(cells[0]);
    expect(makeMove).toHaveBeenCalledWith(0);
  });

  it("does not call makeMove when it's not your turn", () => {
    render(
      <Connect4Game view={baseView} players={PLAYERS} userPlayerIndex={1} makeMove={makeMove} />,
    );
    const cells = screen.getAllByRole("generic").filter((el) => el.style?.borderRadius === "50%");
    fireEvent.click(cells[0]);
    expect(makeMove).not.toHaveBeenCalled();
  });

  it("shows win message for current player", () => {
    const winView: Connect4View = { ...liveView, winner: 0 };
    render(
      <Connect4Game view={winView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />,
    );
    expect(screen.getByText(/You win!/i)).not.toBeNull();
  });

  it("shows opponent win message", () => {
    const winView: Connect4View = { ...liveView, winner: 1 };
    render(
      <Connect4Game view={winView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />,
    );
    expect(screen.getByText(/Player Two wins!/i)).not.toBeNull();
  });

  it("shows tie message", () => {
    const tieView: Connect4View = { ...baseView, winner: "tie" };
    render(
      <Connect4Game view={tieView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />,
    );
    expect(screen.getByText(/It's a tie!/i)).not.toBeNull();
  });

  it("shows no elo changes message for a tie game in ranked mode", () => {
    localStorage.setItem("activeRankedMatchId", "test-match-id");
    const tieView: Connect4View = { ...baseView, winner: "tie" };
    render(
      <Connect4Game view={tieView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />,
    );
    expect(screen.getByText(/No Elo changes./i)).not.toBeNull();
    localStorage.removeItem("activeRankedMatchId");
  });

  it("does not call makeMove when game is over", () => {
    const winView: Connect4View = { ...baseView, winner: 0 };
    render(
      <Connect4Game view={winView} players={PLAYERS} userPlayerIndex={0} makeMove={makeMove} />,
    );
    const cells = screen.getAllByRole("generic").filter((el) => el.style?.borderRadius === "50%");
    fireEvent.click(cells[0]);
    expect(makeMove).not.toHaveBeenCalled();
  });
});
