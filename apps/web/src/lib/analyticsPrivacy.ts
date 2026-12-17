import type { CaptureResult } from "posthog-js";

const EVENT_LINK = /\/events(?:\?[^#]*)?(#[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/i;

/**
 * Nothing inside these is tracked: no clicks, and a blank box in recordings. Popups hold the RSVP form,
 * and dropdown lists open outside the form they belong to.
 */
export const FORMS = ["form", "[role=dialog]", "[role=listbox]"];

/** Admin pages show members' details, so they're never recorded and clicks there aren't sent. */
export function isAdminPage(): boolean {
  return window.location.pathname.startsWith("/admin");
}

/**
 * Cuts the `?…` and `#…` off web addresses (reset links carry login tokens there) and hides emails.
 * An event's ID is kept: /events#<id> says which event was opened.
 */
export function scrub(value: unknown): unknown {
  if (typeof value === "string") {
    return value
      .replace(
        /(https?:\/\/[^\s"'\\?#]*)[?#][^\s"'\\]*/gi,
        (url, page: string) => page + (EVENT_LINK.exec(url)?.[1] ?? ""),
      )
      .replace(/[\w.+-]{1,64}@[\w-]+(\.[\w-]+)+/g, "[email]");
  }
  if (Array.isArray(value)) return value.map(scrub);
  if (value !== null && typeof value === "object" && !(value instanceof Date)) {
    // Keys too: heatmap data is keyed by page address.
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [scrub(k), scrub(v)]));
  }
  return value;
}

/** PostHog's `before_send`: the last step before any event leaves the browser. */
export function beforeSend(event: CaptureResult | null): CaptureResult | null {
  if (!event) return null;
  if (isAdminPage() && event.event !== "$pageview" && event.event !== "$pageleave") return null;
  // Recordings are compressed, so editing them would corrupt them. posthog.ts hides their text instead.
  if (event.event === "$snapshot") return event;
  return {
    ...event,
    properties: scrub(event.properties) as CaptureResult["properties"],
    $set: scrub(event.$set) as CaptureResult["$set"],
    $set_once: scrub(event.$set_once) as CaptureResult["$set_once"],
  };
}

/** Whether a field was filled in. Use this for choices and free text, where even the shape says a lot. */
export function filled(value: unknown): boolean {
  return String(value ?? "").trim() !== "";
}

/**
 * What a typed value looks like, without the value: "Kiri 12" is "* 99".
 * Letters become "*", not a letter, so beforeSend doesn't take the result for a real email.
 */
export function shape(value: unknown): string {
  if (!filled(value)) return "empty";
  return String(value)
    .replace(/[\p{L}\p{M}]+/gu, "*")
    .replace(/\p{N}/gu, "9")
    .slice(0, 40);
}

/** "valid", "empty", or the shape of what was typed, to show what's wrong: "kiri@example" is "*@*". */
export function emailStatus(value: string): string {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? "valid" : shape(value);
}
