import { expect, test, vi } from "vitest";

test("PostHog stores nothing until Accept, and Decline removes it", async () => {
  vi.stubEnv("VITE_PUBLIC_POSTHOG_KEY", "test-key");
  vi.stubEnv("VITE_PUBLIC_POSTHOG_HOST", "http://127.0.0.1:9");
  const { posthog } = await import("./posthog");
  const stored = () =>
    document.cookie.includes("ph_test-key") || localStorage.getItem("ph_test-key_posthog") !== null;

  expect(stored()).toBe(false);
  posthog.opt_in_capturing();
  expect(stored()).toBe(true);
  posthog.opt_out_capturing();
  expect(stored()).toBe(false);
});
