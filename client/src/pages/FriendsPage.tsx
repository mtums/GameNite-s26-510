import { useState } from "react";
import { useNavigate } from "react-router-dom";
import useFriends from "../hooks/useFriends.ts";
import "../components/FriendProfile.css";

/**
 * FriendsPage shows the current user's friends list, incoming friend requests,
 * and a search box to find and add new friends.
 */
export default function FriendsPage() {
  const { friends, incoming, loading, err, sendFriendRequest, respondToRequest, removeFriend } =
    useFriends();
  const navigate = useNavigate();

  const [searchUsername, setSearchUsername] = useState("");
  const [requestMsg, setRequestMsg] = useState("");

  const handleSendRequest = async () => {
    if (!searchUsername.trim()) return;
    const result = await sendFriendRequest(searchUsername.trim());
    setRequestMsg(result.message);
    setSearchUsername("");
  };

  return (
    <div className="content">
      <div className="spaceSection">
        <h2>Friends</h2>

        {/* incoming requests */}
        {incoming.length > 0 && (
          <div>
            <h3>Pending Requests</h3>
            {incoming.map((req) => (
              <div
                key={req.requestId}
                style={{
                  display: "flex",
                  gap: "0.5rem",
                  alignItems: "center",
                  marginBottom: "0.5rem",
                }}
              >
                <span>
                  <strong>{req.from.display}</strong> (@{req.from.username}) wants to be friends
                </span>
                <button
                  className="primary narrow"
                  onClick={() => void respondToRequest(req.requestId, true)}
                >
                  Accept
                </button>
                <button
                  className="narrow"
                  onClick={() => void respondToRequest(req.requestId, false)}
                >
                  Decline
                </button>
              </div>
            ))}
            <hr />
          </div>
        )}

        {/* add a friend */}
        <div>
          <h3>Add a Friend</h3>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <input
              type="text"
              placeholder="Enter username"
              value={searchUsername}
              onChange={(e) => {
                setSearchUsername(e.target.value);
                setRequestMsg("");
              }}
            />
            <button className="primary narrow" onClick={() => void handleSendRequest()}>
              Send Request
            </button>
          </div>
          {requestMsg && <p>{requestMsg}</p>}
        </div>

        <hr />

        {/* friends list */}
        <h3>Your Friends ({friends.length})</h3>
        {loading && <p>Loading...</p>}
        {err && <p className="error-message">{err}</p>}
        {!loading && friends.length === 0 && (
          <p>No friends yet. Search for a player above to send a request!</p>
        )}
        {friends.map((friend) => (
          <div
            key={friend.username}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "0.5rem 0",
              borderBottom: "1px dashed #ccc",
            }}
          >
            <div>
              <strong>{friend.display}</strong>{" "}
              <span style={{ color: "#666" }}>@{friend.username}</span>
            </div>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                className="primary narrow"
                onClick={() => navigate(`/profile/${friend.username}`)}
              >
                View Profile
              </button>
              <button className="narrow" onClick={() => void removeFriend(friend.username)}>
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
