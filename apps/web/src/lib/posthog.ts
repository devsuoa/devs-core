import type { PostHog } from "posthog-js";
import { beforeSend, FORMS, isAdminPage, scrub } from "./analyticsPrivacy";

const posthogKey = import.meta.env.VITE_PUBLIC_POSTHOG_KEY || "";
const posthogHost = import.meta.env.VITE_PUBLIC_POSTHOG_HOST || "";

const COOKIE_CONSENT_KEY = "cookieConsent";

/** Fired on `window` once PostHog is running, for events that shouldn't be lost if it starts late. */
export const ANALYTICS_STARTED = "analytics-started";

let client: PostHog | null = null;
let starting: Promise<void> | null = null;

/** PostHog once it is running (after Accept), otherwise null. */
export const getAnalytics = () => client;

/** Sends an event if analytics is running; before Accept it does nothing. */
export const capture: PostHog["capture"] = (...args) => client?.capture(...args);

/**
 * Downloads and starts PostHog. Called only after Accept, so visitors who decline or never choose
 * don't download it at all (it is about half of the site's first download).
 */
export function startAnalytics(): Promise<void> {
  if (!posthogKey || !posthogHost) {
    if (import.meta.env.DEV) console.warn("Analytics not initialized.");
    return Promise.resolve();
  }
  const apiHost = posthogHost.startsWith("http") ? posthogHost : `https://${posthogHost}`;
  starting ??= import("posthog-js").then(({ default: posthog }) => {
    posthog.init(posthogKey, {
      api_host: apiHost,
      ui_host: apiHost,
      cross_subdomain_cookie: false,
      persistence: "localStorage+cookie",
      opt_out_capturing_by_default: true,
      // Store nothing (no cookie) until Accept; Decline removes what was stored.
      opt_out_persistence_by_default: true,
      before_send: beforeSend,
      // Not used, and these requests carry the first address seen without going through beforeSend.
      advanced_disable_feature_flags: true,
      autocapture: { css_selector_ignorelist: FORMS },
      rageclick: { css_selector_ignorelist: FORMS },
      // Heatmaps store where every click landed and can't skip forms.
      capture_heatmaps: false,
      // Public pages only (App.tsx updates this as the page changes), with all text hidden.
      disable_session_recording: isAdminPage(),
      enable_recording_console_log: false,
      session_recording: {
        maskAllInputs: true,
        // Never record request/response bodies or headers (form data), whatever the dashboard says.
        recordBody: false,
        recordHeaders: false,
        maskTextSelector: "*",
        blockSelector: FORMS.join(),
        maskCapturedNetworkRequestFn: (request) => ({
          ...request,
          name: scrub(request.name) as string,
        }),
      },
    });
    posthog.opt_in_capturing();
    client = posthog;
    window.dispatchEvent(new Event(ANALYTICS_STARTED));
  });
  return starting;
}

/** Resolves once analytics is running for a visitor who accepted before, or at once for anyone else. */
export const analyticsReady =
  localStorage.getItem(COOKIE_CONSENT_KEY) === "accepted" ? startAnalytics() : Promise.resolve();
