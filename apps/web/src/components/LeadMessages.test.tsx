import { afterEach, expect, test } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LeadMessages from "./LeadMessages";

afterEach(cleanup);

test("cards alternate left and right, with name, role, link and message", () => {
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
  expect(rows.map((r) => r.className.includes("md:ml-auto"))).toEqual([false, true, false]);
  expect(screen.getByRole("heading", { name: "Ada" })).toBeTruthy();
  expect(screen.getByText("Tech Lead")).toBeTruthy();
  expect(screen.getByRole("link", { name: "View Team" }).getAttribute("href")).toBe("/team");
  expect(screen.getByText("Hi there")).toBeTruthy();
});
