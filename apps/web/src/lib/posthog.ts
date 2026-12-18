import posthog from "posthog-js";
import { beforeSend, FORMS, isAdminPage, scrub } from "./analyticsPrivacy";

const posthogKey = import.meta.env.VITE_PUBLIC_POSTHOG_KEY || "";
const posthogHost = import.meta.env.VITE_PUBLIC_POSTHOG_HOST || "";

const COOKIE_CONSENT_KEY = "cookieConsent";

let isInitialized = false;

if (posthogKey && posthogHost) {
  const apiHost = posthogHost.startsWith("http") ? posthogHost : `https://${posthogHost}`;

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
    loaded: () => {
      isInitialized = true;
      const consent = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (consent === "accepted") posthog.opt_in_capturing();
      else if (consent === "declined") posthog.opt_out_capturing();
      if (import.meta.env.DEV) {
        console.log("Analytics initialized");
      }
    },
  });
} else if (import.meta.env.DEV) {
  console.warn("Analytics not initialized.");
}

export { posthog, isInitialized };
