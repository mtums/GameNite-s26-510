import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { logInUser } from "./testUtils.ts";

let userContext1: BrowserContext;
let userContext2: BrowserContext;
let page1: Page;
let page2: Page;

test.beforeEach(async ({ browser }) => {
  userContext1 = await browser.newContext();
  userContext2 = await browser.newContext();
  page1 = await userContext1.newPage();
  page2 = await userContext2.newPage();
});

test.afterEach(async () => {
  await userContext1.close();
  await userContext2.close();
});

test.describe("Friend Challenge Flow", () => {
  test("should allow a user to challenge a friend to a ranked match", async () => {
    await logInUser(page1, "user0", "pwd0000");
    await logInUser(page2, "user1", "pwd1111");

    // user0 visits user1's profile
    await page1.goto("/friends/user1");

    // Wait for the profile to fully load (either already friends or not)
    await expect(
      page1
        .getByLabel("Challenge game selection")
        .or(page1.getByRole("button", { name: "Add Friend" })),
    ).toBeVisible({ timeout: 10000 });

    // Wait for useFriends to fully settle
    await page1.waitForTimeout(1000);

    // Only send friend request if not already friends
    const challengeVisible = await page1.getByLabel("Challenge game selection").isVisible();
    if (!challengeVisible) {
      await page1.getByRole("button", { name: "Add Friend" }).click();
      await expect(page1.getByText("Friend request sent!")).toBeVisible();

      // user1 goes to friends page and accepts the request
      await page2.goto("/friends/");
      await expect(page2.getByText(/wants to be friends/i)).toBeVisible();
      await page2.getByRole("button", { name: "Accept" }).click();
      await expect(page2.getByText(/user0|The Knight Of Games/i)).toBeVisible();

      // Reload page1 so it picks up the new friendship
      await page1.goto("/friends/user1");
      await expect(page1.getByLabel("Challenge game selection")).toBeVisible({ timeout: 10000 });
    }

    // user0 sends a challenge
    await expect(page1.getByLabel("Challenge game selection")).toBeVisible({ timeout: 10000 });
    await page1.getByLabel("Challenge game selection").selectOption("connect4");
    await page1.getByRole("button", { name: "Send Challenge" }).click();
    await expect(
      page1.getByText("Challenge sent! Go to the Ranked Match tab to play!"),
    ).toBeVisible();

    // user1 accepts the challenge from ranked match page
    await page2.goto("/rankedmatch");
    await expect(page2.getByText(/challenged you to a game of/i)).toBeVisible();
    await page2.getByRole("button", { name: "Accept" }).click();

    // user2 should be redirected to the game after accepting
    await page2.waitForURL(/\/game\//, { timeout: 10000 });

    // Verify page2 is in the game lobby (board appears after Start Game)
    await expect(page2.getByRole("heading", { name: /Connect 4/i })).toBeVisible({
      timeout: 10000,
    });
  });
});
