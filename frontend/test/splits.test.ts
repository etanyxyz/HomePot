/**
 * Split maths and validation (plan §9 frontend tests).
 * These mirror domain/splits.py — the largest-remainder division must
 * produce identical results on both sides.
 */

import { describe, expect, it } from "vitest";

import {
  PERCENT_TOTAL,
  SplitError,
  computeShares,
  largestRemainder,
  validateSplit,
} from "../src/splits";

describe("largestRemainder", () => {
  it("divides exactly when it can", () => {
    expect(largestRemainder(10000, [1, 1])).toEqual([5000, 5000]);
    expect(largestRemainder(120, [1, 2, 3])).toEqual([20, 40, 60]);
  });

  it("gives the leftover pence to the largest remainders", () => {
    // 100 between three: 33.33 each → 34/33/33 by order.
    expect(largestRemainder(100, [1, 1, 1])).toEqual([34, 33, 33]);
    // 10 between 3000:2000 → 6/4 exactly.
    expect(largestRemainder(10, [3000, 2000])).toEqual([6, 4]);
    // 100 between 3300:2000 → 62.26/37.74 → 62/38 (bigger remainder wins).
    expect(largestRemainder(100, [3300, 2000])).toEqual([62, 38]);
  });

  it("always sums to the total", () => {
    for (const total of [1, 7, 99, 100, 1000, 123456]) {
      for (const weights of [
        [1, 1, 1],
        [1, 1, 1, 1, 1],
        [3300, 2000, 4700],
        [7, 3],
      ]) {
        const parts = largestRemainder(total, weights);
        expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
        expect(parts).toHaveLength(weights.length);
      }
    }
  });

  it("rejects non-positive weight sums", () => {
    expect(() => largestRemainder(100, [0, 0])).toThrow(SplitError);
  });
});

describe("computeShares", () => {
  it("splits equally", () => {
    expect(computeShares("equal", 100, ["a", "b", "c"], [])).toEqual({
      a: 34,
      b: 33,
      c: 33,
    });
  });

  it("splits by percent", () => {
    expect(computeShares("percent", 125000, ["a", "b"], [7000, 3000])).toEqual({
      a: 87500,
      b: 37500,
    });
  });

  it("splits by amount, verbatim", () => {
    expect(computeShares("amount", 100, ["a", "b"], [70, 30])).toEqual({
      a: 70,
      b: 30,
    });
  });

  it("splits by income, proportional to monthly figures", () => {
    expect(computeShares("income", 100000, ["a", "b"], [], { a: 300000, b: 200000 })).toEqual({
      a: 60000,
      b: 40000,
    });
  });

  it("falls back to equal when nobody shares income", () => {
    const shares = computeShares("income", 100, ["a", "b"], [], { a: 0, b: 0 });
    expect(shares).toEqual({ a: 50, b: 50 });
  });

  it("treats a missing income as zero", () => {
    expect(computeShares("income", 10000, ["a", "b"], [], { a: 1000 })).toEqual({
      a: 10000,
      b: 0,
    });
  });

  it("requires at least one participant", () => {
    expect(() => computeShares("equal", 100, [], [])).toThrow(SplitError);
  });
});

describe("validateSplit", () => {
  it("accepts complete equal and income splits", () => {
    expect(validateSplit("equal", ["a", "b"], [], 100)).toBeNull();
    expect(validateSplit("income", ["a"], [], 100)).toBeNull();
  });

  it("requires percentages to total 10000 basis points", () => {
    expect(PERCENT_TOTAL).toBe(10000);
    expect(validateSplit("percent", ["a", "b"], [7000, 3000], 100)).toBeNull();
    const bad = validateSplit("percent", ["a", "b"], [5000, 3000], 100);
    expect(bad).toMatch(/100%/);
    expect(validateSplit("percent", ["a"], [], 100)).toMatch(/percentage/);
  });

  it("requires amounts to total the bill", () => {
    expect(validateSplit("amount", ["a", "b"], [70, 30], 100)).toBeNull();
    expect(validateSplit("amount", ["a", "b"], [70, 20], 100)).toMatch(/add up/);
  });

  it("rejects empty participants everywhere", () => {
    for (const method of ["equal", "income", "percent", "amount"] as const) {
      expect(validateSplit(method, [], [], 100)).toMatch(/at least one/);
    }
  });
});
