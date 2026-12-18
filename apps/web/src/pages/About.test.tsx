import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import About from "./About";
import { isFeatureEnabled } from "../lib/featureFlags";
import { initAboutHorizontalScroll } from "../lib/aboutController";

vi.mock("../components/Header", () => ({ default: () => null }));
vi.mock("../components/Footer", () => ({ default: () => null }));
vi.mock("../components/BinaryBackground", () => ({ default: () => null }));
vi.mock("../lib/featureFlags", () => ({ isFeatureEnabled: vi.fn(() => true) }));
vi.mock("../lib/aboutController", () => ({ initAboutHorizontalScroll: vi.fn() }));
vi.mock("../lib/eventsController", () => ({
  useEvents: () => ({ upcomingEvents: [], pastEvents: [], loading: false, error: null }),
}));

let media: Record<string, boolean>;

beforeEach(() => {
  media = {};
  window.matchMedia = vi.fn((query: string) => ({
    matches: media[query] ?? false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderAbout() {
  return render(
    <MemoryRouter initialEntries={["/about"]}>
      <Routes>
        <Route path="/about" element={<About />} />
        <Route path="/404" element={<p>Not found</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

test("shows every section, the sponsor strip and its links", () => {
  renderAbout();
  expect(screen.getByRole("heading", { level: 1, name: "About Us" })).toBeTruthy();
  for (const name of [
    /Glimpse Into DEVS/,
    /Our Sponsors/,
    "Why Join Us?",
    "DEVA",
    /Ready to start/,
  ]) {
    expect(screen.getByRole("heading", { name })).toBeTruthy();
  }
  expect(screen.getByAltText("Atlassian")).toBeTruthy();
  const links = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
  expect(links.filter((href) => href?.startsWith("/"))).toEqual([
    "/events",
    "/sponsors",
    "/team",
    "/join",
  ]);
  // This year's presidents and team leads, from the team data.
  expect(screen.getByText("Alanna Santoso")).toBeTruthy();
  expect(screen.getByText("Tech Lead")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Check Out Our Gallery/ })).toBeTruthy();
});

test("desktop starts the side-scroll and stops it when you leave", () => {
  media["(min-width: 768px)"] = true;
  const stop = vi.fn();
  vi.mocked(initAboutHorizontalScroll).mockReturnValue(stop);
  const { unmount } = renderAbout();
  expect(initAboutHorizontalScroll).toHaveBeenCalledOnce();
  unmount();
  expect(stop).toHaveBeenCalledOnce();
});

test("reduced motion turns the side-scroll off", () => {
  media["(min-width: 768px)"] = true;
  media["(prefers-reduced-motion: reduce)"] = true;
  renderAbout();
  expect(initAboutHorizontalScroll).not.toHaveBeenCalled();
});

test("the page goes to 404 when its flag is off", () => {
  vi.mocked(isFeatureEnabled).mockReturnValueOnce(false);
  renderAbout();
  expect(screen.getByText("Not found")).toBeTruthy();
});
