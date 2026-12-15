import { expect, test } from "vitest";
import { formatTime, parseTime } from "./marketingPortalController";

test("a saved time reads back into the picker", () => {
  for (const t of ["00:00", "09:05", "12:00", "12:30", "18:15", "23:59"]) {
    expect(parseTime(formatTime(t))).toBe(t);
  }
  expect(parseTime("6:00 PM")).toBe("18:00");
  expect(parseTime("6pm")).toBe("18:00");
  expect(parseTime("evening")).toBe("");
  expect(parseTime("13:00pm")).toBe("");
});
