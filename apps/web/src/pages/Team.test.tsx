import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Team from "./Team";
import { isFeatureEnabled } from "../lib/featureFlags";

vi.mock("../lib/featureFlags", () => ({ isFeatureEnabled: vi.fn(() => true) }));
vi.mock("../components/Header", () => ({ default: () => null }));
vi.mock("../components/Footer", () => ({ default: () => null }));
vi.mock("../components/BinaryBackground", () => ({ default: () => null }));

// framer-motion's whileInView needs IntersectionObserver, which jsdom lacks.
vi.stubGlobal(
  "IntersectionObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;

afterEach(cleanup);

function renderTeam() {
  render(
    <MemoryRouter initialEntries={["/team"]}>
      <Routes>
        <Route path="/team" element={<Team />} />
        <Route path="/404" element={<p>Not found</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

test("the year picker switches to that year's team", () => {
  renderTeam();
  expect(screen.getByText("MEET OUR TEAM")).toBeTruthy();
  expect(screen.queryByText("Sukhans Asrani")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "2026 Team" }));
  fireEvent.click(screen.getByRole("button", { name: "2019 Team" }));

  expect(screen.getByText("MEET THE FOUNDING TEAM")).toBeTruthy();
  expect(screen.getByText("Sukhans Asrani")).toBeTruthy();
  expect(screen.getByRole("button", { name: "2019 Team", expanded: false })).toBeTruthy();
});

test("the page goes to 404 when its flag is off", () => {
  vi.mocked(isFeatureEnabled).mockReturnValue(false);
  renderTeam();
  expect(screen.getByText("Not found")).toBeTruthy();
});
