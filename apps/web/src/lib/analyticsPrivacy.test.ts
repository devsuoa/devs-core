import { afterEach, expect, test } from "vitest";
import type { CaptureResult } from "posthog-js";
import { beforeSend, emailStatus, filled, shape } from "./analyticsPrivacy";

const RESET = "https://devs.test/admin/reset-password";
const LINK = `${RESET}?x=1#access_token=secret&refresh_token=secret`;

function event(name: string, properties: Record<string, unknown>): CaptureResult {
  return { uuid: "1", event: name, properties };
}

afterEach(() => window.history.replaceState(null, "", "/"));

test("login tokens in a reset link never leave the browser", () => {
  window.history.replaceState(null, "", "/admin/reset-password");
  const sent = beforeSend({
    ...event("$pageview", { $current_url: LINK, data: { [LINK]: [1] } }),
    $set_once: { $initial_current_url: LINK },
  });
  expect(sent?.properties).toEqual({ $current_url: RESET, data: { [RESET]: [1] } });
  expect(sent?.$set_once).toEqual({ $initial_current_url: RESET });
});

test("an event link keeps its event ID, and nothing else does", () => {
  const id = "#3f2b8c1e-0a4d-4c8e-9b7a-1d2e3f4a5b6c";
  const url = (u: string) => beforeSend(event("$pageview", { u }))?.properties.u;
  expect(url(`https://devs.test/events${id}`)).toBe(`https://devs.test/events${id}`);
  expect(url(`https://devs.test/events?rsvp_paid=1${id}`)).toBe(`https://devs.test/events${id}`);
  expect(url("https://devs.test/events#access_token=secret")).toBe("https://devs.test/events");
  expect(url(`https://devs.test/about${id}`)).toBe("https://devs.test/about");
});

test("emails are hidden, and other text is left alone", () => {
  const sent = beforeSend(
    event("$autocapture", {
      $elements_chain: 'a:href="mailto:kiri@example.test"text="Join"',
      url: "https://www.tiktok.com/@devs.uoa",
      position: 2,
    }),
  );
  expect(sent?.properties).toEqual({
    $elements_chain: 'a:href="mailto:[email]"text="Join"',
    url: "https://www.tiktok.com/@devs.uoa",
    position: 2,
  });
});

test("admin pages only send page views", () => {
  window.history.replaceState(null, "", "/admin/members");
  expect(beforeSend(event("$autocapture", { $el_text: "Kiri Example" }))).toBeNull();
  expect(beforeSend(event("$snapshot", {}))).toBeNull();
  expect(beforeSend(event("$pageview", {}))).not.toBeNull();
});

test("form values are sent as a shape, or just as filled in or not", () => {
  expect(shape(" Māia O'Neil")).toBe(" * *'*");
  expect(shape(900000001)).toBe("999999999");
  expect(shape(null)).toBe("empty");
  expect([filled("vegan"), filled(["a"]), filled([]), filled("  "), filled(undefined)]).toEqual([
    true,
    true,
    false,
    false,
    false,
  ]);
});

test("emails are only sent as valid or not, with the shape of a bad one", () => {
  expect(emailStatus(" kiri12@example.test ")).toBe("valid");
  expect(emailStatus("")).toBe("empty");
  expect(emailStatus("kiri example.test")).toBe("* *.*");
  const email = emailStatus("kiri12@example");
  expect(email).toBe("*99@*");
  expect(beforeSend(event("signup_failed", { email }))?.properties).toEqual({ email });
});
