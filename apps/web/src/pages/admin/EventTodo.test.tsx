import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import EventTodo from "./EventTodo";
import { checkAdminAuthorization } from "../../lib/auth";
import { api, ApiError } from "../../lib/api";

vi.mock("../../components/Header", () => ({ default: () => null }));
vi.mock("../../components/Footer", () => ({ default: () => null }));
vi.mock("../../components/BinaryBackground", () => ({ default: () => null }));
vi.mock("../../components/SiteToast", () => ({ showSiteToast: vi.fn() }));
// The real card belongs to the public events page; flipping it is what opens an event here.
vi.mock("../../components/EventsCard", () => ({
  default: (p: { title: string; onFlipChange: (flipped: boolean) => void }) => (
    <button onClick={() => p.onFlipChange(true)}>{p.title}</button>
  ),
}));
vi.mock("../../lib/auth", () => ({ checkAdminAuthorization: vi.fn(), handleLogout: vi.fn() }));
vi.mock("../../lib/api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: vi.fn(),
}));

const event = {
  id: "e1",
  title: "Hackathon",
  description: null,
  image_url: null,
  tag: null,
  event_date: "2999-01-01",
  event_time: null,
  location: null,
  register_url: null,
  is_active: true,
  max_attendees: null,
  group_rsvp_enabled: false,
  group_rsvp_max_emails: null,
  payment_enabled: false,
  charge_amount: null,
  bank_transfer_enabled: false,
  rsvp_questions: [],
};

const todo = {
  id: "t1",
  event_id: "e1",
  label: "Catering ordered",
  completed: false,
  is_default: true,
  order: 0,
  item_notes: "",
  created_at: "2026-12-01T00:00:00Z",
};

function apiByPath(path: string) {
  if (path === "/api/admin/events") return Promise.resolve([event]);
  if (path.endsWith("/todos")) return Promise.resolve([todo]);
  if (path.endsWith("/doc-links")) return Promise.resolve([]);
  return Promise.resolve(undefined); // no event note yet
}

beforeEach(() => {
  vi.mocked(checkAdminAuthorization).mockResolvedValue(true);
  vi.mocked(api).mockImplementation(apiByPath as typeof api);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/admin/event-todo"]}>
      <Routes>
        <Route path="/admin/login" element={<p>Login page</p>} />
        <Route path="/admin/event-todo" element={<EventTodo />} />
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

test("picking an event shows its to-dos", async () => {
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "Hackathon" }));
  expect(await screen.findByText("Catering ordered")).toBeTruthy();
  expect(api).toHaveBeenCalledWith("/api/admin/events/e1/todos");
});

test("says so when events can't load", async () => {
  vi.mocked(api).mockRejectedValue(new ApiError(500, "internal_error", "Something went wrong."));
  renderPage();
  expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't load events/i);
});

test("says so when an event's to-dos can't load", async () => {
  vi.mocked(api).mockImplementation(((path: string) =>
    path.endsWith("/todos")
      ? Promise.reject(new ApiError(500, "internal_error", "x"))
      : apiByPath(path)) as typeof api);
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "Hackathon" }));
  expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't load this event/i);
});
