import { render, screen, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import FriendProfile from "../../src/pages/FriendProfile";

const {
  mockedUseLoginContext,
  mockedUseFriends,
  mockedGetUserById,
  mockedGetFriendStats,
  mockedGetFriendMatchHistory,
} = vi.hoisted(() => ({
  mockedUseLoginContext: vi.fn(),
  mockedUseFriends: vi.fn(),
  mockedGetUserById: vi.fn(),
  mockedGetFriendStats: vi.fn(),
  mockedGetFriendMatchHistory: vi.fn(),
}));

vi.mock("../../src/hooks/useLoginContext", () => ({ default: mockedUseLoginContext }));
vi.mock("../../src/hooks/useFriends.ts", () => ({ default: mockedUseFriends }));
vi.mock("../../src/hooks/useTimeSince", () => ({ default: () => () => "1 hour ago" }));
vi.mock("../../src/services/userService", async () => {
  const mod = await vi.importActual<typeof import("../../src/services/userService")>(
    "../../src/services/userService",
  );
  return { ...mod, getUserById: mockedGetUserById };
});
vi.mock("../../src/services/friendService", async () => {
  const mod = await vi.importActual<typeof import("../../src/services/friendService")>(
    "../../src/services/friendService",
  );
  return {
    ...mod,
    getFriendStats: mockedGetFriendStats,
    getFriendMatchHistory: mockedGetFriendMatchHistory,
  };
});

vi.mock("../../src/hooks/useAuth.ts", () => ({
  default: () => ({ username: "user0" }),
}));

const sendFriendRequest = vi.fn();
const removeFriend = vi.fn();

const defaultFriendsHook = {
  friends: [],
  incoming: [],
  loading: false,
  err: "",
  sendFriendRequest,
  removeFriend,
  respondToRequest: vi.fn(),
  refetch: vi.fn(),
};

const friendUser = { username: "user1", display: "Yāo", createdAt: new Date() };
const mockStats = { elo: 1342, tier: "gold" as const, wins: 18, losses: 9 };

const renderAtRoute = (username: string) =>
  render(
    <MemoryRouter initialEntries={[`/friends/${username}`]}>
      <Routes>
        <Route path="/friends/:username" element={<FriendProfile />} />
        <Route path="/profile/:username" element={<div>Profile Page</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe("FriendProfile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseLoginContext.mockReturnValue({ user: { username: "user0" } });
    mockedUseFriends.mockReturnValue(defaultFriendsHook);
    mockedGetUserById.mockResolvedValue(friendUser);
    mockedGetFriendStats.mockResolvedValue(mockStats);
    mockedGetFriendMatchHistory.mockResolvedValue([]);
    sendFriendRequest.mockResolvedValue({ success: true, message: "Friend request sent!" });
    removeFriend.mockResolvedValue(undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([]),
      }),
    );
  });

  it("shows own profile message when viewing your own username", async () => {
    renderAtRoute("user0");
    expect(await screen.findByText(/This is your own profile/)).not.toBeNull();
  });

  it("renders the friend's display name and username", async () => {
    renderAtRoute("user1");
    expect(await screen.findByText("Yāo")).not.toBeNull();
    expect(await screen.findByText("@user1")).not.toBeNull();
  });

  it("shows error message when user is not found", async () => {
    mockedGetUserById.mockResolvedValue({ error: "not found" });
    renderAtRoute("user1");
    expect(await screen.findByText("User not found.")).not.toBeNull();
  });

  it("shows error message when fetch rejects", async () => {
    mockedGetUserById.mockRejectedValue(new Error("network error"));
    renderAtRoute("user1");
    expect(await screen.findByText("Could not load profile.")).not.toBeNull();
  });

  it("shows Add Friend button when not friends", async () => {
    renderAtRoute("user1");
    expect(await screen.findByRole("button", { name: "Add Friend" })).not.toBeNull();
  });

  it("shows Remove Friend button when already friends", async () => {
    mockedUseFriends.mockReturnValue({
      ...defaultFriendsHook,
      friends: [{ username: "user1", display: "Yāo", createdAt: "" }],
    });
    renderAtRoute("user1");
    expect(await screen.findByRole("button", { name: "Remove Friend" })).not.toBeNull();
  });

  it("calls sendFriendRequest when Add Friend is clicked", async () => {
    renderAtRoute("user1");
    fireEvent.click(await screen.findByRole("button", { name: "Add Friend" }));
    expect(sendFriendRequest).toHaveBeenCalledWith("user1");
  });

  it("calls removeFriend when Remove Friend is clicked", async () => {
    mockedUseFriends.mockReturnValue({
      ...defaultFriendsHook,
      friends: [{ username: "user1", display: "Yāo", createdAt: "" }],
    });
    renderAtRoute("user1");
    fireEvent.click(await screen.findByRole("button", { name: "Remove Friend" }));
    expect(removeFriend).toHaveBeenCalledWith("user1");
  });

  it("renders ranked stats when stats are returned", async () => {
    mockedUseFriends.mockReturnValue({
      ...defaultFriendsHook,
      friends: [{ username: "user1", display: "Yāo", createdAt: "" }],
    });
    renderAtRoute("user1");
    expect(await screen.findByText("Ranked Stats")).not.toBeNull();
    expect(await screen.findByText("1342")).not.toBeNull();
    expect(await screen.findByText("Gold")).not.toBeNull();
  });

  it("does not render ranked stats when stats are null", async () => {
    mockedGetFriendStats.mockResolvedValue(null);
    mockedUseFriends.mockReturnValue({
      ...defaultFriendsHook,
      friends: [{ username: "user1", display: "Yāo", createdAt: "" }],
    });
    renderAtRoute("user1");
    await screen.findByText("Yāo");
    expect(screen.queryByText("Ranked Stats")).toBeNull();
  });

  it("renders match history section", async () => {
    mockedUseFriends.mockReturnValue({
      ...defaultFriendsHook,
      friends: [{ username: "user1", display: "Yāo", createdAt: "" }],
    });
    renderAtRoute("user1");
    expect(await screen.findByText("Match History")).not.toBeNull();
  });

  it("shows empty match history message when no matches", async () => {
    mockedGetFriendMatchHistory.mockResolvedValue([]);
    mockedUseFriends.mockReturnValue({
      ...defaultFriendsHook,
      friends: [{ username: "user1", display: "Yāo", createdAt: "" }],
    });
    renderAtRoute("user1");
    expect(await screen.findByText("No ranked matches played yet.")).not.toBeNull();
  });

  it("shows request message after sending friend request", async () => {
    mockedUseFriends.mockReturnValue({ ...defaultFriendsHook, friends: [], sendFriendRequest });
    renderAtRoute("user1");
    fireEvent.click(await screen.findByRole("button", { name: "Add Friend" }));
    expect(await screen.findByText("Friend request sent!")).not.toBeNull();
  });

  it("shows non-friend gate message when not friends", async () => {
    renderAtRoute("user1");
    expect(await screen.findByText(/Add this player as a friend/)).not.toBeNull();
  });

  it("shows challenge section when friends", async () => {
    mockedUseFriends.mockReturnValue({
      ...defaultFriendsHook,
      friends: [{ username: "user1", display: "Yāo", createdAt: "" }],
    });
    renderAtRoute("user1");
    expect(await screen.findByText(/Start a game with this friend/i)).not.toBeNull();
    expect(await screen.findByRole("button", { name: /Send Challenge/i })).not.toBeNull();
  });

  it("shows challenge sent message after sending challenge", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true } as Response);
    mockedUseFriends.mockReturnValue({
      ...defaultFriendsHook,
      friends: [{ username: "user1", display: "Yāo", createdAt: "" }],
    });
    renderAtRoute("user1");

    fireEvent.change(await screen.findByLabelText(/Challenge game selection/i), {
      target: { value: "nim" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Challenge/i }));
    expect(await screen.findByText(/Challenge sent/i)).not.toBeNull();
  });

  it("shows error message when challenge fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    mockedUseFriends.mockReturnValue({
      ...defaultFriendsHook,
      friends: [{ username: "user1", display: "Yāo", createdAt: "" }],
    });
    renderAtRoute("user1");

    fireEvent.change(await screen.findByLabelText(/Challenge game selection/i), {
      target: { value: "nim" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Challenge/i }));

    expect(await screen.findByText(/Could not send challenge/i)).not.toBeNull();
  });

  it("does not send challenge when no game is selected", async () => {
    mockedUseFriends.mockReturnValue({
      ...defaultFriendsHook,
      friends: [{ username: "user1", display: "Yāo", createdAt: "" }],
    });
    renderAtRoute("user1");

    fireEvent.click(await screen.findByRole("button", { name: /Send Challenge/i }));

    expect(screen.queryByText(/Challenge sent/i)).toBeNull();
    expect(screen.queryByText(/Could not send challenge/i)).toBeNull();
  });
});
