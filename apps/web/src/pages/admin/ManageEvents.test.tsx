import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
  await screen.findByText("End of Year Party");
  fireEvent.click(screen.getByText("Edit"));

  vi.mocked(api).mockRejectedValueOnce(
    new ApiError(400, "charge_required", "Set the price for a paid event."),
  );
  fireEvent.click(screen.getByText("Update Event"));

  await vi.waitFor(() =>
    expect(showSiteToast).toHaveBeenCalledWith("Set the price for a paid event.", {
      variant: "error",
    }),
  );
  expect(screen.getByText("Edit Event")).toBeTruthy();
});
