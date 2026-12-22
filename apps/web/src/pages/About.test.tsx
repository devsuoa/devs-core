import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import About from "./About";
import { isFeatureEnabled } from "../lib/featureFlags";
import { currentLeads, currentTeamSize } from "../lib/teamController";
import sponsors from "../data/current_sponsors.json";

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
  // Each lead has a message, with a placeholder until it's written in the team data.
  expect(screen.getByText("A message from Alanna is on its way.")).toBeTruthy();
});

test("every lead is on show at once, with the team behind them", () => {
  renderAbout();
  const leads = currentLeads();
  const cards = screen.getAllByRole("article");
  expect(cards.map((c) => c.querySelector("h3")?.textContent)).toEqual(leads.map((l) => l.name));
  expect(screen.getByText("Tech Lead")).toBeTruthy();
  const { execs } = currentTeamSize();
  expect(screen.getByText(`${execs}-person exec team`)).toBeTruthy();
  // Without IntersectionObserver (as here) the numbers show straight away instead of counting up.
  expect(screen.getAllByText(String(execs)).length).toBeGreaterThan(0);
});

test("sponsors are sorted gold, silver, bronze, and gold ones glow", () => {
  renderAbout();
  const tiles = [...document.querySelectorAll<HTMLElement>("li[data-tier]")];
  const rank = { gold: 0, silver: 1, bronze: 2 } as Record<string, number>;
  const ranks = tiles.map((t) => rank[t.dataset.tier!]);
  expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  expect(tiles.map((t) => t.querySelector("img")?.alt).slice(0, 2)).toEqual([
    "Jane Street",
    "Partly",
  ]);
  expect(tiles.length).toBe(sponsors.length);
  // Gold tiles glow; every tile has a hover hint and words for screen readers.
  for (const t of tiles) {
    expect(t.className.includes("shadow-")).toBe(t.dataset.tier === "gold");
    expect(t.title).toMatch(/^(Gold|Silver|Bronze) sponsor$/);
    expect(t.textContent).toContain(`${t.dataset.tier} sponsor:`);
  }
});

test("the taskbar links to each section on the page", () => {
  renderAbout();
  const nav = screen.getByRole("navigation", { name: "On this page" });
  const targets = [...nav.querySelectorAll("a")].map((a) => a.getAttribute("href"));
  expect(targets).toEqual(["#about", "#leaders", "#why-join", "#sponsors", "#team", "#join"]);
  for (const t of targets) expect(document.querySelector(t!)).toBeTruthy();
});

test("the page goes to 404 when its flag is off", () => {
  vi.mocked(isFeatureEnabled).mockReturnValueOnce(false);
  renderAbout();
  expect(screen.getByText("Not found")).toBeTruthy();
});
