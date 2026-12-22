import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import MarketingPortal from "./MarketingPortal";
import { checkAdminAuthorization } from "../../lib/auth";
import { api } from "../../lib/api";

vi.mock("../../components/Header", () => ({ default: () => null }));
vi.mock("../../components/Footer", () => ({ default: () => null }));
vi.mock("../../components/SiteToast", () => ({ showSiteToast: vi.fn() }));
vi.mock("../../lib/auth", () => ({ checkAdminAuthorization: vi.fn(), handleLogout: vi.fn() }));
vi.mock("../../lib/api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(checkAdminAuthorization).mockResolvedValue(true);
  vi.mocked(api).mockResolvedValue({ id: "r1", task_id: "t1" });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } });

test("an event request sends only the event's fields, then clears the form", async () => {
  render(
    <MemoryRouter>
      <MarketingPortal />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByLabelText("Event"));
  type("Name of the Event", "Hackathon");
  type("Date of Event", "2999-01-01");
  type("Start time", "18:00");
  type("End time", "20:30");
  type("Location of Event", "OGGB");
  type("Description of Event", "Build things");
  type("Description/Purpose of Marketing", "Get people there");
  fireEvent.click(screen.getByRole("button", { name: "Submit" }));

  await screen.findByText("Request submitted!");
  expect(api).toHaveBeenCalledWith("/api/admin/marketing-requests", {
    method: "POST",
    body: {
      post_type: "event",
      event_name: "Hackathon",
      event_date: "2999-01-01",
      event_time: "6:00pm - 8:30pm",
      event_location: "OGGB",
      event_description: "Build things",
      marketing_description: "Get people there",
      pre_written_captions: "",
    },
  });

  fireEvent.click(screen.getByRole("button", { name: "Submit another" }));
  expect(screen.queryByLabelText("Name of the Event", { exact: false })).toBeNull();
});
