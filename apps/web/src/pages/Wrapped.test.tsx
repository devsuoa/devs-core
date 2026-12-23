import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Wrapped from "./Wrapped";
import { api, ApiError } from "../lib/api";
import { isFeatureEnabled } from "../lib/featureFlags";

vi.mock("../lib/featureFlags", () => ({ isFeatureEnabled: vi.fn(() => true) }));
vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: vi.fn(),
}));
vi.mock("../wrapped/engine/preload", () => ({ loadAssets: () => Promise.resolve() }));
vi.mock("../components/wrapped/slides", () => ({ WRAPPED_START_ASSETS: [] }));
vi.mock("../components/wrapped/WrappedSlideshow", () => ({
  default: ({ data }: { data: { member: { firstName: string } } }) => (
    <p>Slideshow for {data.member.firstName}</p>
  ),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function open() {
  render(
    <MemoryRouter initialEntries={["/wrapped"]}>
      <Routes>
        <Route path="/wrapped" element={<Wrapped />} />
        <Route path="/404" element={<p>Not found page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function submit(email: string) {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.click(screen.getByRole("button", { name: "See my Wrapped" }));
}

test("a member's email opens their slideshow", async () => {
  vi.mocked(api).mockResolvedValue({
    period: { label: "2026" },
    member: { firstName: "Kiri" },
  });
  open();
  submit(" kiri@example.test ");
  expect(await screen.findByText("Slideshow for Kiri")).toBeTruthy();
  expect(api).toHaveBeenCalledWith("/api/wrapped", {
    method: "POST",
    body: { email: "kiri@example.test" },
  });
});

test.each([
  [new ApiError(404, "member_not_found", ""), /couldn't find a DEVS member/],
  [new ApiError(429, "rate_limited", ""), /too many attempts/i],
  [new ApiError(500, "error", ""), /something went wrong/i],
])("a failed lookup says why", async (error, message) => {
  vi.mocked(api).mockRejectedValue(error);
  open();
  submit("nobody@example.test");
  expect((await screen.findByRole("alert")).textContent).toMatch(message);
});

test("an invalid email is caught before asking the API", () => {
  open();
  submit("nobody");
  expect(screen.getByRole("alert").textContent).toMatch(/valid email/);
  expect(api).not.toHaveBeenCalled();
});

test("with its flag off the page is a 404", () => {
  vi.mocked(isFeatureEnabled).mockReturnValueOnce(false);
  open();
  expect(screen.getByText("Not found page")).toBeTruthy();
});
