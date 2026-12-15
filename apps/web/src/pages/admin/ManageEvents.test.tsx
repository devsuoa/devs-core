import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ManageEvents from "./ManageEvents";
import { checkAdminAuthorization } from "../../lib/auth";
import { api, ApiError } from "../../lib/api";
import { showSiteToast } from "../../components/SiteToast";

vi.mock("../../components/Header", () => ({ default: () => null }));
vi.mock("../../components/Footer", () => ({ default: () => null }));
vi.mock("../../components/SiteToast", () => ({ showSiteToast: vi.fn() }));
vi.mock("../../lib/auth", () => ({ checkAdminAuthorization: vi.fn(), handleLogout: vi.fn() }));
vi.mock("../../lib/api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: vi.fn(),
}));

const event = {
  id: "e1",
  title: "End of Year Party",
  description: null,
  image_url: null,
  tag: null,
  event_date: "2026-12-01",
  event_time: "6:00pm - 9:30pm",
  location: null,
  register_url: null,
  is_active: true,
  max_attendees: null,
  group_rsvp_enabled: false,
  group_rsvp_max_emails: null,
  payment_enabled: false,
  charge_amount: null,
  bank_transfer_enabled: false,
  bank_account_name: null,
  bank_account_number: null,
  rsvp_questions: [],
};

beforeEach(() => {
  vi.mocked(checkAdminAuthorization).mockResolvedValue(true);
  vi.mocked(api).mockResolvedValue([event]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/admin/manage-events"]}>
      <Routes>
        <Route path="/admin/login" element={<p>Login page</p>} />
        <Route path="/admin/manage-events" element={<ManageEvents />} />
      </Routes>
    </MemoryRouter>,
  );
}

test("signed-out people are sent to the login page without loading events", async () => {
  vi.mocked(checkAdminAuthorization).mockResolvedValue(false);
  renderPage();
  expect(await screen.findByText("Login page")).toBeTruthy();
  expect(api).not.toHaveBeenCalled();
});

test("lists events from the admin API", async () => {
  renderPage();
  expect(await screen.findByText("End of Year Party")).toBeTruthy();
  expect(screen.getByText("All Events (1)")).toBeTruthy();
  expect(api).toHaveBeenCalledWith("/api/admin/events");
});

test("says so when events can't load", async () => {
  vi.mocked(api).mockRejectedValue(new ApiError(500, "internal_error", "Something went wrong."));
  renderPage();
  expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't load events/i);
});

test("shows the API's message when a save is rejected, and keeps the form", async () => {
  renderPage();
  fireEvent.click(await screen.findByText("End of Year Party"));
  fireEvent.click(screen.getByText("Edit"));
  // The saved time is read back into the pickers.
  expect((screen.getByLabelText("Start time") as HTMLInputElement).value).toBe("18:00");
  expect((screen.getByLabelText("End time") as HTMLInputElement).value).toBe("21:30");
  // A live event isn't hidden.
  expect((screen.getByLabelText("Hidden from public") as HTMLInputElement).checked).toBe(false);

  vi.mocked(api).mockRejectedValueOnce(
    new ApiError(400, "charge_required", "Set the price for a paid event."),
  );
  fireEvent.click(screen.getByText("Submit"));

  await vi.waitFor(() =>
    expect(showSiteToast).toHaveBeenCalledWith("Set the price for a paid event.", {
      variant: "error",
    }),
  );
  expect(screen.getByRole("heading", { name: "Edit Event" })).toBeTruthy();
});

test("an event's buttons stay hidden until its row is opened", async () => {
  renderPage();
  const row = (await screen.findByText("End of Year Party")).closest("button")!;
  expect(row.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByText("Edit")).toBeNull();

  fireEvent.click(row);
  expect(row.getAttribute("aria-expanded")).toBe("true");
  for (const label of ["Group Codes", "Attendees", "Edit", "Delete"]) {
    expect(within(row.parentElement!).getByText(label)).toBeTruthy();
  }
});

test("search filters the events by title, tag or location", async () => {
  vi.mocked(api).mockResolvedValue([
    event,
    { ...event, id: "e2", title: "Hackathon", tag: "Competitions", location: "OGGB" },
  ]);
  renderPage();
  await screen.findByText("Hackathon");

  const search = screen.getByLabelText("Search events");
  fireEvent.change(search, { target: { value: "oggb" } });
  expect(screen.getByText("Hackathon")).toBeTruthy();
  expect(screen.queryByText("End of Year Party")).toBeNull();

  fireEvent.change(search, { target: { value: "nothing like this" } });
  expect(screen.getByText("No events match your search.")).toBeTruthy();
});

test("the Group Codes panel lists codes and can unlock code entry", async () => {
  const code = (id: string, value: string, active: boolean) => ({
    id,
    code: value,
    use_count: 1,
    use_limit: 5,
    author: "Joseph",
    created_at: "2026-12-01T00:00:00Z",
    expires_at: "2026-12-31T00:00:00Z",
    active,
  });
  vi.mocked(api).mockImplementation(async (path: string) => {
    if (path === "/api/admin/events") return [event];
    if (path === "/api/admin/events/e1/group-codes")
      return {
        codes: [code("c1", "ABC234", true), code("c2", "XYZ789", false)],
        lockout: { blocked: 1, blocked_until: "2026-12-15T01:00:00Z" },
      };
    return undefined;
  });
  renderPage();
  fireEvent.click(await screen.findByText("End of Year Party"));
  fireEvent.click(screen.getByRole("button", { name: "Group Codes" }));

  expect(await screen.findByText("ABC234")).toBeTruthy();
  // Expired codes start closed; blocked IPs start open when something is blocked.
  expect(screen.queryByText("XYZ789")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Expired codes \(1\)/ }));
  expect(screen.getByText("XYZ789")).toBeTruthy();
  for (const column of ["Code", "Use Count", "Use Limit", "Author", "Created", "Expires"]) {
    expect(screen.getAllByText(column).length).toBe(2); // active and expired tables
  }
  expect(screen.getByRole("status").textContent).toMatch(/1 IP is blocked/i);

  fireEvent.click(screen.getByText("Unlock"));
  await vi.waitFor(() =>
    expect(api).toHaveBeenCalledWith("/api/admin/events/e1/group-code-lockout", {
      method: "DELETE",
    }),
  );
});

test("the Group Codes panel says when there are no active codes", async () => {
  vi.mocked(api).mockImplementation(async (path: string) =>
    path === "/api/admin/events"
      ? [event]
      : { codes: [], lockout: { blocked: 0, blocked_until: null } },
  );
  renderPage();
  fireEvent.click(await screen.findByText("End of Year Party"));
  fireEvent.click(screen.getByRole("button", { name: "Group Codes" }));

  expect(await screen.findByText("No Active Group Codes")).toBeTruthy();
  // Nothing blocked: that part starts closed, and its Unlock does nothing when opened.
  expect(screen.queryByText("Unlock")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Blocked IPs \(0\)/ }));
  expect((screen.getByText("Unlock") as HTMLButtonElement).disabled).toBe(true);
});

test("deleting an event closes its Group Codes panel", async () => {
  vi.mocked(api).mockImplementation(async (path: string, options?: { method?: string }) => {
    if (path === "/api/admin/events" && !options?.method) return [event];
    if (path === "/api/admin/events/e1/group-codes")
      return { codes: [], lockout: { blocked: 0, blocked_until: null } };
    return undefined;
  });
  renderPage();
  fireEvent.click(await screen.findByText("End of Year Party"));
  fireEvent.click(screen.getByRole("button", { name: "Group Codes" }));
  expect(await screen.findByText("No Active Group Codes")).toBeTruthy();

  fireEvent.click(screen.getByRole("tab", { name: "View Events" }));
  fireEvent.click(screen.getByText("Delete"));
  const dialog = await screen.findByRole("dialog", { name: "Delete event" });
  fireEvent.click(within(dialog).getByText("Delete"));

  await vi.waitFor(() =>
    expect(api).toHaveBeenCalledWith("/api/admin/events/e1", { method: "DELETE" }),
  );
  fireEvent.click(screen.getByRole("tab", { name: "Group Codes" }));
  expect(await screen.findByText(/choose Group Codes to manage its codes here/)).toBeTruthy();
  expect(screen.queryByText("No Active Group Codes")).toBeNull();
});

test("a slow reply for the last event's group codes never shows under another event", async () => {
  let finishFirst: (value: unknown) => void = () => {};
  const second = { ...event, id: "e2", title: "Hackathon" };
  vi.mocked(api).mockImplementation(async (path: string) => {
    if (path === "/api/admin/events") return [event, second];
    const lockout = { blocked: 0, blocked_until: null };
    const code = (value: string) => ({
      id: value,
      code: value,
      use_count: 0,
      use_limit: 5,
      author: "Joseph",
      created_at: "2026-12-01T00:00:00Z",
      expires_at: "2026-12-31T00:00:00Z",
      active: true,
    });
    if (path === "/api/admin/events/e1/group-codes")
      return new Promise(
        (resolve) => (finishFirst = () => resolve({ codes: [code("AAAAAA")], lockout })),
      );
    return { codes: [code("BBBBBB")], lockout };
  });
  renderPage();
  fireEvent.click(await screen.findByText("End of Year Party"));
  fireEvent.click(screen.getByRole("button", { name: "Group Codes" }));
  expect(screen.getByRole("tab", { name: "Group Codes" }).getAttribute("aria-selected")).toBe(
    "true",
  );
  fireEvent.click(screen.getByRole("tab", { name: "View Events" }));
  fireEvent.click(screen.getByText("Hackathon"));
  fireEvent.click(screen.getByRole("button", { name: "Group Codes" }));
  expect(await screen.findByText("BBBBBB")).toBeTruthy();

  finishFirst(undefined);
  await new Promise((r) => setTimeout(r, 20));
  expect(screen.queryByText("AAAAAA")).toBeNull();
  expect(screen.getByText("BBBBBB")).toBeTruthy();
});

test("closing the form asks first only when there are unsaved changes", async () => {
  renderPage();
  fireEvent.click(await screen.findByText("End of Year Party"));
  fireEvent.click(screen.getByText("Edit"));
  // Nothing changed: closes straight away.
  fireEvent.click(screen.getAllByRole("button", { name: "Cancel" })[0]);
  expect(screen.queryByRole("heading", { name: "Edit Event" })).toBeNull();

  fireEvent.click(screen.getByText("Edit"));
  fireEvent.change(screen.getByPlaceholderText("Title"), { target: { value: "Renamed" } });
  fireEvent.click(screen.getAllByRole("button", { name: "Cancel" })[0]);
  expect(screen.getByText("Unsaved changes")).toBeTruthy();
  fireEvent.click(screen.getByText("Keep Editing"));
  expect(screen.getByRole("heading", { name: "Edit Event" })).toBeTruthy();

  fireEvent.click(screen.getAllByRole("button", { name: "Cancel" })[0]);
  fireEvent.click(screen.getByText("Discard"));
  expect(screen.queryByRole("heading", { name: "Edit Event" })).toBeNull();
});

test("Edit opens the Edit Event tab, and each tab keeps its changes until Cancel", async () => {
  renderPage();
  fireEvent.click(await screen.findByText("End of Year Party"));
  fireEvent.click(screen.getByText("Edit"));
  expect(screen.getByRole("tab", { name: "Edit Event" }).getAttribute("aria-selected")).toBe(
    "true",
  );
  fireEvent.change(screen.getByPlaceholderText("Title"), { target: { value: "Renamed" } });

  // A new event in the Add tab doesn't touch the edit in progress.
  fireEvent.click(screen.getByRole("tab", { name: "Add Event" }));
  expect((screen.getByPlaceholderText("Title") as HTMLInputElement).value).toBe("");
  fireEvent.change(screen.getByPlaceholderText("Title"), { target: { value: "New one" } });

  fireEvent.click(screen.getByRole("tab", { name: "View Events" }));
  fireEvent.click(screen.getByRole("tab", { name: "Edit Event" }));
  expect((screen.getByPlaceholderText("Title") as HTMLInputElement).value).toBe("Renamed");
  fireEvent.click(screen.getByRole("tab", { name: "Add Event" }));
  expect((screen.getByPlaceholderText("Title") as HTMLInputElement).value).toBe("New one");

  // Cancel drops only this tab's form.
  fireEvent.click(screen.getAllByRole("button", { name: "Cancel" })[0]);
  fireEvent.click(screen.getByText("Discard"));
  expect(screen.getByRole("tab", { name: "View Events" }).getAttribute("aria-selected")).toBe(
    "true",
  );
  fireEvent.click(screen.getByRole("tab", { name: "Add Event" }));
  expect((screen.getByPlaceholderText("Title") as HTMLInputElement).value).toBe("");
  fireEvent.click(screen.getByRole("tab", { name: "Edit Event" }));
  expect((screen.getByPlaceholderText("Title") as HTMLInputElement).value).toBe("Renamed");
});

test("Preview shows the public card, and its Register button does nothing", async () => {
  const open = vi.spyOn(window, "open").mockImplementation(() => null);
  // jsdom has no matchMedia; the card uses it.
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  // Nor ResizeObserver, which the card uses to fit its text.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  renderPage();
  await screen.findByText("End of Year Party");
  fireEvent.click(screen.getByRole("tab", { name: "Add Event" }));
  fireEvent.change(screen.getByPlaceholderText("Title"), { target: { value: "Games Night" } });
  // With a register URL the card's button would open it; with none it would RSVP.
  fireEvent.change(screen.getByPlaceholderText("Register URL (https://...)"), {
    target: { value: "https://example.test/register" },
  });
  fireEvent.click(screen.getByText("Preview"));

  const preview = screen.getByRole("dialog", { name: "Event preview" });
  expect(within(preview).getAllByText("Games Night").length).toBeGreaterThan(0);
  const register = preview.querySelector('img[src*="register_inactive"]')!.parentElement!;
  fireEvent.click(register);
  expect(open).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog", { name: /rsvp/i })).toBeNull();

  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog", { name: "Event preview" })).toBeNull();
  // Clicking outside the card closes it too.
  fireEvent.click(screen.getByText("Preview"));
  fireEvent.click(screen.getByRole("dialog", { name: "Event preview" }));
  expect(screen.queryByRole("dialog", { name: "Event preview" })).toBeNull();
  open.mockRestore();
  vi.unstubAllGlobals();
});

test("editing another event while one has unsaved changes says so", async () => {
  const second = { ...event, id: "e2", title: "Hackathon" };
  vi.mocked(api).mockImplementation(async (path: string) =>
    path === "/api/admin/events" ? [event, second] : undefined,
  );
  renderPage();
  fireEvent.click(await screen.findByText("End of Year Party"));
  fireEvent.click(screen.getByText("Edit"));
  fireEvent.change(screen.getByPlaceholderText("Title"), { target: { value: "Renamed" } });

  fireEvent.click(screen.getByRole("tab", { name: "View Events" }));
  fireEvent.click(screen.getByText("Hackathon"));
  fireEvent.click(within(screen.getByText("Hackathon").closest(".pixel-panel")!).getByText("Edit"));
  expect(screen.getByText("You're already editing an event")).toBeTruthy();

  fireEvent.click(screen.getByText("Discard & edit"));
  expect((screen.getByPlaceholderText("Title") as HTMLInputElement).value).toBe("Hackathon");
});

test("Group Codes shows its rules, and Create stops at 99 codes ever", async () => {
  const old = Array.from({ length: 99 }, (_, i) => ({
    id: `c${i}`,
    code: `OLD${String(i).padStart(3, "0")}`,
    use_count: 0,
    use_limit: 5,
    author: "Joseph",
    created_at: "2026-12-01T00:00:00Z",
    expires_at: "2026-12-02T00:00:00Z",
    active: false,
  }));
  vi.mocked(api).mockImplementation(async (path: string) =>
    path === "/api/admin/events"
      ? [event]
      : { codes: old, lockout: { blocked: 0, blocked_until: null } },
  );
  renderPage();
  fireEvent.click(await screen.findByText("End of Year Party"));
  fireEvent.click(screen.getByRole("button", { name: "Group Codes" }));

  const create = (await screen.findByText("Create group code")) as HTMLButtonElement;
  expect(create.disabled).toBe(true);
  expect(create.title).toMatch(/all 99/);

  expect(screen.queryByText(/99 codes per event in total/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Group code rules" }));
  expect(screen.getByText(/99 codes per event in total/)).toBeTruthy();
  expect(screen.getByText(/10 active codes per event at most/)).toBeTruthy();
});
