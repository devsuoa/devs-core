import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import Signup from "./Signup";
import { ApiError } from "../lib/api";
import { posthog } from "../lib/posthog";
import { FORMS } from "../lib/analyticsPrivacy";
import { submitSignupForm } from "../lib/signupController";
import { showSiteToast } from "../components/SiteToast";
import { setNeedSignupIntent } from "../lib/eventRsvpMemberFlowStorage";

vi.mock("../components/Header", () => ({ default: () => null }));
vi.mock("../components/Footer", () => ({ default: () => null }));
vi.mock("../components/BinaryBackground", () => ({ default: () => null }));
vi.mock("../components/SocialLinks", () => ({ SocialLinks: () => null }));
vi.mock("../components/SiteToast", () => ({ showSiteToast: vi.fn() }));
vi.mock("../lib/posthog", () => ({ posthog: { capture: vi.fn() } }));
vi.mock("../lib/featureFlags", () => ({ isFeatureEnabled: () => true }));
vi.mock("../lib/signupController", () => ({ submitSignupForm: vi.fn() }));
vi.mock("../lib/degreeData", () => ({
  fetchDegrees: vi.fn(async () => [{ id: "bsc", name: "Bachelor of Science" }]),
  fetchMajorsForDegree: vi.fn(async () => [{ id: "cs", name: "Computer Science" }]),
}));

function Events() {
  const { hash } = useLocation();
  return <p>events page {hash}</p>;
}

function renderJoin() {
  render(
    <MemoryRouter initialEntries={["/join"]}>
      <Routes>
        <Route path="/join" element={<Signup />} />
        <Route path="/events" element={<Events />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function pick(input: HTMLElement, option: string) {
  fireEvent.mouseDown(input);
  const choice = await screen.findByRole("option", { name: option });
  // The list opens outside the form, so analytics needs its own rule to skip it.
  expect(choice.closest(FORMS.join())).toBeTruthy();
  fireEvent.click(choice);
}

async function fillForm() {
  fireEvent.change(screen.getByLabelText(/first name/), { target: { value: "Kiri" } });
  fireEvent.change(screen.getByLabelText(/last name/), { target: { value: "Example" } });
  fireEvent.change(screen.getByLabelText(/email/), { target: { value: "kiri@example.test" } });
  fireEvent.click(screen.getByText("FEMALE"));
  fireEvent.mouseDown(screen.getByText("--Please-select-an-option"));
  fireEvent.mouseDown(screen.getByText("UOA"));
  fireEvent.change(screen.getByLabelText(/student-id/), { target: { value: "900000001" } });
  fireEvent.mouseDown(screen.getByText("--Year--"));
  fireEvent.mouseDown(screen.getByText("2nd"));
  await pick(screen.getByLabelText("degree"), "Bachelor of Science");
  await pick(screen.getByLabelText("major"), "Computer Science");
}

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test("someone who came from an RSVP goes back to that event after joining", async () => {
  setNeedSignupIntent("event-1", "kiri@example.test");
  vi.mocked(submitSignupForm).mockResolvedValue(undefined);
  renderJoin();

  expect(screen.getByLabelText(/email/)).toHaveProperty("value", "kiri@example.test");
  await fillForm();
  fireEvent.click(screen.getByRole("button", { name: "SUBMIT" }));

  expect(await screen.findByText("events page #event-1")).toBeTruthy();
  expect(submitSignupForm).toHaveBeenCalledWith(
    expect.objectContaining({
      email: "kiri@example.test",
      gender: "female",
      university: "UOA",
      universityYear: 2,
      studentId: 900000001,
      degreeBlocks: [
        {
          degree: { id: "bsc", name: "Bachelor of Science" },
          majors: [{ id: "cs", name: "Computer Science" }],
        },
      ],
    }),
  );
});

test("signing up twice says you're already signed up", async () => {
  vi.mocked(submitSignupForm).mockRejectedValue(
    new ApiError(409, "already_member", "You're already signed up!"),
  );
  renderJoin();

  await fillForm();
  fireEvent.click(screen.getByRole("button", { name: "SUBMIT" }));

  await waitFor(() =>
    expect(showSiteToast).toHaveBeenCalledWith("You're already signed up!", { variant: "error" }),
  );
  expect(screen.queryByText("YOU'RE SIGNED UP!")).toBeNull();
  const sent = JSON.stringify(vi.mocked(posthog.capture).mock.calls);
  expect(sent).toContain('"email":"valid","studentId":true');
  expect(sent).not.toMatch(/kiri|900000001|female/i);
  for (const choice of ["FEMALE", "UOA", "2nd"])
    expect(screen.getByText(choice).closest(FORMS.join())).toBeTruthy();
});
