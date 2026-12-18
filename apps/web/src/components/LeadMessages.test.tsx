import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LeadMessages from "./LeadMessages";

afterEach(cleanup);

test("each card shows the name, role, link and message, in order", () => {
  render(
    <MemoryRouter>
      <LeadMessages
        messages={[
          {
            name: "Ada",
            role: "Tech Lead",
            image: "/ada.jpg",
            message: "Hello",
            link: { to: "/team", label: "View Team" },
          },
          { name: "Grace", message: "Hi there" },
          { name: "Linus", message: "Hey" },
        ]}
      />
    </MemoryRouter>,
  );
  const rows = screen.getAllByRole("listitem");
  expect(rows.map((r) => r.querySelector("h3")?.textContent)).toEqual(["Ada", "Grace", "Linus"]);
  expect(screen.getByRole("heading", { name: "Ada" })).toBeTruthy();
  expect(screen.getByText("Tech Lead")).toBeTruthy();
  expect(screen.getByRole("link", { name: "View Team" }).getAttribute("href")).toBe("/team");
  expect(screen.getByText("Hi there")).toBeTruthy();
});

test("the wheel lists each team once; picking one scrolls to its first card", () => {
  const scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView;
  render(
    <MemoryRouter>
      <LeadMessages
        messages={[
          { name: "Ada", team: "Co-Presidents", message: "Hello" },
          { name: "Bea", team: "Co-Presidents", message: "Hiya" },
          { name: "Grace", team: "Tech", message: "Hi there" },
        ]}
      />
    </MemoryRouter>,
  );
  const wheel = screen.getByRole("navigation", { name: "Teams" });
  const items = [...wheel.querySelectorAll("button")].map((b) => b.textContent);
  expect(items).toEqual(["Co-Presidents", "Tech"]);
  expect(wheel.querySelector("[aria-current]")?.textContent).toBe("Co-Presidents");

  fireEvent.click(screen.getByRole("button", { name: "Tech" }));
  expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByText("Hi there").closest("li"));
  expect(wheel.querySelector("[aria-current]")?.textContent).toBe("Tech");
});
