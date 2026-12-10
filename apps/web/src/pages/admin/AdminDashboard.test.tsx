import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AdminDashboard from "./AdminDashboard";
import MemberRegistry from "./MemberRegistry";
import { checkAdminAuthorization } from "../../lib/auth";
import { fetchMe } from "../../lib/api";
import { fetchMemberRegistry } from "../../lib/memberRegistryController";

vi.mock("../../components/Header", () => ({ default: () => null }));
vi.mock("../../components/Footer", () => ({ default: () => null }));
vi.mock("../../lib/auth", () => ({ checkAdminAuthorization: vi.fn(), handleLogout: vi.fn() }));
vi.mock("../../lib/api", () => ({ fetchMe: vi.fn() }));
vi.mock("../../lib/memberRegistryController", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchMemberRegistry: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(checkAdminAuthorization).mockResolvedValue(true);
  vi.mocked(fetchMe).mockResolvedValue({ is_superuser: false } as never);
  // Recharts measures its container; jsdom has no ResizeObserver.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin/login" element={<p>Login page</p>} />
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/members" element={<MemberRegistry />} />
      </Routes>
    </MemoryRouter>,
  );
}

test("signed-out people are sent to the login page", async () => {
  vi.mocked(checkAdminAuthorization).mockResolvedValue(false);
  renderAt("/admin/dashboard");
  expect(await screen.findByText("Login page")).toBeTruthy();
});

test("the dashboard links to every admin page, and superusers also get the audit log", async () => {
  vi.mocked(fetchMe).mockResolvedValue({ is_superuser: true } as never);
  renderAt("/admin/dashboard");
  await screen.findByRole("link", { name: "Audit Log" });

  const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
  expect(hrefs.sort()).toEqual(
    [
      "/admin/audit-log",
      "/admin/event-attendees",
      "/admin/event-todo",
      "/admin/manage-events",
      "/admin/manage-links",
      "/admin/marketing-request",
      "/admin/members",
      "/admin/tasks",
    ].sort(),
  );
});

test("the member list shows members and their degrees", async () => {
  vi.mocked(fetchMemberRegistry).mockResolvedValue([
    {
      student_id: 1,
      first_name: "Kiri",
      last_name: "Example",
      email: "kiri@example.test",
      university: "UOA",
      university_year: 2,
      gender: "female",
      created_at: "2026-12-01T00:00:00Z",
      degrees: ["Bachelor of Science"],
      majors: ["Computer Science"],
    },
  ]);
  renderAt("/admin/members");
  expect(await screen.findByText("Total Members: 1")).toBeTruthy();
  expect(screen.getByText("kiri@example.test")).toBeTruthy();
  expect(screen.getByText("Bachelor of Science")).toBeTruthy();
});

test("the member list says so when it can't load", async () => {
  vi.mocked(fetchMemberRegistry).mockRejectedValue(new Error("500"));
  renderAt("/admin/members");
  expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't load members/i);
});
