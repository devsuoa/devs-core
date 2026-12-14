import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import GenericRSVPDialog from "./GenericRSVPDialog";
import { GroupNotRegisteredError } from "../lib/eventsRSVPController";
import { ApiError } from "../lib/api";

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
    throw new ApiError(400, "invalid_group_code", "That group code isn't valid for this event.");
  });
  fireEvent.click(screen.getByText("confirm"));
  expect(await screen.findByText("That group code isn't valid for this event.")).toBeTruthy();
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
