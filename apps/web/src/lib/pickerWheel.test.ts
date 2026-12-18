import { expect, test } from "vitest";
import { wheelOffset, wheelPosition } from "./pickerWheel";

test("the wheel sticks near the selected item and meets the next one at halfway", () => {
  expect(wheelOffset(2)).toBe(2);
  expect(wheelOffset(2.1)).toBeCloseTo(2.004); // barely moves just after an item
  expect(wheelOffset(2.4999)).toBeCloseTo(2.5, 3); // catches up by halfway...
  expect(wheelOffset(2.5001)).toBeCloseTo(2.5, 3); // ...and carries on from there, no jump
});

test("the wheel follows the screen's middle between cards; two cards of one team share a spot", () => {
  const centers = [100, 300, 500, 700];
  const itemOf = [0, 0, 1, 2];
  expect(wheelPosition(centers, 50, itemOf)).toBe(0);
  expect(wheelPosition(centers, 200, itemOf)).toBe(0); // between the two cards of team 0
  expect(wheelPosition(centers, 350, itemOf)).toBe(0.25);
  expect(wheelPosition(centers, 600, itemOf)).toBe(1.5);
  expect(wheelPosition(centers, 900, itemOf)).toBe(2);
});
