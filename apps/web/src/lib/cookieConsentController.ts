import { getAnalytics, startAnalytics } from "./posthog";

const COOKIE_CONSENT_KEY = "cookieConsent";

export type CookieConsentStatus = "accepted" | "declined" | null;

export function getCookieConsent(): CookieConsentStatus {
  const value = localStorage.getItem(COOKIE_CONSENT_KEY);
  if (value === "accepted" || value === "declined") {
    return value;
  }
  return null;
}

export function acceptCookies(): Promise<void> {
  localStorage.setItem(COOKIE_CONSENT_KEY, "accepted");
  return startAnalytics();
}

export function declineCookies(): void {
  localStorage.setItem(COOKIE_CONSENT_KEY, "declined");
  getAnalytics()?.opt_out_capturing();
}
