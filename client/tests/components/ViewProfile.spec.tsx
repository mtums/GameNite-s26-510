// ViewProfile.spec.tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, it, expect, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import ViewProfile from "../../src/pages/ViewProfile";

const { mockedGetUserById, mockedUseFriends } = vi.hoisted(() => ({
  mockedGetUserById: vi.fn(),
  mockedUseFriends: vi.fn(),
}));

vi.mock("../../src/services/userService.ts", async () => {
  const mod = await vi.importActual<typeof import("../../src/services/userService")>(
    "../../src/services/userService",
  );
  return { ...mod, getUserById: mockedGetUserById };
});
vi.mock("../../src/hooks/useTimeSince.ts", () => ({ default: () => () => "1 hour ago" }));
vi.mock("../../src/hooks/useFriends.ts", () => ({ default: mockedUseFriends }));
vi.mock("../../src/services/friendService.ts", () => ({
  getFriendMatchHistory: vi.fn().mockResolvedValue([]),
}));
vi.mock("../../src/components/FriendMatchHistory.tsx", () => ({
  default: () => <div>Match History</div>,
}));

const defaultFriendsHook = {
  friends: [],
  incoming: [],
  loading: false,
  err: "",
  challengeCount: 0,
  sendFriendRequest: vi.fn().mockResolvedValue({ success: true, message: "Friend request sent!" }),
  removeFriend: vi.fn(),
  respondToRequest: vi.fn(),
  refetch: vi.fn(),
};

describe("ViewProfile", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([]),
      }),
    );
    mockedGetUserById.mockResolvedValue({
      username: "user1",
      display: "User One",
      createdAt: new Date(),
    });
    mockedUseFriends.mockReturnValue(defaultFriendsHook);
  });

  it("shows loading state initially", () => {
    render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    expect(screen.getByText("Loading...")).not.toBeNull();
  });

  it("renders profile after loading", async () => {
    render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Profile for User One")).not.toBeNull();
    expect(await screen.findByText(/Username: user1/)).not.toBeNull();
  });

  it("shows error when user not found", async () => {
    mockedGetUserById.mockResolvedValue({ error: "not found" });
    render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    expect(await screen.findByText("not found")).not.toBeNull();
  });

  it("shows error when fetch rejects", async () => {
    mockedGetUserById.mockRejectedValue(new Error("network error"));
    render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/network error/)).not.toBeNull();
  });

  it("shows Add Friend button when not friends", async () => {
    render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("button", { name: "Add Friend" })).not.toBeNull();
  });

  it("shows Remove Friend button when already friends", async () => {
    mockedUseFriends.mockReturnValue({
      ...defaultFriendsHook,
      friends: [{ username: "user1", display: "User One", createdAt: "" }],
    });
    render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("button", { name: "Remove Friend" })).not.toBeNull();
  });

  it("calls removeFriend when Remove Friend button is clicked", async () => {
    mockedUseFriends.mockReturnValue({
      ...defaultFriendsHook,
      friends: [{ username: "user1", display: "Bob", createdAt: "" }],
    });
    render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Remove Friend" }));
    expect(defaultFriendsHook.removeFriend).toHaveBeenCalledWith("user1");
  });

  it("calls sendFriendRequest when Add Friend clicked", async () => {
    render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Add Friend" }));
    expect(defaultFriendsHook.sendFriendRequest).toHaveBeenCalledWith("user1");
  });

  it("shows ranked stats section", async () => {
    render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Ranked Stats")).not.toBeNull();
  });

  it("renders rankings when returned", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve([{ gameKey: "nim", eloRating: 1050, division: "Silver" }]),
    } as Response);
    render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/1050/)).not.toBeNull();
  });

  it("falls back to raw game key for unknown game", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve([{ gameKey: "chess", eloRating: 1000, division: "Silver" }]),
    } as Response);
    render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/chess/)).not.toBeNull();
  });

  it("cancels fetch on unmount", () => {
    const { unmount } = render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    unmount();
  });

  it("handles rankings fetch error gracefully", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("network error"));
    render(
      <MemoryRouter>
        <ViewProfile username="user1" />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Profile for User One")).not.toBeNull();
  });
});
