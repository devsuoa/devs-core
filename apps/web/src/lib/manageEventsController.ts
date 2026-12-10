import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { api } from "./api";
import { RSVPQuestion } from "./eventRsvpTypes";
import { prepareImageForUpload } from "./imageProcessing";

export interface Event {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  tag: string | null;
  event_date: string;
  event_time: string | null;
  location: string | null;
  register_url: string | null;
  is_active: boolean;
  max_attendees: number | null;
  group_rsvp_enabled: boolean;
  group_rsvp_max_emails: number | null;
  payment_enabled: boolean;
  charge_amount: number | null;
  bank_transfer_enabled: boolean;
  /** Legacy DB columns; always cleared on save — account details are site-wide. */
  bank_account_name: string | null;
  bank_account_number: string | null;
  rsvp_questions: RSVPQuestion[];
}

export interface EventFormData {
  title: string;
  description: string | null;
  image_url: string | null;
  tag: string | null;
  event_date: string;
  event_time: string | null;
  location: string | null;
  register_url: string | null;
  is_active: boolean;
  max_attendees: number | null;
  group_rsvp_enabled: boolean;
  group_rsvp_max_emails: number | null;
  payment_enabled: boolean;
  charge_amount: number | null;
  bank_transfer_enabled: boolean;
  rsvp_questions: RSVPQuestion[];
}

// The bank-transfer upload below is the public RSVP flow's (/events pod); it moves to the API with it.

/** Slug for storage path: events/payments/{slug}/... */
export function sanitizeEventTitleForStoragePath(title: string): string {
  const s = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s.slice(0, 80) || "event";
}

/**
 * Safe object key segment derived from email (e.g. `user_at_example.com.png`).
 * `@` and other reserved URL/path characters break Storage API requests if left in keys.
 */
export function sanitizeEmailForFilename(email: string): string {
  const s = email
    .trim()
    .toLowerCase()
    .replace(/@/g, "_at_")
    .replace(/[/\\?#%]/g, "_")
    .replace(/[^a-z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 180);
  return s || "payer";
}

/** Upload bank payment screenshot to bucket `event-payments` at events/payments/{slug}/{safe-email}.png */
export async function uploadBankPaymentProofScreenshot(
  eventTitle: string,
  file: File,
  payerEmail: string,
): Promise<string> {
  const slug = sanitizeEventTitleForStoragePath(eventTitle);
  const filename = `${sanitizeEmailForFilename(payerEmail)}.png`;
  const path = `events/payments/${slug}/${filename}`;
  const { error } = await supabase.storage.from("event-payments").upload(path, file, {
    upsert: true,
    contentType: file.type || "image/png",
  });
  if (error) throw error;
  return path;
}

/** Admin events, newest first. Loads once `enabled` (the admin check has passed). */
export const useEventsManagement = (enabled = true) => {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refreshes after a save keep the page on screen: only the first load shows `loading`.
  const fetchEvents = async () => {
    try {
      setEvents(await api<Event[]>("/api/admin/events"));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load events");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (enabled) fetchEvents();
  }, [enabled]);

  const addEvent = async (event: EventFormData): Promise<Event> => {
    const created = await api<Event>("/api/admin/events", { method: "POST", body: event });
    await fetchEvents();
    return created;
  };

  const editEvent = async (id: string, event: EventFormData) => {
    await api(`/api/admin/events/${encodeURIComponent(id)}`, { method: "PUT", body: event });
    await fetchEvents();
  };

  /** Deletes the event, its RSVPs, and its cover image. */
  const removeEvent = async (id: string) => {
    await api(`/api/admin/events/${encodeURIComponent(id)}`, { method: "DELETE" });
    await fetchEvents();
  };

  return {
    events,
    loading,
    error,
    addEvent,
    editEvent,
    removeEvent,
  };
};

export const uploadEventImage = async (file: File): Promise<string> => {
  const processed = await prepareImageForUpload(file);
  const form = new FormData();
  form.append("file", processed);
  const { url } = await api<{ url: string }>("/api/admin/uploads/event-image", {
    method: "POST",
    form,
  });
  return url;
};
