import { afterEach, describe, expect, test, vi } from "vitest";
import { ApiError } from "./api";
import {
  AlreadyRSVPedError,
  EventFullError,
  GroupRSVPDisabledError,
  GroupRSVPSizeExceededError,
  NotMemberError,
  rsvpToEvent,
  rsvpWithBankTransfer,
  startPaidEventCheckout,
} from "./eventsRSVPController";

afterEach(() => vi.unstubAllGlobals());

const payload = {
  eventId: "ev-1",
  leaderEmail: "  Kiri@Example.test ",
  dietaryRequirements: "",
  groupEmails: [" tane@example.test", "  "],
  answers: { level: "Some" },
};

/** Stubs fetch with one response and returns the mock, to inspect what was sent. */
function stubFetch(response: Response) {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function problem(status: number, code: string, detail = "Nope") {
  return Response.json({ status, code, detail }, { status });
}

test("a free RSVP posts the snake_case body the API expects", async () => {
  const fetchMock = stubFetch(new Response(null, { status: 201 }));

  await rsvpToEvent(payload);

  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/events/ev-1/rsvps");
  expect(init?.method).toBe("POST");
  expect(JSON.parse(init?.body as string)).toEqual({
    leader_email: "Kiri@Example.test",
    group_emails: ["tane@example.test"],
    dietary_requirements: null,
    answers: { level: "Some" },
  });
});

describe("API error codes become the errors the RSVP dialog shows", () => {
  test.each([
    ["not_a_member", 400, NotMemberError],
    ["already_rsvped", 409, AlreadyRSVPedError],
    ["not_enough_spots", 409, EventFullError],
    ["group_rsvp_disabled", 400, GroupRSVPDisabledError],
    ["group_too_large", 400, GroupRSVPSizeExceededError],
  ])("%s", async (code, status, errorClass) => {
    stubFetch(problem(status, code));
    await expect(rsvpToEvent(payload)).rejects.toBeInstanceOf(errorClass);
  });

  test("other codes keep the API's message", async () => {
    stubFetch(problem(400, "invalid_answers", "Please answer: Level"));
    const err = await rsvpToEvent(payload).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toBe("Please answer: Level");
  });
});

test("a bank transfer sends the RSVP and the screenshot in one multipart request", async () => {
  const fetchMock = stubFetch(new Response(null, { status: 201 }));
  const proof = new File(["png"], "proof.png", { type: "image/png" });

  await rsvpWithBankTransfer(payload, proof);

  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/events/ev-1/rsvps/bank-transfer");
  const form = init?.body as FormData;
  expect(form.get("proof")).toBeInstanceOf(File);
  const rsvp = form.get("rsvp") as Blob;
  expect(rsvp.type).toBe("application/json");
  expect(JSON.parse(await rsvp.text())).toMatchObject({ leader_email: "Kiri@Example.test" });
});

test("bank transfer errors are mapped too", async () => {
  stubFetch(problem(409, "already_rsvped"));
  const proof = new File(["png"], "proof.png", { type: "image/png" });
  await expect(rsvpWithBankTransfer(payload, proof)).rejects.toBeInstanceOf(AlreadyRSVPedError);
});

test("a card checkout sends the person to Stripe's checkout_url", async () => {
  stubFetch(Response.json({ checkout_url: "https://stripe.test/pay" }));
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign });

  await startPaidEventCheckout(payload);

  expect(assign).toHaveBeenCalledWith("https://stripe.test/pay");
});

test("a card checkout sends this browser's code, the same one every time", async () => {
  localStorage.clear();
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
    Response.json({ checkout_url: "https://stripe.test/pay" }),
  );
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("location", { ...window.location, assign: vi.fn() });

  await startPaidEventCheckout(payload);
  await startPaidEventCheckout(payload);

  const codes = fetchMock.mock.calls.map(
    ([, init]) => JSON.parse(String(init?.body)).checkout_code,
  );
  expect(codes[0]).toMatch(/^[0-9a-f-]{36}$/);
  expect(codes[1]).toBe(codes[0]);
});

test("a refused card checkout doesn't redirect", async () => {
  stubFetch(problem(409, "not_enough_spots"));
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign });

  await expect(startPaidEventCheckout(payload)).rejects.toBeInstanceOf(EventFullError);
  expect(assign).not.toHaveBeenCalled();
});
