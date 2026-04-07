import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import SideBarNav from "../../src/components/SideBarNav";

const { mockedUseFriends } = vi.hoisted(() => ({
  mockedUseFriends: vi.fn(),
}));

vi.mock("../../src/hooks/useFriends.ts", () => ({ default: mockedUseFriends }));
vi.mock("../../src/hooks/useAuth.ts", () => ({ default: () => ({ username: "use0" }) }));

describe("SideBarNav Component", () => {
  beforeEach(() => {
    mockedUseFriends.mockReturnValue({
      friends: [],
      incoming: [],
      loading: false,
      err: "",
      challengeCount: 0,
      sendFriendRequest: vi.fn(),
      removeFriend: vi.fn(),
      respondToRequest: vi.fn(),
      refetch: vi.fn(),
    });
  });

  it("renders all nav links", () => {
    render(
      <MemoryRouter>
        <SideBarNav />
      </MemoryRouter>,
    );
    expect(screen.getByText("Home")).not.toBeNull();
    expect(screen.getByText("Games")).not.toBeNull();
    expect(screen.getByText("Forum")).not.toBeNull();
    expect(screen.getByText("Profile")).not.toBeNull();
    expect(screen.getByText("Ranked Match")).not.toBeNull();
    expect(screen.getByText("Leader Board")).not.toBeNull();
    expect(screen.getByText("Friends")).not.toBeNull();
  });

  it("shows a notification when a friend request comes in", () => {
    mockedUseFriends.mockReturnValue({
      friends: [],
      incoming: [
        {
          requestId: "r1",
          from: { username: "user1", display: "Bob", createdAt: "" },
          status: "pending",
          createdAt: "",
        },
      ],
      loading: false,
      err: "",
      challengeCount: 0,
      sendFriendRequest: vi.fn(),
      removeFriend: vi.fn(),
      respondToRequest: vi.fn(),
      refetch: vi.fn(),
    });
    render(
      <MemoryRouter>
        <SideBarNav />
      </MemoryRouter>,
    );
    expect(screen.getByText("1")).not.toBeNull();
  });

  it("does not show notification when no incoming requests", () => {
    render(
      <MemoryRouter>
        <SideBarNav />
      </MemoryRouter>,
    );
    expect(screen.queryByText("1")).toBeNull();
  });

  it("shows a notification when a challenge request comes in", () => {
    mockedUseFriends.mockReturnValue({
      friends: [],
      incoming: [],
      loading: false,
      err: "",
      challengeCount: 2,
      sendFriendRequest: vi.fn(),
      removeFriend: vi.fn(),
      respondToRequest: vi.fn(),
      refetch: vi.fn(),
    });
    render(
      <MemoryRouter>
        <SideBarNav />
      </MemoryRouter>,
    );
    expect(screen.getByText("2")).not.toBeNull();
  });

  it("does not show a notification when there are no challenge requests", () => {
    render(
      <MemoryRouter>
        <SideBarNav />
      </MemoryRouter>,
    );
    expect(screen.queryByText("2")).toBeNull();
  });

  it("toggles options when Profile link is clicked", () => {
    render(
      <MemoryRouter>
        <SideBarNav />
      </MemoryRouter>,
    );
    const profileLink = screen.getByRole("link", { name: /Profile/i });
    fireEvent.click(profileLink);
    // clicking again to toggle back
    fireEvent.click(profileLink);
  });
});
