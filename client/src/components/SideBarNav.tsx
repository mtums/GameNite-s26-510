import "./SideBarNav.css";
import { useState } from "react";
import { NavLink, type NavLinkRenderProps } from "react-router-dom";
import useAuth from "../hooks/useAuth.ts";
import useFriends from "../hooks/useFriends.ts";

/**
 * The SideBarNav component contains the primary naviagation menu. It
 * highlights the currently selected page and triggers navigation when the
 * menu items are clicked.
 */
export default function SideBarNav() {
  const [showOptions, setShowOptions] = useState<boolean>(false);
  const { username } = useAuth();
  const { incoming, challengeCount } = useFriends();

  const toggleOptions = () => {
    setShowOptions(!showOptions);
  };

  const navClass = ({ isActive }: NavLinkRenderProps) =>
    `menu_button ${isActive ? "menu_selected" : ""}`;

  return (
    <div className="sideBarNav">
      <NavLink to="/" className={navClass}>
        Home
      </NavLink>
      <NavLink to="/games" className={navClass}>
        Games
      </NavLink>
      <NavLink to="/forum" className={navClass}>
        Forum
      </NavLink>
      <NavLink
        to={`/profile/${username}`}
        id="menu_user"
        className={navClass}
        onClick={toggleOptions}
      >
        Profile
      </NavLink>
      <NavLink to="/rankedmatch" className={navClass}>
        Ranked Match
        {challengeCount > 0 && (
          <span
            style={{
              marginLeft: "0.4rem",
              backgroundColor: "#4f8ef7",
              color: "#fff",
              borderRadius: "50%",
              fontSize: "0.7rem",
              fontWeight: 700,
              minWidth: "1.2rem",
              height: "1.2rem",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0 0.25rem",
            }}
          >
            {challengeCount}
          </span>
        )}
      </NavLink>
      <NavLink to="/leaderboard" className={navClass}>
        Leader Board
      </NavLink>
      <NavLink to={`/friends/`} className={navClass}>
        Friends
        {incoming.length > 0 && (
          <span
            style={{
              marginLeft: "0.4rem",
              backgroundColor: "#4f8ef7",
              color: "#fff",
              borderRadius: "50%",
              fontSize: "0.7rem",
              fontWeight: 700,
              minWidth: "1.2rem",
              height: "1.2rem",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0 0.25rem",
            }}
          >
            {incoming.length}
          </span>
        )}
      </NavLink>
    </div>
  );
}
