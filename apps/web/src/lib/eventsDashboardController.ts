import { useCallback, useEffect, useMemo, useState } from "react";
import { api, apiFileUrl } from "./api";
import { emailsFromStoredRsvp } from "./eventsRSVPController";

export type AttendeeRow = {
  rsvp_id: string;
  rsvp_created_at: string;

  event_id: string;
  event_title: string;
  event_date: string | null;

  /** Person for this row (one of the group_emails). */
  member_email: string;
  /** Submitter email for this RSVP; dietary_requirements apply to this person only. */
  rsvp_leader_email: string;
  member_first_name: string | null;
  member_last_name: string | null;
  member_student_id: number | null;
  member_upi: string | null;
  dietary_requirements: string | null;
  /** Full group for this RSVP (same on every expanded row). */
  group_emails: string[];
  rsvp_answers: Record<string, string | string[]>;
  /** One flag per RSVP: marking one person present marks their whole group. */
  present: boolean;
  /** "stripe", "bank_transfer", or null for free events. */
  payment_method: string | null;
  has_payment_proof: boolean;
};

type MemberProfile = {
  email: string;
  first_name: string | null;
  last_name: string | null;
  student_id: number | null;
  upi: string | null;
};

/** One RSVP as GET /api/admin/rsvps returns it. */
type ApiRsvp = {
  id: string;
  created_at: string;
  event_id: string;
  email: string;
  dietary_requirements: string | null;
  group_emails: unknown;
  rsvp_answers: unknown;
  present: boolean;
  payment_method: string | null;
  has_payment_proof: boolean;
  event: { id: string; title: string | null; event_date: string | null } | null;
};

function buildAttendeeRowsFromRsvp(
  raw: ApiRsvp,
  memberByEmail: Map<string, MemberProfile>,
): AttendeeRow[] {
  const leaderEmail = raw.email.trim().toLowerCase();
  const groupEmailsStored = Array.isArray(raw.group_emails) ? raw.group_emails.map(String) : [];
  const rsvp_answers =
    raw.rsvp_answers && typeof raw.rsvp_answers === "object" && !Array.isArray(raw.rsvp_answers)
      ? (raw.rsvp_answers as Record<string, string | string[]>)
      : {};

  return emailsFromStoredRsvp(raw.email, raw.group_emails).map((personEmail) => {
    const mem = memberByEmail.get(personEmail);
    return {
      rsvp_id: raw.id,
      rsvp_created_at: raw.created_at,
      event_id: raw.event_id,
      event_title: raw.event?.title ?? "(Unknown event)",
      event_date: raw.event?.event_date ?? null,

      member_email: personEmail,
      rsvp_leader_email: leaderEmail,
      member_first_name: mem?.first_name ?? null,
      member_last_name: mem?.last_name ?? null,
      member_student_id: mem?.student_id ?? null,
      member_upi: mem?.upi ?? null,
      dietary_requirements: personEmail === leaderEmail ? raw.dietary_requirements : null,
      group_emails: groupEmailsStored,
      rsvp_answers,
      present: raw.present,
      payment_method: raw.payment_method,
      has_payment_proof: raw.has_payment_proof,
    };
  });
}

export function formatNZDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-NZ", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function memberFullName(a: AttendeeRow): string {
  const first = (a.member_first_name ?? "").trim();
  const last = (a.member_last_name ?? "").trim();
  const full = `${first} ${last}`.trim();
  return full.length ? full : "—";
}

/** Attendees, optionally for one event. Waits until `enabled` (the admin check has passed). */
export function useEventAttendees(eventIdFilter: string | null, enabled: boolean) {
  const [rows, setRows] = useState<AttendeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = eventIdFilter ? `?event_id=${encodeURIComponent(eventIdFilter)}` : "";
      const data = await api<{ rsvps: ApiRsvp[]; members: MemberProfile[] }>(
        `/api/admin/rsvps${query}`,
      );
      const memberByEmail = new Map<string, MemberProfile>();
      for (const m of data.members) {
        memberByEmail.set(m.email.trim().toLowerCase(), m);
      }

      const seen = new Set<string>();
      const deduped: AttendeeRow[] = [];
      for (const raw of data.rsvps) {
        for (const r of buildAttendeeRowsFromRsvp(raw, memberByEmail)) {
          const key = `${r.event_id}::${r.member_email}`;
          if (seen.has(key)) continue;
          seen.add(key);
          deduped.push(r);
        }
      }
      setRows(deduped);
    } catch (err) {
      console.error("Event Attendees load failed:", err);
      setError("Couldn't load attendees. Refresh to try again.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [eventIdFilter]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const grouped = useMemo(() => {
    const map = new Map<
      string,
      {
        event_id: string;
        title: string;
        event_date: string | null;
        attendees: AttendeeRow[];
      }
    >();

    for (const r of rows) {
      if (!map.has(r.event_id)) {
        map.set(r.event_id, {
          event_id: r.event_id,
          title: r.event_title,
          event_date: r.event_date,
          attendees: [],
        });
      }
      map.get(r.event_id)!.attendees.push(r);
    }

    // Sort events by date desc (nulls last), then title
    const list = Array.from(map.values()).sort((a, b) => {
      const ad = a.event_date ? new Date(a.event_date).getTime() : -Infinity;
      const bd = b.event_date ? new Date(b.event_date).getTime() : -Infinity;
      if (ad !== bd) return bd - ad;
      return a.title.localeCompare(b.title);
    });

    // Sort attendees per event by name then email
    for (const e of list) {
      e.attendees.sort((x, y) => {
        const xn = memberFullName(x).toLowerCase();
        const yn = memberFullName(y).toLowerCase();
        if (xn !== yn) return xn.localeCompare(yn);
        return x.member_email.localeCompare(y.member_email);
      });
    }

    return list;
  }, [rows]);

  /** Sets present on every row of one RSVP (its whole group). */
  const setAttendeePresentLocal = (rsvpId: string, present: boolean) => {
    setRows((current) =>
      current.map((row) => (row.rsvp_id === rsvpId ? { ...row, present } : row)),
    );
  };

  return { grouped, loading, error, reload: load, setAttendeePresentLocal };
}

export async function updateAttendeePresentStatus(rsvpId: string, present: boolean) {
  await api(`/api/admin/rsvps/${encodeURIComponent(rsvpId)}/present`, {
    method: "PATCH",
    body: { present },
  });
}

/** The bank transfer screenshot for an RSVP, as a temporary object URL. Revoke it when done. */
export function fetchPaymentProofUrl(rsvpId: string): Promise<string> {
  return apiFileUrl(`/api/admin/rsvps/${encodeURIComponent(rsvpId)}/payment-proof`);
}

/**
 * One quoted CSV cell. Names and dietary needs are typed by the public, and Excel or Sheets run a
 * cell starting with = + - @ (or a tab or return before one) as a formula, so those get a leading '
 * that shows it as plain text.
 */
export function csvCell(value: unknown): string {
  const text = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadEventAttendeesCSV(
  eventTitle: string,
  eventDate: string | null,
  attendees: AttendeeRow[],
) {
  const headers = [
    "Event Name",
    "Event Date",
    "Member Name",
    "Member Email",
    "Student ID",
    "UPI",
    "Dietary Requirements",
    "Group Emails",
    "Present",
  ];

  const rows = attendees.map((a) => [
    eventTitle,
    eventDate ?? "",
    `${a.member_first_name ?? ""} ${a.member_last_name ?? ""}`.trim(),
    a.member_email,
    a.member_student_id ?? "",
    a.member_upi ?? "",
    a.dietary_requirements ?? "",
    a.group_emails.join("; "),
    a.present ? "Yes" : "No",
  ]);

  const csvContent = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `${eventTitle.replace(/[^a-z0-9]/gi, "_").toLowerCase()}_attendees.csv`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
