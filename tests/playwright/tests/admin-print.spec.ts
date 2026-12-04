import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { ADMIN_USER_AUTH } from "../utils";
import { expect, test, type Page } from "./fixtures/base";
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
    let printPage: Page;
    let pdfBytes: Uint8Array;

    await test.step("open the AL 2025 print view from the dashboard", async () => {
      await page.goto("/");

      // The dashboard print link opens the print view in a new tab. Listen for the
      // section data before clicking so the response is not missed.
      const sectionData = page
        .context()
        .waitForEvent("response", (response) =>
          response.url().includes(`/section/${YEAR}/${STATE}`)
        );
      const printLink = page.getByRole("link", {
        name: `Print ${STATE} ${YEAR} report`,
      });
      [printPage] = await Promise.all([
        page.context().waitForEvent("page"),
        printLink.click(),
      ]);
      await expect(printPage).toHaveURL(`/print?year=${YEAR}&state=${STATE}`);
      await sectionData;
    });

    await test.step("generate the PDF", async () => {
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
      pdfBytes = new Uint8Array(Buffer.from(data, "base64"));
    });

    await test.step("verify the PDF is a complete report for AL", async () => {
      // A complete PDF starts with the %PDF- header and ends with %%EOF
      const header = Buffer.from(pdfBytes.subarray(0, 5)).toString("latin1");
      const trailer = Buffer.from(pdfBytes.subarray(-16)).toString("latin1");
      expect(header).toBe("%PDF-");
      expect(trailer).toContain("%%EOF");

      // The extracted text confirms the PDF is the report that was requested
      const doc = await getDocument({
        data: pdfBytes,
        useSystemFonts: true,
      }).promise;
      expect(doc.numPages).toBeGreaterThan(0);
      const pageTexts: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const pdfPage = await doc.getPage(i);
        const content = await pdfPage.getTextContent();
        pageTexts.push(
          content.items.map((item) => ("str" in item ? item.str : "")).join(" ")
        );
      }
      const text = pageTexts.join("\n");
      expect(text).toContain("Basic State Information");
      expect(text).toContain("Alabama");
    });
  });
});
