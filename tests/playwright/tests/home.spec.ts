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

    const accountButton = page.getByRole("button", { name: "My Account" });
    await accountButton.click();
    await page
      .getByRole("menu")
      .getByRole("button", { name: "Log Out" })
      .click();

    // Like the other MDCT apps, logout clears the user without redirecting
    // Cognito password logins, so the login screen appears after a reload
    await expect(accountButton).toHaveCount(0);
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Log In with Cognito" })
    ).toBeVisible();
  });
});
