export const STATE_USER_HOME_HEADING =
  "CHIP Annual Reporting Template System (CARTS)";
export const LOADING_IMG_ALT_TEXT = "Loading. Please wait.";

// Path (relative to the Playwright root) of the stored state-user auth session.
export const STATE_USER_AUTH = ".auth/user.json";
export const ADMIN_USER_AUTH = ".auth/admin.json";
export const ADMIN_HOME_HEADING = "All Reports";
// State the seeded test user is associated with.
export const STATE_ABBREVIATION = process.env.TEST_STATE || "AL";
// Mirrors STATUS_MAPPING in services/ui-src/src/types.js.
export const STATUS_LABELS: Record<string, string> = {
  not_started: "Not Started",
  in_progress: "In Progress",
  certified: "Certified and Submitted",
  uncertified: "Uncertified",
  accepted: "Accepted",
  submitted: "Submitted",
  published: "Published",
};
