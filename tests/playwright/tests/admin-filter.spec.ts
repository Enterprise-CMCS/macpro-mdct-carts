import { STATUS_LABELS } from "../utils";
import type { ReportStatus } from "../utils/requests";
import { expect, test } from "./fixtures/base";

const ALABAMA = { code: "AL", name: "Alabama" };
// Status filter options on the admin homepage, by label
const STATUS_FILTERS: Record<string, string> = {
  Certified: "certified",
  "In Progress": "in_progress",
  "Not Started": "not_started",
};
const IN_PROGRESS = "In Progress";

const rowsFor = (
  reports: ReportStatus[],
  predicate: (report: ReportStatus) => boolean
) =>
  reports
    .filter(predicate)
    .map((r) => `${r.stateId} ${r.year} ${STATUS_LABELS[r.status]}`)
    .toSorted();

const latestYear = (reports: ReportStatus[]) =>
  Math.max(...reports.map((r) => r.year));

test.describe("Filtering reports as a CMS admin", () => {
  test.beforeEach(async ({ adminPage }) => {
    await adminPage.goto();
  });

  test("shows every report when no filters are applied", async ({
    adminPage,
    adminReports,
  }) => {
    const expected = rowsFor(adminReports, () => true);
    expect(expected.length).toBeGreaterThan(0);
    await expect.poll(() => adminPage.readRows()).toEqual(expected);
  });

  test("shows only the reports for the selected state", async ({
    adminPage,
    adminReports,
  }) => {
    const expected = rowsFor(adminReports, (r) => r.stateId === ALABAMA.code);
    expect(expected.length).toBeGreaterThan(0);

    await adminPage.applyFilter({ state: ALABAMA.name });
    await expect.poll(() => adminPage.readRows()).toEqual(expected);
  });

  test("shows only the reports for the most recent year", async ({
    adminPage,
    adminReports,
  }) => {
    const year = latestYear(adminReports);
    const expected = rowsFor(adminReports, (r) => r.year === year);
    expect(expected.length).toBeGreaterThan(0);

    await adminPage.applyFilter({ year: String(year) });
    await expect.poll(() => adminPage.readRows()).toEqual(expected);
  });

  test("shows only the reports with the selected status", async ({
    adminPage,
    adminReports,
  }) => {
    const expected = rowsFor(
      adminReports,
      (r) => r.status === STATUS_FILTERS[IN_PROGRESS]
    );
    expect(expected.length).toBeGreaterThan(0);

    await adminPage.applyFilter({ status: IN_PROGRESS });
    await expect.poll(() => adminPage.readRows()).toEqual(expected);
  });

  test("combines state and status filters", async ({
    adminPage,
    adminReports,
  }) => {
    const expected = rowsFor(
      adminReports,
      (r) =>
        r.stateId === ALABAMA.code && r.status === STATUS_FILTERS[IN_PROGRESS]
    );
    expect(expected.length).toBeGreaterThan(0);

    await adminPage.applyFilter({ state: ALABAMA.name, status: IN_PROGRESS });
    await expect.poll(() => adminPage.readRows()).toEqual(expected);
  });

  test("shows no rows when no report matches the filters", async ({
    adminPage,
    adminReports,
  }) => {
    // The homepage shows one report per state and year, so any status other
    // than Alabama's for that year matches nothing
    const year = latestYear(adminReports);
    const alabamaStatus = adminReports.find(
      (r) => r.stateId === ALABAMA.code && r.year === year
    )?.status;
    const unmatchedStatus = Object.keys(STATUS_FILTERS).find(
      (label) => STATUS_FILTERS[label] !== alabamaStatus
    )!;

    await adminPage.applyFilter({
      state: ALABAMA.name,
      year: String(year),
      status: unmatchedStatus,
    });
    await expect(adminPage.reportRows).toHaveCount(0);
  });

  test("shows every report again after clearing filters", async ({
    adminPage,
    adminReports,
  }) => {
    await adminPage.applyFilter({ state: ALABAMA.name });
    await expect
      .poll(() => adminPage.readRows())
      .toEqual(rowsFor(adminReports, (r) => r.stateId === ALABAMA.code));

    await adminPage.clearFilter();
    await expect
      .poll(() => adminPage.readRows())
      .toEqual(rowsFor(adminReports, () => true));
  });
});
