/**
 * Money parsing, formatting and conversion (plan §9 frontend tests).
 * The conversions must mirror the backend's domain/money.py exactly.
 */

import { describe, expect, it } from "vitest";

import {
  annualPence,
  conversionHint,
  formatMoney,
  formatPence,
  monthlyAveragePence,
  parseMoney,
  perYear,
  roundHalfUpDiv,
} from "../src/money";

describe("parseMoney", () => {
  it("accepts plain and grouped amounts", () => {
    expect(parseMoney("1234")).toBe(123400);
    expect(parseMoney("1,234.56")).toBe(123456);
    expect(parseMoney("1234.56")).toBe(123456);
    expect(parseMoney("1234.5")).toBe(123450);
    expect(parseMoney("0.99")).toBe(99);
  });

  it("accepts a currency prefix and stray spaces", () => {
    expect(parseMoney("£1,234.56")).toBe(123456);
    expect(parseMoney(" 1 234.56 ")).toBe(123456);
  });

  it("rejects junk, negatives and over-precise values", () => {
    expect(parseMoney("")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
    expect(parseMoney("-5")).toBeNull();
    expect(parseMoney("1.234")).toBeNull(); // three decimals
    expect(parseMoney("1.234.5")).toBeNull();
    expect(parseMoney("12,")).toBeNull();
    expect(parseMoney("1e5")).toBeNull();
  });
});

describe("formatPence / formatMoney", () => {
  it("formats with grouping and two decimals", () => {
    expect(formatPence(0)).toBe("0.00");
    expect(formatPence(5)).toBe("0.05");
    expect(formatPence(123456)).toBe("1,234.56");
    expect(formatPence(1000000)).toBe("10,000.00");
    expect(formatMoney(123456)).toBe("£1,234.56");
  });

  it("puts the minus before the currency symbol", () => {
    expect(formatMoney(-50000)).toBe("-£500.00");
    expect(formatMoney(-123456)).toBe("-£1,234.56");
    expect(formatPence(-50000)).toBe("-500.00");
  });

  it("round-trips through parseMoney", () => {
    for (const pence of [0, 1, 99, 100, 123456, 999999, 123456789]) {
      expect(parseMoney(formatPence(pence))).toBe(pence);
    }
  });
});

describe("conversions (mirror of domain/money.py)", () => {
  it("rounds half up", () => {
    expect(roundHalfUpDiv(10, 3)).toBe(3); // 3.33 → 3
    expect(roundHalfUpDiv(11, 3)).toBe(4); // 3.67 → 4
    expect(roundHalfUpDiv(7, 2)).toBe(4); // 3.5 → 4 (half up)
    expect(roundHalfUpDiv(6, 2)).toBe(3); // exact stays exact
    expect(() => roundHalfUpDiv(1, 0)).toThrow(RangeError);
  });

  it("computes per-year counts", () => {
    expect(perYear("weekly")).toBe(52);
    expect(perYear("fortnightly")).toBe(26);
    expect(perYear("every_4_weeks")).toBe(13);
    expect(perYear("monthly")).toBe(12);
    expect(perYear("quarterly")).toBe(4);
    expect(perYear("annual")).toBe(1);
    expect(perYear(null)).toBe(0);
  });

  it("annual = amount × n and monthly = annual ÷ 12 rounded", () => {
    expect(annualPence(10000, "monthly")).toBe(120000);
    expect(annualPence(50000, "annual")).toBe(50000);
    expect(annualPence(1000, "weekly")).toBe(52000);
    expect(monthlyAveragePence(10000, "monthly")).toBe(10000);
    expect(monthlyAveragePence(50000, "annual")).toBe(4167); // 50000/12 = 4166.67 → 4167
    expect(monthlyAveragePence(1000, "weekly")).toBe(4333); // 52000/12 = 4333.33 → 4333
    expect(monthlyAveragePence(1000, "quarterly")).toBe(333); // 4000/12 = 333.33 → 333
    expect(monthlyAveragePence(10000, null)).toBeNull();
  });

  it("builds the typing hint", () => {
    // 120000p = £1,200 once a year → £100.00/month.
    expect(conversionHint(120000, "annual")).toBe("≈ £100.00/month · £1,200.00/year");
    expect(conversionHint(null, "monthly")).toBe("");
    expect(conversionHint(10000, null)).toBe(""); // one-off has no averages
  });
});
