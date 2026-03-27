import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import FriendsPage from "../../src/pages/FriendsPage";

const { mockedUseFriends } = vi.hoisted(() => ({
  mockedUseFriends: vi.fn(),
}));

vi.mock("../../src/hooks/useFriends.ts", () => ({
  default: mockedUseFriends,
}));

const mockedNavigate = vi.fn();
vi.mock("react-router-dom", async () => {
  const mod = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...mod, useNavigate: () => mockedNavigate };
});

const sendFriendRequest = vi.fn();
const respondToRequest = vi.fn();
const removeFriend = vi.fn();

const defaultHook = {
  friends: [],
  incoming: [],
  loading: false,
  err: "",
  sendFriendRequest,
  respondToRequest,
  removeFriend,
  refetch: vi.fn(),
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <FriendsPage />
    </MemoryRouter>,
  );

describe("FriendsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseFriends.mockReturnValue(defaultHook);
    sendFriendRequest.mockResolvedValue({ success: true, message: "Friend request sent!" });
    respondToRequest.mockResolvedValue(undefined);
    removeFriend.mockResolvedValue(undefined);
  });

  it("renders page heading and Add a Friend section", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: "Friends" })).not.toBeNull();
    expect(screen.getByRole("heading", { name: "Add a Friend" })).not.toBeNull();
    expect(screen.getByPlaceholderText("Enter username")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Send Request" })).not.toBeNull();
  });

  it("shows 0 friends when list is empty", () => {
    renderPage();
    expect(screen.getByText("Your Friends (0)")).not.toBeNull();
    expect(
      screen.getByText("No friends yet. Search for a player above to send a request!"),
    ).not.toBeNull();
  });

  it("renders friends list with display name and username", () => {
    mockedUseFriends.mockReturnValue({
      ...defaultHook,
      friends: [{ username: "user2", display: "Yāo", createdAt: "" }],
    });
    renderPage();
    expect(screen.getByText("Yāo")).not.toBeNull();
    expect(screen.getByText("@user2")).not.toBeNull();
    expect(screen.getByText("Your Friends (1)")).not.toBeNull();
  });

  it("shows View Profile and Remove buttons for each friend", () => {
    mockedUseFriends.mockReturnValue({
      ...defaultHook,
      friends: [{ username: "user2", display: "Yāo", createdAt: "" }],
    });
    renderPage();
    expect(screen.getByRole("button", { name: "View Profile" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Remove" })).not.toBeNull();
  });

  it("navigates to profile when View Profile is clicked", () => {
    mockedUseFriends.mockReturnValue({
      ...defaultHook,
      friends: [{ username: "user2", display: "Yāo", createdAt: "" }],
    });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "View Profile" }));
    expect(mockedNavigate).toHaveBeenCalledWith("/profile/user2");
  });

  it("calls removeFriend when Remove is clicked", () => {
    mockedUseFriends.mockReturnValue({
      ...defaultHook,
      friends: [{ username: "user2", display: "Yāo", createdAt: "" }],
    });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(removeFriend).toHaveBeenCalledWith("user2");
  });

  it("does not call sendFriendRequest when input is empty", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Send Request" }));
    expect(sendFriendRequest).not.toHaveBeenCalled();
  });

  it("calls sendFriendRequest with trimmed username", async () => {
    renderPage();
    fireEvent.change(screen.getByPlaceholderText("Enter username"), {
      target: { value: "  user3  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send Request" }));
    expect(sendFriendRequest).toHaveBeenCalledWith("user3");
  });

  it("shows loading indicator when loading is true", () => {
    mockedUseFriends.mockReturnValue({ ...defaultHook, loading: true });
    renderPage();
    expect(screen.getByText("Loading...")).not.toBeNull();
  });

  it("shows error message from hook", () => {
    mockedUseFriends.mockReturnValue({ ...defaultHook, err: "Could not load friends." });
    renderPage();
    expect(screen.getByText("Could not load friends.")).not.toBeNull();
  });

  it("renders pending requests section when incoming is non-empty", () => {
    mockedUseFriends.mockReturnValue({
      ...defaultHook,
      incoming: [
        {
          requestId: "r1",
          from: { username: "user4", display: "Mika", createdAt: "" },
          status: "pending",
          createdAt: "",
        },
      ],
    });
    renderPage();
    expect(screen.getByRole("heading", { name: "Pending Requests" })).not.toBeNull();
    expect(screen.getByText(/Mika/)).not.toBeNull();
    expect(screen.getByText(/@user4/)).not.toBeNull();
    expect(screen.getByRole("button", { name: "Accept" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Decline" })).not.toBeNull();
  });

  it("calls respondToRequest with true when Accept is clicked", () => {
    mockedUseFriends.mockReturnValue({
      ...defaultHook,
      incoming: [
        {
          requestId: "r1",
          from: { username: "user4", display: "Mika", createdAt: "" },
          status: "pending",
          createdAt: "",
        },
      ],
    });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(respondToRequest).toHaveBeenCalledWith("r1", true);
  });

  it("calls respondToRequest with false when Decline is clicked", () => {
    mockedUseFriends.mockReturnValue({
      ...defaultHook,
      incoming: [
        {
          requestId: "r1",
          from: { username: "user4", display: "Mika", createdAt: "" },
          status: "pending",
          createdAt: "",
        },
      ],
    });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Decline" }));
    expect(respondToRequest).toHaveBeenCalledWith("r1", false);
  });

  it("does not show pending requests section when incoming is empty", () => {
    renderPage();
    expect(screen.queryByRole("heading", { name: "Pending Requests" })).toBeNull();
  });
});
