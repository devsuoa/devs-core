import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EventSection } from "./EventSection";
import { PublicEvent } from "../lib/eventsController";

vi.mock("../lib/imageCache", () => ({ getCachedImageUrl: vi.fn(async (url: string) => url) }));
// No animations in tests: cards appear and go at once.
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: { div: ({ children }: { children: React.ReactNode }) => <div>{children}</div> },
}));

const event = (n: number, tag: string | null = null) =>
  ({ id: `e${n}`, title: `Event ${n}`, tag, event_date: "2999-01-01" }) as PublicEvent;
const events = [1, 2, 3, 4, 5].map((n) => event(n, n % 2 ? "Social" : "Workshop"));
const renderCard = (e: PublicEvent) => <p>{e.title}</p>;
const shown = () => screen.queryAllByText(/^Event \d$/).map((el) => el.textContent);

beforeEach(() => vi.stubGlobal("innerWidth", 1280)); // desktop: 3 upcoming cards a page
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("shows a page of cards and moves to the next", async () => {
  render(<EventSection title="Upcoming Events" events={events} upcoming renderCard={renderCard} />);
  expect(shown()).toEqual(["Event 1", "Event 2", "Event 3"]);

  fireEvent.click(screen.getByLabelText("Next page"));
  await screen.findByText("Event 4");
  expect(shown()).toEqual(["Event 4", "Event 5"]);
});

test("the tag filter shows only that tag, from the first page", () => {
  render(<EventSection title="Upcoming Events" events={events} upcoming renderCard={renderCard} />);
  fireEvent.click(screen.getByRole("button", { name: "Workshop" }));
  expect(shown()).toEqual(["Event 2", "Event 4"]);
  fireEvent.click(screen.getByRole("button", { name: "All" }));
  expect(shown()).toEqual(["Event 1", "Event 2", "Event 3"]);
});

test("jumps to the page an event is on", () => {
  render(
    <EventSection
      title="Upcoming Events"
      events={events}
      upcoming
      jumpToId="e5"
      renderCard={renderCard}
    />,
  );
  expect(shown()).toEqual(["Event 4", "Event 5"]);
});

test("says when there are no events", () => {
  render(<EventSection title="Past Events" events={[]} upcoming={false} renderCard={renderCard} />);
  expect(screen.getByText("No past events.")).toBeTruthy();
});
