import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Links from "./Links";
import { api, ApiError } from "../lib/api";
import type { Link } from "../lib/linksController";

vi.mock("../components/Footer", () => ({ default: () => null }));
vi.mock("../components/BinaryBackground", () => ({ default: () => null }));
vi.mock("../lib/featureFlags", () => ({ isFeatureEnabled: () => true }));
vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const link = (id: string, title: string, extra: Partial<Link> = {}): Link => ({
  id,
  title,
  url: `https://example.test/${id}`,
  is_active: true,
  active_from: null,
  active_to: null,
  display_order: 0,
  is_spacer: false,
  custom_icon: null,
  created_at: "",
  updated_at: "",
  ...extra,
});

function renderPage() {
  render(
    <MemoryRouter>
      <Links />
    </MemoryRouter>,
  );
}

test("shows live links in the order the API gives, and drops ones that have expired", async () => {
  vi.mocked(api).mockResolvedValue([
    link("b", "Join DEVS"),
    link("s", "Photos", { is_spacer: true }),
    link("a", "Old form", { active_to: "2000-01-01T00:00:00Z" }),
    link("c", "Discord"),
  ]);
  renderPage();
  await screen.findByText("Join DEVS");
  const titles = screen.getAllByRole("listitem").map((li) => li.textContent?.trim());
  expect(titles).toEqual(["Join DEVS→", "Photos", "Discord→"]);
  expect(screen.getByText("Discord").closest("a")?.getAttribute("href")).toBe(
    "https://example.test/c",
  );
});

test("says so when links can't load, instead of looking empty", async () => {
  vi.mocked(api).mockRejectedValue(new ApiError(500, "internal_error", "Something went wrong."));
  renderPage();
  expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't load links/i);
  expect(screen.queryByText(/nothing here/i)).toBeNull();
});
