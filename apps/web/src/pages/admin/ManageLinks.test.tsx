import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ManageLinks from "./ManageLinks";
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

const link = {
  id: "l1",
  title: "Join DEVS",
  url: "https://example.test/join",
  is_active: true,
  active_from: "2026-10-26T00:00:00+00:00",
  active_to: null,
  display_order: 0,
  is_spacer: false,
  custom_icon: null,
  created_at: "",
  updated_at: "",
};

beforeEach(() => {
  vi.mocked(checkAdminAuthorization).mockResolvedValue(true);
  vi.mocked(api).mockResolvedValue([link]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/admin/manage-links"]}>
      <Routes>
        <Route path="/admin/login" element={<p>Login page</p>} />
        <Route path="/admin/manage-links" element={<ManageLinks />} />
      </Routes>
    </MemoryRouter>,
  );
}

test("signed-out people are sent to the login page without loading links", async () => {
  vi.mocked(checkAdminAuthorization).mockResolvedValue(false);
  renderPage();
  expect(await screen.findByText("Login page")).toBeTruthy();
  expect(api).not.toHaveBeenCalled();
});

test("lists every link, and the edit form shows its saved date", async () => {
  renderPage();
  expect(await screen.findByText("All Links (1)")).toBeTruthy();
  expect(api).toHaveBeenCalledWith("/api/admin/links");
  fireEvent.click(screen.getByText("Edit"));
  expect((screen.getByLabelText("Active From (optional)") as HTMLInputElement).value).toBe(
    "2026-10-26",
  );
});

test("says so when links can't load", async () => {
  vi.mocked(api).mockRejectedValue(new ApiError(500, "internal_error", "Something went wrong."));
  renderPage();
  expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't load links/i);
});

test("delete asks first, and shows the API's message if it fails", async () => {
  renderPage();
  await screen.findByText("Join DEVS");
  fireEvent.click(screen.getByText("Delete"));
  const dialog = screen.getByRole("dialog", { name: "Delete link" });
  expect(api).not.toHaveBeenCalledWith("/api/admin/links/l1", { method: "DELETE" });

  vi.mocked(api).mockRejectedValueOnce(new ApiError(404, "not_found", "Link not found."));
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

  await vi.waitFor(() =>
    expect(showSiteToast).toHaveBeenCalledWith("Link not found.", { variant: "error" }),
  );
  expect(api).toHaveBeenCalledWith("/api/admin/links/l1", { method: "DELETE" });
});
