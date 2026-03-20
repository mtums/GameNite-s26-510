import type { SafeUserInfo, TaggedGameView } from "@gamenite/shared";
import NimGame from "./NimGame.tsx";
import GuessGame from "./GuessGame.tsx";
import { type JSX, useEffect, useRef } from "react";
import Connect4Game from "./Connect4Game.tsx";
import useLoginContext from "../hooks/useLoginContext.ts";
import useAuth from "../hooks/useAuth.ts";
import { useNavigate } from "react-router-dom";

interface RankedPlayer {
  userId: string;
  username: string;
  display: string;
  createdAt: string;
}

interface RankedMatch {
  matchId: string;
  status: "waiting" | "in_progress" | "completed";
  players: RankedPlayer[];
  gameKey: string;
  winnerId: string | null;
  eloChanges: Record<string, number>;
  updatedRatings?: Record<string, number>;
  createdAt?: string;
  completedAt?: string | null;
  gameId?: string;
}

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
        const matchResponse = await fetch(`/api/ranking/match/${matchId}`, {
          method: "GET",
          credentials: "include",
        });

        if (!matchResponse.ok) {
          throw new Error("Failed to load ranked match.");
        }

        const matchData = (await matchResponse.json()) as RankedMatch;

        const rankedWinner = matchData.players.find(
          (player) => player.username === winnerPlayer.username,
        );

        if (!rankedWinner) {
          throw new Error("Winner not found in ranked match.");
        }

        const resultResponse = await fetch(`/api/ranking/match/${matchId}/result`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            auth,
            payload: {
              winnerId: rankedWinner.userId,
            },
          }),
        });

        const resultText = await resultResponse.text();

        if (!resultResponse.ok) {
          if (resultText.includes("already completed")) {
            goBackToRankedMatch();
            return;
          }

          throw new Error("Failed to record ranked match result.");
        }

        goBackToRankedMatch();
      } catch (error) {
        hasHandledGameEnd.current = false;
      }
    };

    if (userPlayerIndex === winnerIndex) {
      void submitResult();
      return;
    }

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
