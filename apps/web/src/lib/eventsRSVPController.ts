import { api, ApiError, jsonPart } from "./api";
import { supabase } from "./supabase";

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

export type RSVPAnswerValue = string | string[];
export type RSVPAnswers = Record<string, RSVPAnswerValue>;

export interface RSVPSubmissionPayload {
  eventId: string;
  leaderEmail: string;
  dietaryRequirements: string | null;
  groupEmails: string[];
  answers: RSVPAnswers;
  paymentMethod?: "bank_transfer";
  bankPaymentProofPath?: string | null;
}

type EventRSVPConfig = {
  max_attendees: number | null;
  group_rsvp_enabled: boolean;
  group_rsvp_max_emails: number | null;
};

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

function seatCountForGroup(raw: unknown): number {
  if (!Array.isArray(raw)) return 1;
  return Math.max(1, raw.length);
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

async function fetchEventRSVPConfig(eventId: string): Promise<EventRSVPConfig> {
  const { data, error } = await supabase
    .from("events")
    .select("max_attendees, group_rsvp_enabled, group_rsvp_max_emails")
    .eq("id", eventId)
    .single();

  if (error || !data) {
    throw error ?? new Error("Could not load event RSVP settings.");
  }

  return data;
}

async function isEventAtCapacity(
  eventId: string,
  requestedSeats: number,
  maxAttendees: number | null,
) {
  if (maxAttendees == null) return false;

  const { data, error } = await supabase
    .from("events_rsvp")
    .select("group_emails")
    .eq("event_id", eventId);

  if (error) {
    throw error;
  }

  const currentSeats = (data ?? []).reduce(
    (total, row) => total + seatCountForGroup(row.group_emails),
    0,
  );
  return currentSeats + requestedSeats > maxAttendees;
}

async function assertLeaderIsMember(leaderEmail: string) {
  const normalizedEmail = leaderEmail.trim().toLowerCase();
  const { data, error: memberError } = await supabase.functions.invoke("member-exists", {
    body: { email: normalizedEmail },
  });

  if (memberError) {
    throw memberError;
  }

  if (!data.exists) {
    throw new NotMemberError();
  }
}

async function assertLeaderHasNotRSVPed(eventId: string, leaderEmail: string) {
  const normalizedLeaderEmail = leaderEmail.trim().toLowerCase();
  const { data, error } = await supabase
    .from("events_rsvp")
    .select("id")
    .eq("event_id", eventId)
    .eq("email", normalizedLeaderEmail)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (data) {
    throw new AlreadyRSVPedError();
  }
}

async function validateRsvpRules(payload: RSVPSubmissionPayload, config: EventRSVPConfig) {
  const normalizedGroupEmails = normalizeEmails(payload.leaderEmail, payload.groupEmails);
  const requestedSeats = normalizedGroupEmails.length;

  if (!config.group_rsvp_enabled && requestedSeats > 1) {
    throw new GroupRSVPDisabledError();
  }

  if (
    config.group_rsvp_enabled &&
    config.group_rsvp_max_emails != null &&
    requestedSeats > config.group_rsvp_max_emails
  ) {
    throw new GroupRSVPSizeExceededError();
  }

  await assertLeaderIsMember(payload.leaderEmail);
  await assertLeaderHasNotRSVPed(payload.eventId, payload.leaderEmail);

  if (await isEventAtCapacity(payload.eventId, requestedSeats, config.max_attendees)) {
    throw new EventFullError();
  }
}

export async function assertCanSubmitRSVP(payload: RSVPSubmissionPayload) {
  const config = await fetchEventRSVPConfig(payload.eventId);
  await validateRsvpRules(payload, config);
}

export async function startPaidEventCheckout(payload: RSVPSubmissionPayload) {
  await assertCanSubmitRSVP(payload);

  const normalizedPayload: RSVPSubmissionPayload = {
    ...payload,
    leaderEmail: payload.leaderEmail.trim().toLowerCase(),
    groupEmails: normalizeEmails(payload.leaderEmail, payload.groupEmails),
    dietaryRequirements: payload.dietaryRequirements || null,
    answers: payload.answers ?? {},
  };

  const successUrl = `${window.location.origin}/events?rsvp_paid=1#${payload.eventId}`;
  const cancelUrl = `${window.location.origin}/events#${payload.eventId}`;
  const { data, error } = await supabase.functions.invoke("create-event-checkout-session", {
    body: {
      ...normalizedPayload,
      successUrl,
      cancelUrl,
    },
  });

  if (error) {
    throw error;
  }

  const checkoutUrl = data?.checkoutUrl as string | undefined;
  if (!checkoutUrl) {
    throw new Error("Could not create checkout session.");
  }

  window.location.assign(checkoutUrl);
}

export async function rsvpToEvent(payload: RSVPSubmissionPayload) {
  try {
    await api(`/api/events/${payload.eventId}/rsvps`, {
      method: "POST",
      body: {
        leader_email: payload.leaderEmail.trim(),
        group_emails: payload.groupEmails.map((email) => email.trim()).filter(Boolean),
        dietary_requirements: payload.dietaryRequirements || null,
        answers: payload.answers ?? {},
      },
    });
  } catch (err) {
    // Turn the API's error codes into the errors GenericRSVPDialog shows messages for.
    if (err instanceof ApiError) {
      switch (err.code) {
        case "not_a_member":
          throw new NotMemberError();
        case "already_rsvped":
          throw new AlreadyRSVPedError();
        case "not_enough_spots":
          throw new EventFullError();
        case "group_rsvp_disabled":
          throw new GroupRSVPDisabledError();
        case "group_too_large":
          throw new GroupRSVPSizeExceededError();
      }
    }
    // Anything else (e.g. invalid_answers) keeps the API's readable message.
    throw err;
  }
}

export async function rsvpWithBankTransfer(payload: RSVPSubmissionPayload, proof: File) {
  const rsvp = {
    leader_email: payload.leaderEmail.trim(),
    group_emails: payload.groupEmails.map((email) => email.trim()).filter(Boolean),
    dietary_requirements: payload.dietaryRequirements || null,
    answers: payload.answers ?? {},
  };

  const form = new FormData();
  form.append("rsvp", jsonPart(rsvp));
  form.append("proof", proof);

  try {
    await api(`/api/events/${payload.eventId}/rsvps/bank-transfer`, {
      method: "POST",
      form,
    });
  } catch (err) {
    if (err instanceof ApiError) {
      switch (err.code) {
        case "not_a_member":
          throw new NotMemberError();
        case "already_rsvped":
          throw new AlreadyRSVPedError();
        case "not_enough_spots":
          throw new EventFullError();
        case "group_rsvp_disabled":
          throw new GroupRSVPDisabledError();
        case "group_too_large":
          throw new GroupRSVPSizeExceededError();
      }
    }
    // Anything else (e.g. invalid_answers) keeps the API's readable message.
    throw err;
  }
}
