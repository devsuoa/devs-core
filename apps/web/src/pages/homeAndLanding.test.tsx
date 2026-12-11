import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "./Home";
import Landing from "./Landing";

vi.mock("../components/Header", () => ({ default: () => null }));
vi.mock("../components/Footer", () => ({ default: () => null }));
vi.mock("../components/BinaryBackground", () => ({ default: () => null }));

const flags = vi.hoisted(() => ({ on: true }));
vi.mock("../lib/featureFlags", () => ({ isFeatureEnabled: () => flags.on }));

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/home" element={<Home />} />
        <Route path="/404" element={<p>Not found</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  flags.on = true;
});

describe("home page", () => {
  it("moves the slideshow on its own, and the buttons and pause work", () => {
    vi.useFakeTimers();
    renderAt("/home");
    expect(screen.getByAltText("DEVS event photo 1 of 7")).toBeTruthy();

    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByAltText("DEVS event photo 2 of 7")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Previous photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous photo" }));
    expect(screen.getByAltText("DEVS event photo 7 of 7")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Pause slideshow" }));
    fireEvent.blur(screen.getByRole("button", { name: "Play slideshow" }));
    act(() => vi.advanceTimersByTime(9000));
    expect(screen.getByAltText("DEVS event photo 7 of 7")).toBeTruthy();
  });

  it("shows sponsors, social links and the join link", () => {
    renderAt("/home");
    expect(screen.getByRole("heading", { name: "proudly sponsored by" })).toBeTruthy();
    expect(screen.getAllByRole("img", { name: "Atlassian" }).length).toBe(1);
    const instagram = screen.getByRole("link", { name: "Instagram" });
    expect(instagram.getAttribute("href")).toBe("https://www.instagram.com/devsuoa/");
    expect(instagram.getAttribute("rel")).toBe("noopener noreferrer");
    expect(screen.getByRole("link", { name: "Join us" }).getAttribute("href")).toBe("/join");
  });

  it("goes to the 404 page when its flag is off", () => {
    flags.on = false;
    renderAt("/home");
    expect(screen.getByText("Not found")).toBeTruthy();
  });
});

describe("landing page", () => {
  it("links to home, events and sponsors, plus socials", () => {
    renderAt("/");
    for (const [name, href] of [
      ["Home", "/home"],
      ["Events", "/events"],
      ["Sponsors", "/sponsors"],
    ]) {
      expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
    }
    expect(screen.getByRole("link", { name: "LinkedIn" })).toBeTruthy();
  });
});
