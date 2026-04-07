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

test.describe("Ranked Match Flow", () => {
  test("should allow two players to play a ranked connect4 match and update Elo", async () => {
    // Log in both users
    await logInUser(page1, "user0", "pwd0000");
    await logInUser(page2, "user1", "pwd1111");

    // User1 creates a ranked match
    await page1.goto("/rankedmatch");
    await page1.getByLabel("Game selection").selectOption("connect4");
    await page1.getByRole("button", { name: "Create New Match" }).click();

    // Wait for match to be created and match ID to appear
    await expect(page1.getByText(/Match ID:/)).toBeVisible();

    // User2 loads joinable matches and joins
    await page2.goto("/rankedmatch");
    await page2.getByLabel("Game selection").selectOption("connect4");
    await page2.getByRole("button", { name: "Load Joinable Matches" }).click();

    // Click the first joinable match card
    await page2.getByRole("listitem").first().click();

    // Both should be redirected to the game
    await page1.waitForURL(/\/game\//, { timeout: 10000 });
    await page2.waitForURL(/\/game\//, { timeout: 10000 });

    // Player 1 starts the game
    await page1.getByRole("button", { name: "Start Game" }).click();

    // Wait for the board to appear on both pages
    // Wait for the board to appear on both pages
    await expect(page1.locator("div[style*='dodgerblue'] > div").nth(35)).toBeVisible({
      timeout: 10000,
    });
    await expect(page2.locator("div[style*='dodgerblue'] > div").nth(35)).toBeVisible({
      timeout: 10000,
    });

    // Play through to a win for player 1 (column-by-column to get 4 in a row on bottom row)
    // Player 1 clicks columns 0,1,2,3 while player 2 clicks column 6 as filler
    const getCell = (page: Page, col: number) =>
      page.locator("div[style*='dodgerblue'] > div").nth(5 * 7 + col);

    await getCell(page1, 0).click();
    await getCell(page2, 6).click();
    await getCell(page1, 1).click();
    await getCell(page2, 6).click();
    await getCell(page1, 2).click();
    await getCell(page2, 6).click();
    await getCell(page1, 3).click();

    // Verify win messages
    await expect(page1.getByText("You win!")).toBeVisible();
    await expect(page2.getByRole("heading", { name: /wins!/i })).toBeVisible();

    // Both should be redirected back to ranked match page after delay
    await page1.waitForURL(/\/rankedmatch\//, { timeout: 10000 });
    await page2.waitForURL(/\/rankedmatch\//, { timeout: 10000 });

    // Verify Elo changes are shown
    await expect(page1.getByText("Elo Changes:")).toBeVisible();
  });
});
