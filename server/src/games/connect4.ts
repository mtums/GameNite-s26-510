import { GameService } from "./gameServiceManager.ts";
import { zConnect4Move, type Connect4State, type Connect4View } from "@gamenite/shared";
import { type GameLogic } from "./gameLogic.ts";

/**
 * Checks the board for a winner, or returns null to continue the game if there is no winner found.
 * A winner is found when there are four of the same player's pieces in a row either horizontally,
 * vertically or diagonally
 * @param board - The board object to be checked
 * @returns 0 if player 0 has a winning combination, 1 if player 1 has a winning combination,
 * or null if there is no winner found
 */
export function checkForFour(board: (0 | 1 | null)[][]): 0 | 1 | null {
  const rows = board.length;
  const cols = board[0].length;

  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const cell = board[i][j];
      if (cell === null) {
        continue;
      }

      //check horizontal
      if (
        j + 3 < cols &&
        cell === board[i][j + 1] &&
        cell === board[i][j + 2] &&
        cell === board[i][j + 3]
      ) {
        return cell;
      }

      //check vertical
      if (
        i + 3 < rows &&
        cell === board[i + 1][j] &&
        cell === board[i + 2][j] &&
        cell === board[i + 3][j]
      ) {
        return cell;
      }
      //check diagonal, downward left to right or upward right to left
      if (i + 3 < rows && j + 3 < cols) {
        if (
          cell === board[i + 1][j + 1] &&
          cell === board[i + 2][j + 2] &&
          cell === board[i + 3][j + 3]
        ) {
          return cell;
        }
      }
      //check diagonal, downward right to left or upward left to right
      if (i + 3 < rows && j - 3 >= 0) {
        if (
          cell === board[i + 1][j - 1] &&
          cell === board[i + 2][j - 2] &&
          cell === board[i + 3][j - 3]
        ) {
          return cell;
        }
      }
    }
  }
  return null;
}

export const connect4Logic: GameLogic<Connect4State, Connect4View> = {
  minPlayers: 2,
  maxPlayers: 2,
  start: () => ({
    // Initialize board, an array of len 6, then use a callback function fill 7 columns with null
    board: Array.from({ length: 6 }, () => new Array(7).fill(null) as (0 | 1 | null)[]),
    nextPlayer: 0 as 0 | 1,
    winner: null,
  }),
  update: ({ board, nextPlayer, winner }, payload, playerIndex) => {
    const move = zConnect4Move.safeParse(payload);
    if (playerIndex !== nextPlayer) return null;
    if (move.error) return null;
    if (move.data >= board[0].length) return null;
    if (board[0][move.data] !== null) return null; //column is full
    let targetRow = -1;
    for (let i = board.length - 1; i >= 0; i--) {
      //find the lowest free cell for the move's column
      if (board[i][move.data] === null) {
        targetRow = i;
        break;
      }
    }
    const newBoard = board.map((row) => [...row]); //create copy of board to set new state
    newBoard[targetRow][move.data] = nextPlayer; //place piece
    return {
      board: newBoard,
      winner:
        checkForFour(newBoard) ??
        (newBoard.every((row) => row.every((cell) => cell !== null)) ? "tie" : null),
      nextPlayer: nextPlayer === 0 ? 1 : 0,
    };
  },
  isDone: (state) =>
    //there is a winner
    checkForFour(state.board) !== null ||
    //the board is full, tie
    state.board.every((row) => row.every((cell) => cell !== null)),
  viewAs: (state) => state,
  tagView: (view) => ({ type: "connect4", view }),
  describeMove: (_prevState, newState, payload) => {
    const move = zConnect4Move.parse(payload);
    if (newState.winner === "tie") {
      return `Game over: Tie game!`;
    }
    if (newState.winner === 0) {
      //will need to add player's name in the future
      return ` Wins!`;
    } else if (newState.winner === 1) {
      //will need to add player's name in the future
      return ` Wins!`;
    }
    //will need to add player's name in the future
    return ` dropped at position ${move}`;
  },
};

export const connect4GameService = new GameService<Connect4State, Connect4View>(connect4Logic);
