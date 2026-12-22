import { getAnalytics, startAnalytics } from "./posthog";

const COOKIE_CONSENT_KEY = "cookieConsent";

export type CookieConsentStatus = "accepted" | "declined" | null;

/**
 * Get the current cookie consent status from localStorage.
 */
export function getCookieConsent(): CookieConsentStatus {
  const value = localStorage.getItem(COOKIE_CONSENT_KEY);
  if (value === "accepted" || value === "declined") {
    return value;
  }
  return null;
}

/**
 * Accept cookies: persist consent, then download and start PostHog.
 */
export function acceptCookies(): Promise<void> {
  localStorage.setItem(COOKIE_CONSENT_KEY, "accepted");
  return startAnalytics();
}

/**
 * Decline cookies: persist consent. PostHog never loads; if it already runs, it stops and deletes
 * what it stored.
 */
export function declineCookies(): void {
  localStorage.setItem(COOKIE_CONSENT_KEY, "declined");
  getAnalytics()?.opt_out_capturing();
}
