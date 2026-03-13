import { z } from "zod";

/**
 * The internal state of a Connect 4 game needs to keep track of:
 * who is playing next,
 * the board itself (whether a given cell belongs to player 0, 1, or neither),
 * and if the game is over
 */
export interface Connect4State {
  board: (0 | 1 | null)[][];
  nextPlayer: 0 | 1;
  winner: 0 | 1 | "tie" | null;
}

/**
 * Connect 4 is a perfect information, finite, two-player, zero-sum game;
 * everyone who is playing or watching the game knows everything there is
 * to know about the game. Therefore, the Connect4View is the same as the
 * Connect4State.
 *
 * https://en.wikipedia.org/wiki/Connect_Four
 */
export type Connect4View = Connect4State;

/**
 * A move in Connect 4 is an integer between 0 and 6, representing the column
 * in which you would like to place your tile. Because the pieces fall to the
 * lowest open slot in any given column, the row is not part of the move (though
 * it still matters if a row has a piece in it or not). The move is only valid if
 * it is your turn.
 */
export type Connect4Move = z.infer<typeof zConnect4Move>;
export const zConnect4Move = z.number().int().gte(0); //Validate input is positive, upper bounds handled in connect4.ts
