import { expect, test } from "vitest";
import { cardCheckoutTotalFromBaseAmount } from "./cardProcessingFee";

// What the API charges (RsvpController.amountCents): subtotal × 1.029 + 0.30, rounded half-up.
test.each([
  [5, 5.45], // used to show $5.44
  [45, 46.61], // used to show $46.60
  [10, 10.59],
  [12.5, 13.16],
  [0.01, 0.31],
])("$%s shows the same total the card is charged: $%s", (base, total) => {
  expect(cardCheckoutTotalFromBaseAmount(base)).toBe(total);
});

test("matches exact half-up rounding for every price up to $500", () => {
  for (let c = 1; c <= 50_000; c++) {
    const exact = c * 1029 + 30_000; // in thousandths of a cent
    const expected = (Math.floor(exact / 1000) + (exact % 1000 >= 500 ? 1 : 0)) / 100;
    expect(cardCheckoutTotalFromBaseAmount(c / 100)).toBe(expected);
  }
});

test("nothing to pay is $0", () => {
  expect(cardCheckoutTotalFromBaseAmount(0)).toBe(0);
  expect(cardCheckoutTotalFromBaseAmount(NaN)).toBe(0);
});
