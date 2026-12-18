import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import GenericRSVPDialog from "./GenericRSVPDialog";
import { GroupNotRegisteredError } from "../lib/eventsRSVPController";
import { ApiError } from "../lib/api";
import { showSiteToast } from "./SiteToast";
import { posthog } from "../lib/posthog";
import { FORMS } from "../lib/analyticsPrivacy";

vi.mock("../lib/posthog", () => ({ posthog: { capture: vi.fn() } }));
vi.mock("./SiteToast", () => ({ showSiteToast: vi.fn() }));

beforeEach(() => {
  // jsdom has no matchMedia; the dialog uses it to pick how it can be dismissed.
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderDialog(onConfirm: (payload: unknown) => Promise<void>, groupMax: number | null = 2) {
  render(
    <GenericRSVPDialog
      open
      onClose={() => {}}
      groupRSVPEnabled
      groupRSVPMaxEmails={groupMax}
      rsvpQuestions={[]}
      onConfirm={onConfirm}
    />,
  );
  fireEvent.change(screen.getByLabelText(/email address/i), {
    target: { value: "lead@example.test" },
  });
}

test("lists group members who aren't registered, with a sign-up link to copy", async () => {
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  renderDialog(async () => {
    throw new GroupNotRegisteredError(["a@example.test", "b@example.test"]);
  });

  fireEvent.click(screen.getByText("confirm"));

  expect(await screen.findByText("a@example.test")).toBeTruthy();
  expect(screen.getByText("b@example.test")).toBeTruthy();
  fireEvent.click(screen.getByText("Copy invite link"));
  await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/join`));
  expect(await screen.findByText("Link copied!")).toBeTruthy();
});

test("shows the API's own message instead of a generic one", async () => {
  renderDialog(async () => {
    throw new ApiError(400, "invalid_group_code", "Wrong group code - 2 tries remaining");
  });
  fireEvent.click(screen.getByText("confirm"));
  expect(await screen.findByText("Wrong group code - 2 tries remaining")).toBeTruthy();
});

test("a blocked network gets a toast, not a message in the form", async () => {
  renderDialog(async () => {
    throw new ApiError(429, "code_locked", "Group RSVP's restricted - 12h remaining");
  });
  fireEvent.click(screen.getByText("confirm"));
  await vi.waitFor(() =>
    expect(showSiteToast).toHaveBeenCalledWith("Group RSVP's restricted - 12h remaining", {
      variant: "error",
    }),
  );
  expect(screen.queryByRole("alert")).toBeNull();
});

test("sends the group code, which lifts the group size limit in the form", async () => {
  const onConfirm = vi.fn(async () => {});
  renderDialog(onConfirm, 2);

  // A group of 2 counts the leader, so only 1 more email fits without a code.
  expect(screen.getByText(/up to 2 people, including you/)).toBeTruthy();
  fireEvent.click(screen.getByText("Add email"));
  expect((screen.getByText("Add email") as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/group code/i), { target: { value: " abc234 " } });
  expect((screen.getByText("Add email") as HTMLButtonElement).disabled).toBe(false);

  fireEvent.click(screen.getByText("confirm"));
  await vi.waitFor(() =>
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ groupCode: "abc234" })),
  );
});

test("emails added with a code stay visible after the code is cleared, so they can be removed", async () => {
  renderDialog(async () => {}, 2);
  fireEvent.change(screen.getByLabelText(/group code/i), { target: { value: "ABC234" } });
  fireEvent.click(screen.getByText("Add email"));
  fireEvent.click(screen.getByText("Add email"));
  fireEvent.click(screen.getByText("Add email"));
  expect(screen.getAllByPlaceholderText(/group attendee email/i)).toHaveLength(3);

  fireEvent.change(screen.getByLabelText(/group code/i), { target: { value: "" } });
  expect(screen.getAllByPlaceholderText(/group attendee email/i)).toHaveLength(3);
  expect((screen.getByText("Add email") as HTMLButtonElement).disabled).toBe(true);

  fireEvent.click(screen.getByText("Remove last"));
  fireEvent.click(screen.getByText("Remove last"));
  expect(screen.getAllByPlaceholderText(/group attendee email/i)).toHaveLength(1);
});

test("a failed RSVP tells analytics the form's structure, not what was typed", async () => {
  renderDialog(async () => {
    throw new ApiError(400, "invalid_input", "Some fields are invalid.", { leaderEmail: "bad" });
  });
  fireEvent.click(screen.getByText("Add email"));
  fireEvent.change(screen.getByPlaceholderText(/group attendee email/i), {
    target: { value: "friend@example.test" },
  });
  fireEvent.change(screen.getByLabelText(/dietary/i), { target: { value: "halal" } });
  fireEvent.click(screen.getByText("confirm"));
  expect(await screen.findByText("Some fields are invalid.")).toBeTruthy();
  expect(posthog.capture).toHaveBeenLastCalledWith("rsvp_failed", {
    error: "Some fields are invalid.",
    reason: "ApiError",
    invalidFields: ["leaderEmail"],
    leaderEmail: "valid",
    groupEmails: ["valid"],
    dietaryRequirements: true,
    answers: {},
  });
});

test("answer choices are hidden from analytics", () => {
  render(
    <GenericRSVPDialog
      open
      onClose={() => {}}
      groupRSVPEnabled={false}
      groupRSVPMaxEmails={null}
      rsvpQuestions={[
        { id: "q", prompt: "Diet?", type: "single_select", required: false, options: ["Halal"] },
      ]}
      onConfirm={async () => {}}
    />,
  );
  expect(screen.getByText("Halal").closest(FORMS.join())).toBeTruthy();
});

test("reopening during the confirmation shows a fresh form that the old timer doesn't close", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    const onClose = vi.fn();
    const props = {
      onClose,
      groupRSVPEnabled: false,
      groupRSVPMaxEmails: null,
      rsvpQuestions: [],
      onConfirm: async () => {},
    };
    const { rerender } = render(<GenericRSVPDialog open {...props} />);
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "lead@example.test" },
    });
    fireEvent.click(screen.getByText("confirm"));
    expect(await screen.findByText("Response submitted")).toBeTruthy();

    rerender(<GenericRSVPDialog open={false} {...props} />);
    rerender(<GenericRSVPDialog open {...props} />);
    expect(screen.queryByText("Response submitted")).toBeNull();
    expect((screen.getByLabelText(/email address/i) as HTMLInputElement).value).toBe("");

    vi.advanceTimersByTime(3000);
    expect(onClose).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
