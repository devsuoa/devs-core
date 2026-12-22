import { afterEach, expect, test, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { api } from "./api";
import { useEvents } from "./eventsController";

vi.mock("./api", () => ({ api: vi.fn() }));
afterEach(() => vi.useRealTimers());

const event = { id: "e1", title: "Hack night", event_date: "2099-01-01", is_active: true };

test("events are fetched once per 5 minutes, and a failed fetch isn't kept", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.mocked(api).mockRejectedValueOnce(new Error("offline"));
  const first = renderHook(() => useEvents());
  await waitFor(() => expect(first.result.current.error).toBe("offline"));

  vi.mocked(api).mockResolvedValue([event]);
  const second = renderHook(() => useEvents());
  await waitFor(() => expect(second.result.current.upcomingEvents).toHaveLength(1));
  expect(api).toHaveBeenCalledTimes(2);

  // Coming back within 5 minutes: no request, and no loading screen.
  vi.setSystemTime(Date.now() + 4 * 60 * 1000);
  const third = renderHook(() => useEvents());
  expect(third.result.current.loading).toBe(false);
  expect(third.result.current.upcomingEvents).toHaveLength(1);
  expect(api).toHaveBeenCalledTimes(2);

  vi.setSystemTime(Date.now() + 2 * 60 * 1000);
  renderHook(() => useEvents());
  expect(api).toHaveBeenCalledTimes(3);
});
