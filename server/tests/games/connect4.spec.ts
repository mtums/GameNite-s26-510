import { beforeEach, describe, expect, it } from "vitest";
import { connect4Logic, checkForFour } from "../../src/games/connect4.ts";
import type { Connect4State, Connect4View } from "@gamenite/shared";

describe(`Connect 4's winning conidtion logic, checkForFour`, () => {
  it("Should return null if no winner is found", () => {
    const newBoard = [
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
    ];
    expect(checkForFour(newBoard)).toBeNull();
  });

  it("Should return 1 if player 1 wins horizontally", () => {
    const p1HorizontalBoard: (0 | 1 | null)[][] = [
      [1, 1, 1, 1, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
    ];
    expect(checkForFour(p1HorizontalBoard)).toStrictEqual(1);
  });

  it("Should return 0 if player 0 wins horizontally", () => {
    const p0HorizontalBoard: (0 | 1 | null)[][] = [
      [1, 1, 1, 0, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, 0, 0, 0, 0, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
    ];
    expect(checkForFour(p0HorizontalBoard)).toStrictEqual(0);
  });

  it("Should return 1 if player 1 wins vertically", () => {
    const p1VerticalBoard: (0 | 1 | null)[][] = [
      [1, 1, 1, 0, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, 1, null, null, null],
      [null, null, 0, 1, 1, 0, null],
      [null, null, null, 1, null, null, null],
      [null, null, null, 1, null, null, null],
    ];
    expect(checkForFour(p1VerticalBoard)).toStrictEqual(1);
  });

  it("Should return 0 if player 0 wins vertically", () => {
    const p0VerticalBoard: (0 | 1 | null)[][] = [
      [1, 1, 1, 0, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, 1, null, null, 0],
      [null, null, 0, 0, null, 0, 0],
      [null, null, null, 1, null, null, 0],
      [null, null, null, 1, null, null, 0],
    ];
    expect(checkForFour(p0VerticalBoard)).toStrictEqual(0);
  });

  it("Should return 1 if player 1 wins diagonally, left to right", () => {
    const p1DiagBoard: (0 | 1 | null)[][] = [
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, 1, null, null, null],
      [null, null, 1, null, null, null, null],
      [null, 1, null, null, null, null, null],
      [1, null, null, null, null, null, null],
    ];
    expect(checkForFour(p1DiagBoard)).toStrictEqual(1);
  });

  it("Should return 0 if player 0 wins diagonally, left to right", () => {
    const p0DiagBoard: (0 | 1 | null)[][] = [
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, 1, 0, null, null],
      [null, null, 1, 0, null, null, null],
      [null, 1, 0, null, null, null, null],
      [0, 0, null, null, null, null, null],
    ];
    expect(checkForFour(p0DiagBoard)).toStrictEqual(0);
  });

  it("Should return 1 if player 1 wins diagonally, right to left", () => {
    const p1DiagBoard2: (0 | 1 | null)[][] = [
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [1, null, null, null, null, null, null],
      [null, 1, null, null, null, null, null],
      [null, null, 1, null, null, null, null],
      [null, null, null, 1, null, null, null],
    ];
    expect(checkForFour(p1DiagBoard2)).toStrictEqual(1);
  });

  it("Should return 0 if player 0 wins diagonally, right to left", () => {
    const p0DiagBoard2: (0 | 1 | null)[][] = [
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [0, null, null, null, null, null, null],
      [null, 0, null, null, null, null, null],
      [null, null, 0, null, null, null, null],
      [null, null, null, 0, null, null, null],
    ];
    expect(checkForFour(p0DiagBoard2)).toStrictEqual(0);
  });
});

describe(`Connect 4's start() logic`, () => {
  it("Should always start a game with 2 playes, a 6x7 null board, player 0 going first, and winner being null", () => {
    expect(connect4Logic.start(2)).toStrictEqual({
      board: [
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
      ],
      nextPlayer: 0,
      winner: null,
    });
  });
});

describe(`Connect 4's update() logic`, () => {
  let emptyBoard: (0 | 1 | null)[][];

  beforeEach(() => {
    emptyBoard = [
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
    ];
  });

  it("Should reject the wrong player trying to move", () => {
    const state: Connect4State = { board: emptyBoard, nextPlayer: 0, winner: null };
    expect(connect4Logic.update(state, 3, 1)).toBeNull();
  });

  it("Should reject a poorly-typed move", () => {
    const state: Connect4State = { board: emptyBoard, nextPlayer: 0, winner: null };
    expect(connect4Logic.update(state, null, 0)).toBeNull();
    expect(connect4Logic.update(state, "3", 0)).toBeNull();
    expect(connect4Logic.update(state, [3], 0)).toBeNull();
  });

  it("Should reject a column index out of bounds", () => {
    const state: Connect4State = { board: emptyBoard, nextPlayer: 0, winner: null };
    expect(connect4Logic.update(state, 7, 0)).toBeNull();
    expect(connect4Logic.update(state, -1, 0)).toBeNull();
  });

  it("Should reject a move in a full column", () => {
    const fullColBoard: (0 | 1 | null)[][] = [
      [1, null, null, null, null, null, null],
      [0, null, null, null, null, null, null],
      [1, null, null, null, null, null, null],
      [0, null, null, null, null, null, null],
      [1, null, null, null, null, null, null],
      [0, null, null, null, null, null, null],
    ];
    const state: Connect4State = { board: fullColBoard, nextPlayer: 0, winner: null };
    expect(connect4Logic.update(state, 0, 0)).toBeNull();
  });

  it("Should place the piece in the lowest empty row of the column", () => {
    const state: Connect4State = { board: emptyBoard, nextPlayer: 0, winner: null };
    const result = connect4Logic.update(state, 3, 0);
    expect(result?.board[5][3]).toBe(0);
  });

  it("Should place the piece on top of existing pieces", () => {
    const partialBoard: (0 | 1 | null)[][] = [
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [1, null, null, null, null, null, null],
    ];
    const state: Connect4State = { board: partialBoard, nextPlayer: 0, winner: null };
    const result = connect4Logic.update(state, 0, 0);
    expect(result?.board[4][0]).toBe(0);
  });

  it("Should switch nextPlayer after a valid move", () => {
    const state: Connect4State = { board: emptyBoard, nextPlayer: 0, winner: null };
    const result = connect4Logic.update(state, 3, 0);
    expect(result?.nextPlayer).toBe(1);
    const result2 = connect4Logic.update(result!, 4, 1);
    expect(result2?.nextPlayer).toBe(0);
  });

  it("Should detect a winner after a winning move", () => {
    const nearWinBoard: (0 | 1 | null)[][] = [
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null],
      [0, 0, 0, null, null, null, null],
    ];
    const state: Connect4State = { board: nearWinBoard, nextPlayer: 0, winner: null };
    const result = connect4Logic.update(state, 3, 0);
    expect(result?.winner).toBe(0);
  });

  it("Should detect a tie when the board is full", () => {
    const nearTieBoard: (0 | 1 | null)[][] = [
      [1, 0, 1, 0, 1, null, 1],
      [0, 1, 0, 1, 0, 1, 0],
      [0, 1, 0, 1, 0, 1, 0],
      [1, 0, 1, 0, 1, 0, 1],
      [1, 0, 1, 0, 1, 0, 1],
      [0, 1, 0, 1, 0, 1, 0],
    ];
    const state: Connect4State = { board: nearTieBoard, nextPlayer: 0, winner: null };
    const result = connect4Logic.update(state, 5, 0);
    expect(result?.winner).toBe("tie");
  });
});

describe(`Connect 4's isDone() logic`, () => {
  it("Should return true if the game has a winner", () => {
    const state: Connect4State = {
      board: [
        [1, 1, 1, 1, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
      ],
      nextPlayer: 0,
      winner: 1,
    };
    expect(connect4Logic.isDone(state)).toBe(true);
  });

  it("Should return true if the game ends in a tie (board is full with no 4 in a row", () => {
    const state2: Connect4State = {
      board: [
        [1, 0, 1, 0, 1, 0, 1],
        [0, 1, 0, 1, 0, 1, 0],
        [0, 1, 0, 1, 0, 1, 0],
        [1, 0, 1, 0, 1, 0, 1],
        [1, 0, 1, 0, 1, 0, 1],
        [0, 1, 0, 1, 0, 1, 0],
      ],
      nextPlayer: 1,
      winner: "tie",
    };
    expect(connect4Logic.isDone(state2)).toBe(true);
  });

  it("Should return false if the game is not over: board not full and no winners", () => {
    const state3: Connect4State = {
      board: [
        [null, null, null, null, null, null, null],
        [0, 1, 0, 1, 0, 1, 0],
        [0, 1, 0, 1, 0, 1, 0],
        [1, 0, 1, 0, 1, 0, 1],
        [1, 0, 1, 0, 1, 0, 1],
        [0, 1, 0, 1, 0, 1, 0],
      ],
      nextPlayer: 0,
      winner: null,
    };
    expect(connect4Logic.isDone(state3)).toBe(false);
  });
});

describe(`Connect 4's viewAs() logic`, () => {
  it("Should view games the same way regardless of player", () => {
    const state: Connect4State = {
      board: [
        [null, null, null, null, null, null, null],
        [0, 1, 0, 1, 0, 1, 0],
        [0, 1, 0, 1, 0, 1, 0],
        [1, 0, 1, 0, 1, 0, 1],
        [1, 0, 1, 0, 1, 0, 1],
        [0, 1, 0, 1, 0, 1, 0],
      ],
      nextPlayer: 0,
      winner: null,
    };
    expect(connect4Logic.viewAs(state, 0)).toStrictEqual(state);
    expect(connect4Logic.viewAs(state, 1)).toStrictEqual(state);
    expect(connect4Logic.viewAs(state, -1)).toStrictEqual(state); //spectator
  });
});

describe(`Conenct 4's tagView() logic`, () => {
  it("Should appropriately tag the view", () => {
    const view: Connect4View = {
      board: [
        [null, null, null, null, null, null, null],
        [0, 1, 0, 1, 0, 1, 0],
        [0, 1, 0, 1, 0, 1, 0],
        [1, 0, 1, 0, 1, 0, 1],
        [1, 0, 1, 0, 1, 0, 1],
        [0, 1, 0, 1, 0, 1, 0],
      ],
      nextPlayer: 0,
      winner: null,
    };
    expect(connect4Logic.tagView(view)).toStrictEqual({
      type: "connect4",
      view: view,
    });
  });
});

describe(`Connect 4's describeMove() logic`, () => {
  let state: Connect4State;

  beforeEach(() => {
    state = {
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
  });

  it("Should return a string with a message describing where the pice was dropped", () => {
    const newState: Connect4State = {
      board: [
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, 0],
        [1, 1, 1, null, 0, 0, 0],
      ],
      nextPlayer: 0,
      winner: null,
    };
    expect(connect4Logic.describeMove(state, newState, 6, 0)).toBe(" dropped in column 7");
  });

  it("Should return a string with a win message for player 0", () => {
    const winState: Connect4State = {
      board: [
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [1, 1, 1, 0, 0, 0, 0],
      ],
      nextPlayer: 1,
      winner: 0,
    };
    expect(connect4Logic.describeMove(state, winState, 3, 0)).toBe(" dropped in column 4 and won!");
  });

  it("Should return a string with a win message for player 1", () => {
    const winState2: Connect4State = {
      board: [
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null],
        [1, 1, 1, 1, 0, 0, 0],
      ],
      nextPlayer: 0,
      winner: 1,
    };
    expect(connect4Logic.describeMove(state, winState2, 3, 1)).toBe(
      " dropped in column 4 and won!",
    );
  });

  it("Should return a string with a tie message", () => {
    const tieState: Connect4State = {
      board: [
        [1, 0, 1, 0, 1, 0, 1],
        [0, 1, 0, 1, 0, 1, 0],
        [0, 1, 0, 1, 0, 1, 0],
        [1, 0, 1, 0, 1, 0, 1],
        [1, 0, 1, 0, 1, 0, 1],
        [0, 1, 0, 1, 0, 1, 0],
      ],
      nextPlayer: 0,
      winner: "tie",
    };
    expect(connect4Logic.describeMove(state, tieState, 3, 0)).toBe(" - Game over: Tie game!");
  });
});
