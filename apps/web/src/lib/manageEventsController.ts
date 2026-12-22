import { useEffect, useState } from "react";
import { api } from "./api";
import { PublicEvent } from "./eventsController";
import { prepareImageForUpload } from "./imageProcessing";

/** An event as the admin API returns it: the public fields plus two old columns. */
export type Event = PublicEvent & {
  /** Legacy DB columns; always cleared on save — account details are site-wide. */
  bank_account_name: string | null;
  bank_account_number: string | null;
};

/** What the admin form edits and saves: every public field but the id. */
export type EventFormData = Omit<PublicEvent, "id">;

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
