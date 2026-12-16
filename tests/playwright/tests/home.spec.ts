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

    await page.getByRole("button", { name: "My Account" }).click();
    await page
      .getByRole("menu")
      .getByRole("button", { name: "Log Out" })
      .click();

    const loginButton = page.getByRole("button", {
      name: "Log In with Cognito",
    });
    await expect(loginButton).toBeVisible();

    // The session should be gone, so a reload still shows the login screen
    await page.reload();
    await expect(loginButton).toBeVisible();
  });
});
