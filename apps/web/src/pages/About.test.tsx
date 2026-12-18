import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import About from "./About";
import { isFeatureEnabled } from "../lib/featureFlags";

vi.mock("../components/Header", () => ({ default: () => null }));
vi.mock("../components/Footer", () => ({ default: () => null }));
vi.mock("../components/BinaryBackground", () => ({ default: () => null }));
vi.mock("../lib/featureFlags", () => ({ isFeatureEnabled: vi.fn(() => true) }));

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
    "Who's in charge?",
    /Our Sponsors/,
    "Why Join Us?",
    "DEVA",
    /Ready to start/,
  ]) {
    expect(screen.getByRole("heading", { name })).toBeTruthy();
  }
  expect(screen.getByAltText("Atlassian")).toBeTruthy();
  const links = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
  expect(links).toContain("/team#tech");
  expect(links.filter((href) => href?.startsWith("/") && !href.startsWith("/team#"))).toEqual([
    "/sponsors",
    "/team",
    "/join",
  ]);
  // This year's presidents and team leads, from the team data.
  expect(screen.getAllByText("Alanna Santoso").length).toBe(2); // leads row and card
  expect(screen.getAllByText("Tech Lead").length).toBe(2); // leads row and message card
  // Each lead has a message, with a placeholder until it's written in the team data.
  expect(screen.getByText("A message from Alanna is on its way.")).toBeTruthy();
});

test("the page goes to 404 when its flag is off", () => {
  vi.mocked(isFeatureEnabled).mockReturnValueOnce(false);
  renderAbout();
  expect(screen.getByText("Not found")).toBeTruthy();
});
