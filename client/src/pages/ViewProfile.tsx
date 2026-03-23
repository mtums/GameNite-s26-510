import type { SafeUserInfo } from "@gamenite/shared";
import { useEffect, useState } from "react";
import useTimeSince from "../hooks/useTimeSince";
import { getUserById } from "../services/userService";
import { gameNames } from "../util/consts";

interface ViewProfileProps {
  username: string;
}
export default function ViewProfile({ username }: ViewProfileProps) {
  const [componentState, setComponentState] = useState<
    { type: "waiting" } | { type: "error"; msg: string } | { type: "profile"; user: SafeUserInfo }
  >({ type: "waiting" });
  const timeSince = useTimeSince();
  const [rankings, setRankings] = useState<
    { gameKey: string; eloRating: number; division: string }[]
  >([]);

  useEffect(() => {
    let cancel = false;

    getUserById(username)
      .then((response) => {
        if (cancel) return;
        if ("error" in response) {
          setComponentState({ type: "error", msg: response.error });
        } else {
          setComponentState({ type: "profile", user: response });
        }
      })
      .catch((err) => {
        if (cancel) return;
        setComponentState({ type: "error", msg: `${err}` });
      });

    return () => {
      cancel = true;
    };
  }, [username]);

  useEffect(() => {
    fetch(`/api/ranking/player/${username}`)
      .then((r) => r.json())
      .then((data) =>
        setRankings(data as { gameKey: string; eloRating: number; division: string }[]),
      )
      .catch(() => {});
  }, [username]);

  switch (componentState.type) {
    case "error":
      return <div style={{ color: "#f00" }}>{componentState.msg}</div>;
    case "waiting":
      return <div>Loading...</div>;
    case "profile":
      return (
        <>
          <h2>Profile for {componentState.user.display}</h2>
          <div>
            <ul>
              <li>Username: {componentState.user.username}</li>
              <li>Account created {timeSince(componentState.user.createdAt)}</li>
            </ul>
            <hr />
            <div className="spacedSection">
              <h3>Ranked Stats</h3>
              <ul>
                {rankings.map((r) => (
                  <li key={r.gameKey}>
                    Elo Rating for {gameNames[r.gameKey as keyof typeof gameNames] ?? r.gameKey}:{" "}
                    {r.eloRating} ({r.division})
                  </li>
                ))}
              </ul>
            </div>
            <hr />
          </div>
        </>
      );
  }
}
