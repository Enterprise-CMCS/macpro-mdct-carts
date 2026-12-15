import { expect, Locator, Page } from "@playwright/test";
import { ADMIN_HOME_HEADING } from "../../utils";
import { BasePage } from "./base.page";

export type FilterName = "state" | "year" | "status";

const PRINT_LINK_NAME = /^Print ([A-Z]{2}) (\d{4}) report$/;

export class AdminPage extends BasePage {
  readonly reportsTable: Locator;
  /** Report rows, identified by their Print link. */
  readonly reportRows: Locator;

  constructor(page: Page) {
    super(page);
    this.reportsTable = page.getByRole("table", { name: ADMIN_HOME_HEADING });
    this.reportRows = this.reportsTable.getByRole("row").filter({
      has: page.getByRole("link", { name: PRINT_LINK_NAME }),
    });
  }

  async goto() {
    await this.page.goto("/");
    await expect(this.reportRows.first()).toBeVisible();
  }

  // The multi-selects have no accessible name, so they are found by their
  // wrapper's data-cy attribute and the library's container class
  private dropdown(filter: FilterName): Locator {
    return this.page.locator(
      `[data-cy="cms-homepage-${filter}-dropdown"] .dropdown-container`
    );
  }

  async selectOption(filter: FilterName, label: string) {
    const dropdown = this.dropdown(filter);
    await dropdown.locator(".dropdown-heading").click();
    await expect(dropdown).toHaveAttribute("aria-expanded", "true");

    const option = dropdown.getByRole("option", { name: label, exact: true });
    await option.click();
    await expect(option).toHaveAttribute("aria-selected", "true");

    // The dropdown stays open after a selection
    await this.page.keyboard.press("Escape");
    await expect(dropdown).toHaveAttribute("aria-expanded", "false");
  }

  async applyFilter(selections: Partial<Record<FilterName, string>>) {
    for (const [filter, label] of Object.entries(selections)) {
      await this.selectOption(filter as FilterName, label);
    }
    await this.page
      .getByRole("button", { name: "Filter", exact: true })
      .click();
  }

  async clearFilter() {
    await this.page.getByRole("button", { name: "Clear", exact: true }).click();
  }

  /**
   * Returns the rows currently shown as sorted "STATE YEAR Status" strings,
   * e.g. "AL 2025 In Progress".
   */
  async readRows(): Promise<string[]> {
    // Read every row in one call so a re-render cannot mix old and new rows
    const rows = await this.reportRows.evaluateAll((rowElements) =>
      rowElements.map((row) => {
        const printLink = row.querySelector('[aria-label^="Print "]');
        // Each cell starts with a hidden label such as "Status: "
        const statusCell = [...row.children].find(
          (cell) =>
            cell.querySelector(".cell-header")?.textContent?.trim() ===
            "Status:"
        );
        return {
          printLabel: printLink?.getAttribute("aria-label") ?? "",
          statusText: statusCell?.textContent ?? "",
        };
      })
    );

    return rows
      .map(({ printLabel, statusText }) => {
        const match = printLabel.match(PRINT_LINK_NAME);
        if (!match) {
          throw new Error(`Unexpected print link label: ${printLabel}`);
        }
        const [, state, year] = match;
        const status = statusText.replace(/^Status:\s*/, "").trim();
        return `${state} ${year} ${status}`;
      })
      .toSorted();
  }
}
