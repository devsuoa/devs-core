import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import EventsDashboard from "./EventsDashboard";
import { checkAdminAuthorization } from "../../lib/auth";
import { api, apiFileUrl } from "../../lib/api";

vi.mock("../../components/Header", () => ({ default: () => null }));
vi.mock("../../components/Footer", () => ({ default: () => null }));
vi.mock("../../lib/auth", () => ({ checkAdminAuthorization: vi.fn(), handleLogout: vi.fn() }));
vi.mock("../../lib/api", () => ({ api: vi.fn(), apiFileUrl: vi.fn() }));

const event = { id: "ev1", title: "Paid Hackathon", event_date: "2026-12-20" };
const rsvp = (id: string, email: string, hasProof: boolean) => ({
  id,
  created_at: "2026-12-01T00:00:00Z",
  event_id: "ev1",
  email,
  dietary_requirements: null,
  group_emails: [],
  rsvp_answers: {},
  present: false,
  payment_method: hasProof ? "bank_transfer" : "stripe",
  has_payment_proof: hasProof,
  event,
});

beforeEach(() => {
  vi.mocked(checkAdminAuthorization).mockResolvedValue(true);
  vi.mocked(api).mockImplementation(async (path: string) =>
    path.startsWith("/api/admin/rsvps?") || path === "/api/admin/rsvps"
      ? ({
          rsvps: [rsvp("r1", "kiri@example.test", true), rsvp("r2", "tane@example.test", false)],
          members: [
            {
              email: "kiri@example.test",
              first_name: "Kiri",
              last_name: "Example",
              student_id: 1,
              upi: "kexa001",
            },
            {
              email: "tane@example.test",
              first_name: "Tane",
              last_name: "Example",
              student_id: 2,
              upi: "texa002",
            },
          ],
        } as never)
      : (undefined as never),
  );
  vi.mocked(apiFileUrl).mockResolvedValue("blob:proof");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/admin/event-attendees"]}>
      <Routes>
        <Route path="/admin/login" element={<p>Login page</p>} />
        <Route path="/admin/event-attendees" element={<EventsDashboard />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function openEvent() {
  fireEvent.click(await screen.findByRole("button", { name: "Show attendees for Paid Hackathon" }));
}

test("signed-out people are sent to the login page", async () => {
  vi.mocked(checkAdminAuthorization).mockResolvedValue(false);
  renderPage();
  expect(await screen.findByText("Login page")).toBeTruthy();
  expect(api).not.toHaveBeenCalled();
});

test("attendees show, and ticking present saves it", async () => {
  renderPage();
  await openEvent();
  expect(screen.getAllByText("Kiri Example").length).toBeGreaterThan(0);

  // Mobile and desktop layouts both render in tests; either checkbox will do.
  fireEvent.click(
    screen.getAllByRole("checkbox", { name: "Toggle attendance for Tane Example" })[0],
  );
  expect(api).toHaveBeenCalledWith("/api/admin/rsvps/r2/present", {
    method: "PATCH",
    body: { present: true },
  });
});

test("only RSVPs with a bank transfer screenshot offer View proof", async () => {
  renderPage();
  await openEvent();

  // One RSVP has proof: one button per layout.
  const buttons = screen.getAllByRole("button", { name: "View proof" });
  expect(buttons).toHaveLength(2);

  fireEvent.click(buttons[0]);
  const img = await screen.findByRole("img", { name: /kiri@example.test/ });
  expect(img.getAttribute("src")).toBe("blob:proof");
  expect(apiFileUrl).toHaveBeenCalledWith("/api/admin/rsvps/r1/payment-proof");

  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:proof");
});
