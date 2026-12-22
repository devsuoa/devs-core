import { useEffect, useState } from "react";
import { api } from "./api";
import { RSVPQuestion } from "./eventRsvpTypes";

export interface PublicEvent {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  tag: string | null;
  event_date: string;
  event_time: string | null;
  location: string | null;
  register_url: string | null;
  max_attendees: number | null;
  group_rsvp_enabled: boolean;
  group_rsvp_max_emails: number | null;
  payment_enabled: boolean;
  charge_amount: number | null;
  bank_transfer_enabled: boolean;
  rsvp_questions: RSVPQuestion[];
  is_active: boolean;
}

export const formatEventDate = (dateStr: string) => {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) {
    return "Invalid date";
  }
  const day = date.getUTCDate();

  const suffix =
    day % 10 === 1 && day !== 11
      ? "st"
      : day % 10 === 2 && day !== 12
        ? "nd"
        : day % 10 === 3 && day !== 13
          ? "rd"
          : "th";

  const weekday = date.toLocaleDateString("en-NZ", {
    weekday: "long",
    timeZone: "UTC",
  });
  const month = date.toLocaleDateString("en-NZ", {
    month: "long",
    timeZone: "UTC",
  });

  return `${weekday} ${day}${suffix} ${month}`;
};

// Kept while the tab is open, so going back to /events doesn't fetch again. Reloading the page
// always fetches fresh events.
const CACHE_MS = 5 * 60 * 1000;
let cache: { at: number; request: Promise<PublicEvent[]>; data?: PublicEvent[] } | null = null;

const cachedEvents = () => (cache && Date.now() - cache.at < CACHE_MS ? cache : null);

function loadEvents(): Promise<PublicEvent[]> {
  const fresh = cachedEvents();
  if (fresh) return fresh.request;
  const entry: NonNullable<typeof cache> = {
    at: Date.now(),
    request: api<PublicEvent[]>("/api/events"),
  };
  entry.request.then(
    (data) => (entry.data = data),
    // A failed load isn't kept: the next visit tries again.
    () => cache === entry && (cache = null),
  );
  cache = entry;
  return entry.request;
}

export const useEvents = () => {
  const [events, setEvents] = useState<PublicEvent[]>(() => cachedEvents()?.data ?? []);
  const [loading, setLoading] = useState(() => !cachedEvents()?.data);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadEvents()
      .then((data) => active && setEvents(data))
      .catch((e) => active && setError(e instanceof Error ? e.message : "Couldn't load events."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const todayUTC = new Date();
  todayUTC.setUTCHours(0, 0, 0, 0);
  const upcomingEvents = events.filter((event) => {
    const eventDate = new Date(event.event_date);
    eventDate.setUTCHours(0, 0, 0, 0);
    return eventDate >= todayUTC && event.is_active;
  });
  const pastEvents = events.filter((event) => {
    const eventDate = new Date(event.event_date);
    eventDate.setUTCHours(0, 0, 0, 0);
    return eventDate < todayUTC;
  });

  return {
    upcomingEvents,
    pastEvents,
    loading,
    error,
    formatEventDate,
  };
};
