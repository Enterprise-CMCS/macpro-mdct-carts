import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { ADMIN_HOME_HEADING, ADMIN_USER_AUTH } from "../utils";
import { expect, test } from "./fixtures/base";
import { generateReportTemplates } from "../utils/requests";

test.use({ storageState: ADMIN_USER_AUTH });

const YEAR = 2025;
const STATE = "AL";

test.describe("Printing a report as an admin user", () => {
  test.beforeAll(async () => {
    // Arrange: make sure the AL 2025 report exists. Existing reports are skipped.
    await generateReportTemplates(YEAR, ADMIN_USER_AUTH);
  });

  test("An admin should be able to print a report from the dashboard", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: ADMIN_HOME_HEADING })
    ).toBeVisible();

    // The dashboard print link opens the print view in a new tab
    const printLink = page.getByRole("link", {
      name: `Print ${STATE} ${YEAR} report`,
    });
    await expect(printLink).toBeVisible();
    const [printPage] = await Promise.all([
      page.context().waitForEvent("page"),
      printLink.click(),
    ]);
    await printPage.waitForLoadState("domcontentloaded");
    await expect(printPage).toHaveURL(`/print?year=${YEAR}&state=${STATE}`);
    // Section content renders after the page opens, so wait for it directly
    await expect(
      printPage.getByRole("heading", { name: "Basic State Information" })
    ).toBeVisible({ timeout: 30_000 });

    // Generating the PDF posts to /print_pdf and returns base64 PDF data
    const pdfResponse = printPage.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith("/print_pdf")
    );
    await printPage
      .locator(".print-directions")
      .getByRole("button", { name: "Print" })
      .click();

    const response = await pdfResponse;
    expect(response.status()).toBe(200);
    const { data } = await response.json();
    const pdfBytes = new Uint8Array(Buffer.from(data, "base64"));

    // A complete PDF starts with the %PDF- header and ends with %%EOF
    const header = Buffer.from(pdfBytes.slice(0, 5)).toString("latin1");
    const trailer = Buffer.from(pdfBytes.slice(-16)).toString("latin1");
    expect(header).toBe("%PDF-");
    expect(trailer).toContain("%%EOF");

    // The extracted text confirms the PDF is the report that was requested
    const doc = await getDocument({
      data: pdfBytes,
      useSystemFonts: true,
    }).promise;
    expect(doc.numPages).toBeGreaterThan(0);
    const pageTexts = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      pageTexts.push(
        content.items.map((item) => ("str" in item ? item.str : "")).join(" ")
      );
    }
    const text = pageTexts.join("\n");
    expect(text).toContain("Basic State Information");
    expect(text).toContain("Alabama");
  });
});
