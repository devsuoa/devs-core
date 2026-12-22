import { api, ApiError, jsonPart } from "./api";

export class NotMemberError extends Error {
  constructor() {
    super("User is not a member");
    this.name = "NotMemberError";
  }
}

export class AlreadyRSVPedError extends Error {
  constructor() {
    super("User has already RSVP'd to this event");
    this.name = "AlreadyRSVPedError";
  }
}

export class EventFullError extends Error {
  constructor() {
    super("This event is already full.");
    this.name = "EventFullError";
  }
}

export class GroupRSVPDisabledError extends Error {
  constructor() {
    super("Group RSVP is not enabled for this event.");
    this.name = "GroupRSVPDisabledError";
  }
}

export class GroupRSVPSizeExceededError extends Error {
  constructor() {
    super("The submitted group size exceeds this event's group RSVP limit.");
    this.name = "GroupRSVPSizeExceededError";
  }
}

/** People in the group who aren't DEVS members yet (and no group code was used). */
export class GroupNotRegisteredError extends Error {
  constructor(public emails: string[]) {
    super("Some people in your group aren't registered with DEVS yet.");
    this.name = "GroupNotRegisteredError";
  }
}

export type RSVPAnswerValue = string | string[];
export type RSVPAnswers = Record<string, RSVPAnswerValue>;

export interface RSVPSubmissionPayload {
  eventId: string;
  leaderEmail: string;
  dietaryRequirements: string | null;
  groupEmails: string[];
  answers: RSVPAnswers;
  /** A group code from the DEVS team, if they have one. */
  groupCode?: string;
}

function normalizeEmails(leaderEmail: string, groupEmails: string[]): string[] {
  const cleaned = [leaderEmail, ...groupEmails]
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  const deduped = Array.from(new Set(cleaned));
  return deduped.length ? deduped : [leaderEmail.trim().toLowerCase()];
}

/** Seats for pricing: 1 when group RSVP is off; deduped leader + group emails when on. */
export function attendeeSeatCount(
  leaderEmail: string,
  groupEmails: string[],
  groupRSVPEnabled: boolean,
): number {
  if (!groupRSVPEnabled) return 1;
  return normalizeEmails(leaderEmail, groupEmails).length;
}

/**
 * All attendee emails for a stored RSVP row (leader + group, deduped as persisted).
 * Use this when expanding RSVPs to per-person rows in dashboards.
 */
export function emailsFromStoredRsvp(leaderEmail: string, groupEmails: unknown): string[] {
  if (Array.isArray(groupEmails) && groupEmails.length > 0) {
    const deduped = Array.from(
      new Set(groupEmails.map((e) => String(e).trim().toLowerCase()).filter(Boolean)),
    );
    return deduped.length ? deduped : [leaderEmail.trim().toLowerCase()];
  }
  return [leaderEmail.trim().toLowerCase()];
}

/** The RSVP as the API expects it: snake_case keys, trimmed emails. */
function toRequestBody(payload: RSVPSubmissionPayload) {
  return {
    leader_email: payload.leaderEmail.trim(),
    group_emails: payload.groupEmails.map((email) => email.trim()).filter(Boolean),
    dietary_requirements: payload.dietaryRequirements || null,
    answers: payload.answers ?? {},
    group_code: payload.groupCode?.trim() || undefined,
  };
}

/** Turns the API's error codes into the errors GenericRSVPDialog shows messages for. */
function toRSVPError(err: unknown): unknown {
  if (err instanceof ApiError) {
    switch (err.code) {
      case "not_a_member":
        return new NotMemberError();
      case "already_rsvped":
        return new AlreadyRSVPedError();
      case "not_enough_spots":
        return new EventFullError();
      case "group_rsvp_disabled":
        return new GroupRSVPDisabledError();
      case "group_too_large":
        return new GroupRSVPSizeExceededError();
      case "not_members":
        return new GroupNotRegisteredError(err.emails ?? []);
    }
  }
  // Anything else (invalid_answers, duplicate_emails, invalid_group_code...) keeps the API's
  // readable message, and its emails if it lists any.
  return err;
}

/** Free events. */
export async function rsvpToEvent(payload: RSVPSubmissionPayload) {
  try {
    await api(`/api/events/${payload.eventId}/rsvps`, {
      method: "POST",
      body: toRequestBody(payload),
    });
  } catch (err) {
    throw toRSVPError(err);
  }
}

/** Paid events, paid by bank transfer: the RSVP and the payment screenshot in one request. */
export async function rsvpWithBankTransfer(payload: RSVPSubmissionPayload, proof: File) {
  const form = new FormData();
  form.append("rsvp", jsonPart(toRequestBody(payload)));
  form.append("proof", proof);

  try {
    await api(`/api/events/${payload.eventId}/rsvps/bank-transfer`, {
      method: "POST",
      form,
    });
  } catch (err) {
    throw toRSVPError(err);
  }
}

const CHECKOUT_CODE_KEY = "devs-checkout-code";

/**
 * A random code this browser keeps and sends with each card checkout. Starting again only cancels
 * an open checkout that came from the same browser, so nobody else can cancel it with just the
 * person's email. Kept in localStorage, so other tabs share it. Essential: it's never used for
 * tracking.
 */
export function browserCheckoutCode(): string | undefined {
  try {
    let code = localStorage.getItem(CHECKOUT_CODE_KEY);
    if (!code) {
      code = crypto.randomUUID();
      localStorage.setItem(CHECKOUT_CODE_KEY, code);
    }
    return code;
  } catch {
    // Storage blocked (some private modes): the checkout still works, it just can't replace an
    // open one, so the person finishes that or waits for it to expire.
    return undefined;
  }
}

/**
 * Paid events, paid by card: sends the person to Stripe. The RSVP is saved once Stripe tells the
 * API the payment went through, and Stripe sends them back to /events?rsvp_paid=1.
 */
export async function startPaidEventCheckout(payload: RSVPSubmissionPayload) {
  let checkoutUrl: string;
  try {
    ({ checkout_url: checkoutUrl } = await api<{ checkout_url: string }>(
      `/api/events/${payload.eventId}/rsvps/checkout`,
      { method: "POST", body: { ...toRequestBody(payload), checkout_code: browserCheckoutCode() } },
    ));
  } catch (err) {
    throw toRSVPError(err);
  }

  window.location.assign(checkoutUrl);
}
