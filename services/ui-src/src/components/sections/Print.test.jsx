import React from "react";
import { screen, render, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "../../util/testing/mockRouter";
import { thunk } from "redux-thunk";
import { Provider } from "react-redux";
import configureMockStore from "redux-mock-store";
import { Print, getPdfFriendlyDocument } from "./Print";
import { mockInitialState } from "../../util/testing/testUtils";
import { apiLib } from "../../util/apiLib";

const mockLoadSections = jest.fn(() => ({ type: "LOAD_SECTIONS" }));

jest.mock("../layout/Section", () => () => {
  const MockName = "default-section";
  return <MockName data-testid="print-section" />;
});
jest.mock("../../actions/initial", () => ({
  loadSections: (...args) =>
    mockLoadSections(...(args.length > 0 ? args : [{ type: "none" }])),
  loadEnrollmentCounts: () => ({ type: "none" }),
}));

// Mock apiLib.post for getPdfFriendlyDocument
jest.mock("../../util/apiLib", () => ({
  apiLib: {
    post: jest.fn(() => Promise.resolve({ data: "aGVsbG8gd29ybGQNCg==" })), // pragma: allowlist secret
  },
}));

const mockStore = configureMockStore([thunk]);
const formState = {
  formData: [
    {
      pk: "AL-2020",
      sectionId: 0,
      year: 2020,
      contents: {
        section: {
          subsections: [{ type: "subsection", parts: [], id: "2020-00-a" }],
        },
      },
      stateId: "AL",
    },
    {
      pk: "AL-2020",
      sectionId: 1,
      year: 2020,
      contents: {
        section: {
          subsections: [{ type: "subsection", parts: [], id: "2020-01-a" }],
        },
      },
      stateId: "AL",
    },
    {
      pk: "AL-2020",
      sectionId: 2,
      year: 2020,
      contents: {
        section: {
          subsections: [{ type: "subsection", parts: [], id: "2020-02-a" }],
        },
      },
      stateId: "AL",
    },
    {
      pk: "AL-2020",
      sectionId: 3,
      year: 2020,
      contents: {
        section: {
          subsections: [
            { type: "subsection", parts: [], id: "2020-03-a" },
            { type: "subsection", parts: [], id: "2020-03-b" },
          ],
        },
      },
      stateId: "AL",
    },
  ],
};
const store = mockStore({ ...mockInitialState, ...formState });
const setup = (path) => (
  <Provider store={store}>
    <MemoryRouter initialEntries={[path]}>
      <Print />
    </MemoryRouter>
  </Provider>
);

beforeEach(() => {
  window.open = jest.fn();
  window.URL.createObjectURL = jest.fn(() => "https://mockFileURL.com");
});

describe("<Print />", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test("disables both Print buttons until the PDF opens", async () => {
    const user = userEvent.setup();
    const { promise, resolve } = Promise.withResolvers();
    apiLib.post.mockReturnValueOnce(promise);
    render(setup("/print?year=2020&state=AL"));

    const [top, bottom] = screen.getAllByRole("button", { name: "Print" });
    await user.click(top);
    for (const button of [top, bottom]) {
      expect(button).toBeDisabled();
      expect(button).toHaveClass("no-print");
      expect(button).toHaveAccessibleName("Generating PDF...");
      expect(button).toHaveAttribute("aria-busy", "true");
      expect(within(button).getByText("Generating PDF...")).toBeVisible();
      expect(within(button).getByRole("presentation")).toBeVisible();
    }
    await user.click(bottom);
    expect(apiLib.post).toHaveBeenCalledTimes(1);
    expect(window.open).not.toHaveBeenCalled();

    resolve({ data: btoa("PDF") });
    await waitFor(() => expect(window.open).toHaveBeenCalledTimes(1));
    for (const button of [top, bottom]) {
      expect(button).toBeEnabled();
      expect(within(button).queryByRole("presentation")).toBeNull();
      expect(button).toHaveAccessibleName("Print");
    }
  });

  test.each(["top", "bottom"])(
    "shows one error above the controls and clears it when retrying from the %s button",
    async (position) => {
      const user = userEvent.setup();
      const { promise, resolve } = Promise.withResolvers();
      apiLib.post
        .mockRejectedValueOnce(new Error("Print failed"))
        .mockReturnValueOnce(promise);
      render(setup("/print?year=2020&state=AL"));

      const [top, bottom] = screen.getAllByRole("button", { name: "Print" });
      const [initialButton, retryButton] =
        position === "top" ? [bottom, top] : [top, bottom];
      await user.click(initialButton);
      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("We couldn’t generate the PDF.");
      expect(alert).toHaveTextContent(
        "Please try again. If the problem continues, email the MDCT Help Desk at"
      );
      expect(
        within(alert).getByRole("link", { name: "mdct_help@cms.hhs.gov" })
      ).toHaveAttribute("href", "mailto:mdct_help@cms.hhs.gov");
      expect(alert).toHaveClass("no-print");
      expect(alert).toHaveFocus();
      expect(alert).toAppearBefore(top);
      expect(window.open).not.toHaveBeenCalled();
      expect(top).toBeEnabled();
      expect(bottom).toBeEnabled();

      await user.click(retryButton);
      expect(screen.queryByRole("alert")).toBeNull();
      expect(top).toBeDisabled();
      expect(bottom).toBeDisabled();

      resolve({ data: btoa("PDF") });
      await waitFor(() => expect(window.open).toHaveBeenCalledTimes(1));
      expect(screen.queryByRole("alert")).toBeNull();
    }
  );

  test("can tab from the error through the help link to retry printing", async () => {
    const user = userEvent.setup();
    apiLib.post.mockRejectedValueOnce(new Error("Print failed"));
    render(setup("/print?year=2020&state=AL"));

    const [top, bottom] = screen.getAllByRole("button", { name: "Print" });
    await user.click(bottom);
    const alert = await screen.findByRole("alert");
    await user.tab();
    expect(within(alert).getByRole("link")).toHaveFocus();
    await user.tab();
    expect(top).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(window.open).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("should render for full form", () => {
    const path = "/print?year=2020&state=AL";
    render(setup(path));
    const sections = screen.getAllByTestId("print-section");
    expect(sections).toHaveLength(5);
  });

  test("should render full form with only one <main>", () => {
    const path = "/print?year=2020&state=AL";
    render(setup(path));

    const mains = screen.getAllByRole("main");
    expect(mains).toHaveLength(1);
  });

  test("should render for a subsection when provided the subsection query param", () => {
    const path =
      "print?year=2020&state=AL&sectionId=2020-03&subsectionId=2020-03-b";
    render(setup(path));
    const sections = screen.getAllByTestId("print-section");
    expect(sections).toHaveLength(1);
  });

  test("should render subsection with only one <main>", () => {
    const path =
      "print?year=2020&state=AL&sectionId=2020-03&subsectionId=2020-03-b";
    render(setup(path));

    const mains = screen.getAllByRole("main");
    expect(mains).toHaveLength(1);
  });

  test("does not render sections if formData is empty", () => {
    const emptyStore = mockStore({ ...mockInitialState, formData: [] });
    const EmptySetup = (path) => (
      <Provider store={emptyStore}>
        <MemoryRouter initialEntries={[path]}>
          <Print />
        </MemoryRouter>
      </Provider>
    );
    render(EmptySetup("/print?year=2020&state=AL"));
    expect(screen.queryByTestId("print-section")).toBeNull();
  });

  test("tries to grab and use the statecode from the url if not passed", () => {
    const noStateCode = mockStore({
      ...mockInitialState,
      stateUser: {
        ...mockInitialState.stateUser,
        currentUser: {
          ...mockInitialState.stateUser.currentUser,
          state: { id: undefined, name: undefined },
        },
      },
    });

    window.history.replaceState({}, "", "/print?id=1&year=2020&state=AL");

    const noStateCodeSetup = (path) => (
      <Provider store={noStateCode}>
        <MemoryRouter initialEntries={[path]}>
          <Print />
        </MemoryRouter>
      </Provider>
    );
    render(noStateCodeSetup("/print?year=2020&state=AL"));

    expect(mockLoadSections).toHaveBeenCalledWith({
      stateCode: "AL",
      selectedYear: "2020",
    });
  });
});

describe("getPdfFriendlyDocument", () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <html>
        <head></head>
        <body>
          <input type="text" />
          <input type="date" />
          <button title="Print"></button>
          <button title="Other"></button>
          <h2 class="ds-c-accordion__heading">
            <button class="ds-c-accordion__button">Accordion Heading</button>
          </h2>
        </body>
      </html>
    `;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test("calls apiLib.post and opens PDF", async () => {
    // Import Print to access getPdfFriendlyDocument
    await getPdfFriendlyDocument();
    expect(apiLib.post).toHaveBeenCalledWith(
      "/print_pdf",
      expect.objectContaining({
        body: expect.objectContaining({
          encodedHtml: expect.any(String),
        }),
      })
    );
    expect(window.open).toHaveBeenCalledWith("https://mockFileURL.com");
  });

  test("removes non-print buttons but keeps accordion buttons", async () => {
    await getPdfFriendlyDocument();
    const { encodedHtml } = apiLib.post.mock.calls[0][1].body;
    // Render the HTML sent to the PDF service so it can be queried by role
    document.body.innerHTML = atob(encodedHtml);

    expect(screen.getByRole("button", { name: "Print" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Other" })).toBeNull();
    // Accordion headings must keep their text so the PDF has no empty bookmarks
    expect(
      screen.getByRole("heading", { name: "Accordion Heading" })
    ).toBeVisible();
  });
});
