import { test, expect } from "@playwright/test";
import { e2eA11y, STATE_USER_AUTH, stateUserHomePageLoad } from "../utils";

test.describe("State user home page", () => {
  test.use({ storageState: ".auth/user.json" });
  test("is accessible", async ({ page }) => {
    await e2eA11y(page, "/");
  });
});

test.describe("Logging out", () => {
  test.use({ storageState: STATE_USER_AUTH });
  test("a state user can log out", async ({ page }) => {
    await stateUserHomePageLoad(page);

    const header = page.getByRole("banner");
    const accountButton = header.getByRole("button", { name: "My Account" });
    await expect(header).toBeVisible();
    await accountButton.click();
    await page
      .getByRole("menu")
      .getByRole("button", { name: "Log Out" })
      .click();

    // Check that the signed-in header is gone
    await expect(accountButton).toHaveCount(0);
    await expect(header).toHaveCount(0);
  });
});
