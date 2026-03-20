import type { Connect4Move, Connect4View } from "@gamenite/shared";
import type { GameProps } from "../util/types.ts";
import type { JSX } from "react";
//import { useState } from "react";

export default function Connect4Game({
  view,
  players,
  userPlayerIndex,
  makeMove,
}: GameProps<Connect4View, Connect4Move>): JSX.Element {
  const disabled = userPlayerIndex !== view.nextPlayer;
  const gameOver = view.winner !== null;

  function handleColumnClick(colIndex: number) {
    if (disabled || gameOver) return;
    makeMove(colIndex);
  }

  return (
    <div className="content spacedSection">
      <div>
        In Connect 4, players take turns dropping their pieces into the columns.
        <div>Whichever player places 4 of their pieces in a row first, wins!</div>
        <hr />
        <div style={{ display: "flex", justifyContent: "center" }}>
          <h3>
            {view.winner === null &&
              (userPlayerIndex === view.nextPlayer
                ? "It's your turn!"
                : `It's ${players[view.nextPlayer].display}'s turn`)}
          </h3>
        </div>
        <div style={{ display: "flex", justifyContent: "center" }}>
          {view.winner !== null && (
            <div>
              <h3>
                {view.winner === "tie"
                  ? "It's a tie!"
                  : view.winner === userPlayerIndex
                    ? "You win!"
                    : `${players[view.winner as number].display} wins!`}
              </h3>
            </div>
          )}
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "center", marginTop: "50px" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, 1fr)",
            gap: "12px",
            backgroundColor: "dodgerblue",
            padding: "16px",
            borderRadius: "8px",
          }}
        >
          {view.board.map((row, rowIndex) =>
            row.map((cell, colIndex) => (
              <div
                key={`${rowIndex}-${colIndex}`}
                style={{
                  width: "50px",
                  height: "50px",
                  borderRadius: "50%",
                  backgroundColor: cell === 0 ? "red" : cell === 1 ? "yellow" : "white",
                  border: "1px solid black",
                }}
                onClick={() => handleColumnClick(colIndex)}
              />
            )),
          )}
        </div>
      </div>
    </div>
  );
}
