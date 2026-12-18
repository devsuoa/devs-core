import { afterEach, expect, test } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import LeadMessages from "./LeadMessages";

afterEach(cleanup);

test("messages alternate left and right, each with its name and role", () => {
  render(
    <LeadMessages
      messages={[
        { name: "Ada", role: "Tech Lead", image: "/ada.jpg", message: "Hello" },
        { name: "Grace", message: "Hi there" },
        { name: "Linus", message: "Hey" },
      ]}
    />,
  );
  const rows = screen.getAllByRole("listitem");
  expect(rows.map((r) => r.className.includes("flex-row-reverse"))).toEqual([false, true, false]);
  expect(screen.getByText("Ada · Tech Lead")).toBeTruthy();
  expect(screen.getByText("Hi there")).toBeTruthy();
});
