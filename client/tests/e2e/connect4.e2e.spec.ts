import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { createAndLoadGame } from "./testUtils";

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

test.describe("The game selection infrastructure", () => {
  test("should support creating a new Connect 4 game and having a second user join it", async () => {
    await createAndLoadGame(page1, page2, "connect4", true, true);
  });
});

test.describe("The game of Connect 4", () => {
  test.beforeEach(async () => {
    await createAndLoadGame(page1, page2, "connect4", true, false);
  });

  test("should show the board and turn indicator", async () => {
    await expect(page1.getByText("It's your turn!")).toBeVisible();
    await expect(page2.getByText(/It's .+ turn/)).toBeVisible();
  });

  test("should allow player 1 to drop a piece", async () => {
    const cells = page1.locator("[style*='border-radius: 50%']");
    await cells.last().click();
    await expect(page2.getByText("It's your turn!")).toBeVisible();
  });

  test("should not allow player 2 to move when it's player 1's turn", async () => {
    const cells = page2.locator("[style*='border-radius: 50%']");
    await cells.last().click();
    await expect(page2.getByText("It's your turn!")).not.toBeVisible();
  });

  test("should show win message when a player gets 4 in a row", async () => {
    // Player 1 drops in columns 0,1,2,3 while player 2 drops in column 6 each time
    const p1Cells = page1.locator("[style*='border-radius: 50%']");
    const p2Cells = page2.locator("[style*='border-radius: 50%']");

    // Each row has 7 cells, bottom row starts at index 35 (row 5 * 7 cols)
    await p1Cells.nth(35).click(); // col 0
    await p2Cells.nth(41).click(); // col 6
    await p1Cells.nth(36).click(); // col 1
    await p2Cells.nth(41).click(); // col 6 again (stacks)
    await p1Cells.nth(37).click(); // col 2
    await p2Cells.nth(41).click(); // col 6
    await p1Cells.nth(38).click(); // col 3 - wins!

    await expect(page1.getByText("You win!")).toBeVisible();
    await expect(page2.getByRole("heading", { name: /wins!/i })).toBeVisible();
  });
});
