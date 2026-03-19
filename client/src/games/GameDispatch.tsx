import type { SafeUserInfo, TaggedGameView } from "@gamenite/shared";
import NimGame from "./NimGame.tsx";
import GuessGame from "./GuessGame.tsx";
import { type JSX, useEffect, useRef } from "react";
import Connect4Game from "./Connect4Game.tsx";
import { type JSX } from "react";
import useLoginContext from "../hooks/useLoginContext.ts";
import useAuth from "../hooks/useAuth.ts";
import { useNavigate } from "react-router-dom";

interface GameDispatchProps {
  userPlayerIndex: number;
  players: SafeUserInfo[];
  gameId: string;
  view: TaggedGameView;
}

export default function GameDispatch({
  userPlayerIndex,
  gameId,
  players,
  view,
}: GameDispatchProps): JSX.Element {
  const { socket } = useLoginContext();
  const auth = useAuth();
  const navigate = useNavigate();
  const hasHandledGameEnd = useRef(false);

  function makeMove(move: unknown) {
    socket.emit("gameMakeMove", { auth, payload: { gameId, move } });
  }

  useEffect(() => {
    const matchId = localStorage.getItem("activeRankedMatchId");
    if (!matchId) {
      return;
    }

    if (hasHandledGameEnd.current) {
      return;
    }

    let winnerIndex = -1;

    if (view.type === "nim") {
      if (view.view.remaining !== 0) {
        return;
      }

      winnerIndex = view.view.nextPlayer;
    }

    if (view.type === "guess") {
      if (!view.view.finished) {
        return;
      }

      let bestIndex = -1;
      let bestDistance = Infinity;

      for (let i = 0; i < view.view.guesses.length; i++) {
        const guess = view.view.guesses[i];

        if (typeof guess !== "number") {
          continue;
        }

        const distance = Math.abs(guess - view.view.secret);

        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = i;
        }
      }

      if (bestIndex === -1) {
        return;
      }

      winnerIndex = bestIndex;
    }

    if (winnerIndex < 0) {
      return;
    }

    const winnerPlayer = players[winnerIndex];
    if (!winnerPlayer) {
      return;
    }

    hasHandledGameEnd.current = true;

    const goBackToRankedMatch = () => {
      navigate(`/rankedmatch/${matchId}`);
    };

    const submitResult = async () => {
      try {
        const resultResponse = await fetch(`/api/ranking/match/${matchId}/result`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            auth,
            payload: {
              winnerUsername: winnerPlayer.username,
            },
          }),
        });

        const resultText = await resultResponse.text();

        if (!resultResponse.ok) {
          // if another client already recorded it, just go back anyway
          if (resultText.includes("already completed")) {
            goBackToRankedMatch();
            return;
          }

          console.error("Failed to record ranked match result:", resultText);
          throw new Error("Failed to record ranked match result.");
        }

        goBackToRankedMatch();
      } catch (error) {
        console.error(error);
        hasHandledGameEnd.current = false;
      }
    };

    // only the winner submits the result
    if (userPlayerIndex === winnerIndex) {
      void submitResult();
      return;
    }

    // loser just goes back after a short delay so winner has time to record result
    const timeoutId = window.setTimeout(() => {
      goBackToRankedMatch();
    }, 1200);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [view, players, auth, navigate, userPlayerIndex]);

  const childProps = { userPlayerIndex, players, makeMove };

  switch (view.type) {
    case "nim":
      return <NimGame {...{ ...childProps, view: view.view }} />;
    case "guess":
      return <GuessGame {...{ ...childProps, view: view.view }} />;
    case "connect4":
      return <Connect4Game {...{ ...childProps, view: view.view }} />;
  }
}
