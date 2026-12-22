import { expect, test, vi } from "vitest";

test("PostHog downloads and stores nothing until Accept, and Decline removes it", async () => {
  vi.stubEnv("VITE_PUBLIC_POSTHOG_KEY", "test-key");
  vi.stubEnv("VITE_PUBLIC_POSTHOG_HOST", "http://127.0.0.1:9");
  const { getAnalytics } = await import("./posthog");
  const { acceptCookies, declineCookies } = await import("./cookieConsentController");
  const stored = () =>
    document.cookie.includes("ph_test-key") || localStorage.getItem("ph_test-key_posthog") !== null;

  expect(getAnalytics()).toBeNull();
  expect(stored()).toBe(false);
  await acceptCookies();
  expect(getAnalytics()).not.toBeNull();
  expect(stored()).toBe(true);
  declineCookies();
  expect(stored()).toBe(false);
});
