import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import QRCode from "./QRCode";
import PageNotFound from "./PageNotFound";
import Pb from "./hidden/Pb";
import { isFeatureEnabled } from "../lib/featureFlags";

vi.mock("../lib/featureFlags", () => ({ isFeatureEnabled: vi.fn(() => true) }));

afterEach(cleanup);

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/qr-code" element={<QRCode />} />
        <Route path="/join" element={<p>Join page</p>} />
        <Route path="/p/b/6/7" element={<Pb />} />
        <Route path="/404" element={<PageNotFound />} />
      </Routes>
    </MemoryRouter>,
  );
}

test("/qr-code sends people to the join page on the same site", () => {
  renderAt("/qr-code");
  expect(screen.getByText("Join page")).toBeTruthy();
});

test("a hidden page shows when its flag is on", () => {
  renderAt("/p/b/6/7");
  expect(screen.getByText("PHOEBE FUNG")).toBeTruthy();
});

test("a page whose flag is off goes to the 404 page", () => {
  vi.mocked(isFeatureEnabled).mockReturnValue(false);
  renderAt("/p/b/6/7");
  expect(screen.getByRole("heading", { name: /page not found/i })).toBeTruthy();
});
