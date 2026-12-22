import { describe, expect, it } from "vitest";
import { ApiError } from "../../lib/api";
import { RSVPQuestion } from "../../lib/eventRsvpTypes";
import { AlreadyRSVPedError, EventFullError } from "../../lib/eventsRSVPController";
import { failureMessage, failureReason, missingAnswer } from "./rsvpChecks";

const question = (id: string, type: RSVPQuestion["type"], required = true): RSVPQuestion => ({
  id,
  prompt: id,
  type,
  required,
  options: ["a", "b"],
});

describe("missingAnswer", () => {
  const questions = [
    question("optional", "text", false),
    question("name", "text"),
    question("pick", "single_select"),
    question("many", "multi_select"),
  ];

  it("finds the first required question left blank", () => {
    expect(missingAnswer(questions, {})?.id).toBe("name");
    expect(missingAnswer(questions, { name: "  " })?.id).toBe("name");
    expect(missingAnswer(questions, { name: "Sam" })?.id).toBe("pick");
    expect(missingAnswer(questions, { name: "Sam", pick: "a", many: [] })?.id).toBe("many");
  });

  it("is happy when every required question is answered", () => {
    expect(missingAnswer(questions, { name: "Sam", pick: "a", many: ["b"] })).toBeUndefined();
  });
});

describe("failure messages", () => {
  it("names known refusals", () => {
    expect(failureMessage(failureReason(new AlreadyRSVPedError()), null)).toBe(
      "You have already RSVP'd to this event",
    );
    expect(failureMessage(failureReason(new EventFullError()), null)).toBe("This event is full.");
  });

  it("shows the API's own message, with the emails it is about", () => {
    const err = new ApiError(400, "duplicate_emails", "Each person can only be listed once.", {}, [
      "a@x.com",
    ]);
    expect(failureMessage(failureReason(err), err)).toBe(
      "Each person can only be listed once. (a@x.com)",
    );
  });

  it("falls back to a generic message", () => {
    expect(failureMessage(failureReason("boom"), "boom")).toBe(
      "Something went wrong. Please try again.",
    );
  });
});
