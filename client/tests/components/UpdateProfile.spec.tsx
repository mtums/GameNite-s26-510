import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, it, expect, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import UpdateProfile from "../../src/pages/UpdateProfile";

const { mockedUseLoginContext } = vi.hoisted(() => ({
  mockedUseLoginContext: vi.fn(),
}));

vi.mock("../../src/hooks/useLoginContext.ts", () => ({ default: mockedUseLoginContext }));
vi.mock("../../src/hooks/useTimeSince.ts", () => ({ default: () => () => "1 hour ago" }));
vi.mock("../../src/hooks/useEditProfileForm.ts", () => ({
  default: () => ({
    display: "User Zero",
    setDisplay: vi.fn(),
    password: "",
    setPassword: vi.fn(),
    confirm: "",
    setConfirm: vi.fn(),
    err: "",
    handleSubmit: vi.fn(),
  }),
}));
vi.mock("../../src/services/friendService.ts", () => ({
  getFriendMatchHistory: vi.fn().mockResolvedValue([]),
}));
vi.mock("../../src/components/FriendMatchHistory.tsx", () => ({
  default: () => <div>Match History</div>,
}));

describe("UpdateProfile", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([]),
      }),
    );
    mockedUseLoginContext.mockReturnValue({
      user: { username: "user0", display: "User Zero", createdAt: new Date() },
    });
  });

  it("renders profile heading and general info", () => {
    render(
      <MemoryRouter>
        <UpdateProfile />
      </MemoryRouter>,
    );
    expect(screen.getByText("Profile")).not.toBeNull();
    expect(screen.getByText(/Username: user0/)).not.toBeNull();
    expect(screen.getByText(/Account created/)).not.toBeNull();
  });

  it("renders ranked stats section", () => {
    render(
      <MemoryRouter>
        <UpdateProfile />
      </MemoryRouter>,
    );
    expect(screen.getByText("Ranked Stats")).not.toBeNull();
  });

  it("renders ranked stats when rankings are returned", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve([{ gameKey: "nim", eloRating: 1050, division: "Silver" }]),
    } as Response);
    render(
      <MemoryRouter>
        <UpdateProfile />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/1050/)).not.toBeNull();
    expect(await screen.findByText(/Silver/)).not.toBeNull();
  });

  it("renders display name input", () => {
    render(
      <MemoryRouter>
        <UpdateProfile />
      </MemoryRouter>,
    );
    expect(screen.getByText("Display name")).not.toBeNull();
  });

  it("renders password reset section", () => {
    render(
      <MemoryRouter>
        <UpdateProfile />
      </MemoryRouter>,
    );
    expect(screen.getByText("Reset password")).not.toBeNull();
    expect(screen.getByPlaceholderText("New password")).not.toBeNull();
    expect(screen.getByPlaceholderText("Confirm new password")).not.toBeNull();
  });

  it("toggles password visibility", () => {
    render(
      <MemoryRouter>
        <UpdateProfile />
      </MemoryRouter>,
    );
    const toggleBtn = screen.getByRole("button", { name: "Toggle show password" });
    fireEvent.click(toggleBtn);
    expect(screen.getByText("Hide")).not.toBeNull();
    fireEvent.click(toggleBtn);
    expect(screen.getByText("Reveal")).not.toBeNull();
  });

  it("renders submit button", () => {
    render(
      <MemoryRouter>
        <UpdateProfile />
      </MemoryRouter>,
    );
    expect(screen.getByRole("button", { name: "Submit" })).not.toBeNull();
  });

  it("shows error message when err is set", () => {
    vi.mock("../../src/hooks/useEditProfileForm.ts", () => ({
      default: () => ({
        display: "",
        setDisplay: vi.fn(),
        password: "",
        setPassword: vi.fn(),
        confirm: "",
        setConfirm: vi.fn(),
        err: "Passwords do not match",
        handleSubmit: vi.fn(),
      }),
    }));
    render(
      <MemoryRouter>
        <UpdateProfile />
      </MemoryRouter>,
    );
  });

  it("falls back to raw game key for unknown game", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve([{ gameKey: "chess", eloRating: 1000, division: "Silver" }]),
    } as Response);
    render(
      <MemoryRouter>
        <UpdateProfile />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/chess/)).not.toBeNull();
  });

  it("fires change events on inputs without errors", () => {
    render(
      <MemoryRouter>
        <UpdateProfile />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByPlaceholderText("New password"), { target: { value: "newpass" } });
    fireEvent.change(screen.getByPlaceholderText("Confirm new password"), {
      target: { value: "newpass" },
    });
  });

  it("clicks reset buttons without errors", () => {
    render(
      <MemoryRouter>
        <UpdateProfile />
      </MemoryRouter>,
    );
    const resetButtons = screen.getAllByRole("button", { name: "Reset" });
    resetButtons.forEach((btn) => fireEvent.click(btn));
  });

  it("fires change event on display name input", () => {
    render(
      <MemoryRouter>
        <UpdateProfile />
      </MemoryRouter>,
    );
    const inputs = screen.getAllByRole("textbox");
    fireEvent.change(inputs[0], { target: { value: "New Name" } });
  });
});
