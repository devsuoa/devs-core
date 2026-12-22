import { ApiError } from "../../lib/api";
import { RSVPQuestion } from "../../lib/eventRsvpTypes";
import {
  AlreadyRSVPedError,
  EventFullError,
  GroupRSVPSizeExceededError,
  RSVPAnswers,
} from "../../lib/eventsRSVPController";

/**
 * The RSVP dialog's checks before it sends, and the messages for what the API refuses. These only
 * save a round trip: the API checks all of it again.
 */

/** The API refuses longer group lists, code or not. */
export const MAX_GROUP_EMAILS = 50;

/** The first required question left unanswered, if any. */
export function missingAnswer(
  questions: RSVPQuestion[],
  answers: RSVPAnswers,
): RSVPQuestion | undefined {
  return questions.find((question) => {
    if (!question.required) return false;
    const value = answers[question.id];
    if (question.type === "text") return !value || String(value).trim().length === 0;
    if (question.type === "single_select") {
      return typeof value !== "string" || value.trim().length === 0;
    }
    if (question.type === "multi_select") return !Array.isArray(value) || value.length === 0;
    return false;
  });
}

/** A short name for why an RSVP failed, for analytics. */
export function failureReason(err: unknown): string {
  let reason = "unknown";
  if (err instanceof AlreadyRSVPedError) {
    reason = "already_rsvped";
  } else if (err instanceof EventFullError) {
    reason = "event_full";
  } else if (err instanceof GroupRSVPSizeExceededError) {
    reason = "group_size_exceeded";
  } else if (err instanceof Error) {
    reason = err.name || "error";
  }
  return reason;
}

/** What to tell the person when an RSVP failed. */
export function failureMessage(reason: string, err: unknown): string {
  if (reason === "already_rsvped") {
    return "You have already RSVP'd to this event";
  } else if (reason === "event_full") {
    return "This event is full.";
  } else if (reason === "group_size_exceeded") {
    return "Your group exceeds the maximum allowed for this event.";
  } else if (err instanceof ApiError) {
    // The API's messages are written to be shown, e.g. "Each person can only be listed once."
    return err.emails?.length ? `${err.message} (${err.emails.join(", ")})` : err.message;
  } else {
    return "Something went wrong. Please try again.";
  }
}
