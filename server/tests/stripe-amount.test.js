import { describe, expect, it } from "vitest";
import { toStripeMinorUnits } from "../src/modules/payments/stripe-amount.js";

describe("Stripe BDT amount conversion", () => {
  it.each([
    ["1250", 125000],
    ["1250.00", 125000],
    ["0.01", 1],
    ["0.5", 50],
  ])("converts %s to integer minor units", (amount, expected) => {
    expect(toStripeMinorUnits(amount)).toBe(expected);
  });

  it.each(["-1.00", "1.001", "0", "01.00", "not-money"])(
    "rejects invalid amount %s",
    (amount) => {
      expect(() => toStripeMinorUnits(amount)).toThrow(
        "The persisted booking amount",
      );
    },
  );
});
