import { GameService } from "./gameServiceManager.ts";
import {
  type Connect4State,
  type Connect4View,
  type TaggedGameView,
  //Connect4Move,
} from "@gamenite/shared";
import { type GameLogic } from "./gameLogic.ts";

export const connect4Logic: GameLogic<Connect4State, Connect4View> = {
  minPlayers: 2,
  maxPlayers: 2,
  start: function (numPlayers: number): Connect4State {
    throw new Error("Function not implemented.");
  },
  update: function (
    state: Connect4State,
    movePayload: unknown,
    playerIndex: number,
  ): Connect4State | null {
    throw new Error("Function not implemented.");
  },
  isDone: function (state: Connect4State): boolean {
    throw new Error("Function not implemented.");
  },
  viewAs: function (state: Connect4State, playerIndex: number): Connect4State {
    throw new Error("Function not implemented.");
  },
  tagView: function (view: Connect4State): TaggedGameView {
    throw new Error("Function not implemented.");
  },
  describeMove: function (
    prevState: Connect4State,
    newState: Connect4State,
    movePayload: unknown,
    playerIndex: number,
  ): string {
    throw new Error("Function not implemented.");
  },
};

export const connect4GameService = new GameService<Connect4State, Connect4View>(connect4Logic);
