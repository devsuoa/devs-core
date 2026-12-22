import { expect, test } from "vitest";
import { csvCell } from "./eventsDashboardController";

test("cells that a spreadsheet would run as a formula are kept as text", () => {
  expect(csvCell('=HYPERLINK("https://evil.test","click")')).toBe(
    `"'=HYPERLINK(""https://evil.test"",""click"")"`,
  );
  for (const start of ["+", "-", "@", "\t", "\r"]) {
    expect(csvCell(`${start}cmd`)).toBe(`"'${start}cmd"`);
  }
});

test("ordinary cells are quoted and left alone", () => {
  expect(csvCell("Kiri O'Brien")).toBe(`"Kiri O'Brien"`);
  expect(csvCell('say "hi"')).toBe(`"say ""hi"""`);
  expect(csvCell("vegan; no nuts = fine")).toBe(`"vegan; no nuts = fine"`);
  expect(csvCell(null)).toBe(`""`);
});
