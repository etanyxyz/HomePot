/**
 * Goal projection helpers and the joint-goal split rule (plan §4, §9):
 * the plan's £1,000 → £100/month case and its edges, pure functions,
 * no DOM.
 */

import { describe, expect, it } from "vitest";

import {
  goalSplitProblem,
  isoToMonthValue,
  monthLabel,
  monthValueToIso,
  monthsUntil,
  progressPercent,
  suggestMonthly,
} from "../src/goals";

describe("monthsUntil", () => {
  it("counts the target month inclusively (plan §4 case)", () => {
    // Target Sep 2027 from Dec 2026: Jan…Sep is 9 months plus the
    // current one = 10 (the plan's £1,000 → £100 case depends on it).
    expect(monthsUntil("2027-09-01", new Date(2026, 11, 15))).toBe(10);
  });

  it("is 1 for the current month", () => {
    expect(monthsUntil("2026-12-01", new Date(2026, 11, 15))).toBe(1);
  });

  it("is 0 or negative for past months", () => {
    expect(monthsUntil("2026-11-01", new Date(2026, 11, 15))).toBe(0);
    expect(monthsUntil("2020-01-01", new Date(2026, 11, 15))).toBeLessThan(0);
  });
});

describe("suggestMonthly", () => {
  it("gives £100 a month for a £1,000 goal ten months out", () => {
    // The plan's required case: target £1,000, today Dec 2026,
    // target Sep 2027 → £100 a month.
    const suggestion = suggestMonthly(100_000, 0, "2027-09-01", new Date(2026, 11, 15));
    expect(suggestion).toEqual({ monthlyPence: 10_000, overdue: false });
  });

  it("rounds up to the next whole penny", () => {
    // £100 over 3 months = 3333.33… → 3334.
    const suggestion = suggestMonthly(10_000, 0, "2027-03-01", new Date(2027, 0, 1));
    expect(suggestion.monthlyPence).toBe(3_334);
  });

  it("subtracts what is already saved", () => {
    const suggestion = suggestMonthly(100_000, 40_000, "2027-12-01", new Date(2027, 2, 15));
    // £600 left over 10 months → £60.
    expect(suggestion.monthlyPence).toBe(6_000);
  });

  it("marks a past target date overdue with no suggestion", () => {
    const suggestion = suggestMonthly(100_000, 0, "2027-01-01", new Date(2027, 2, 15));
    expect(suggestion).toEqual({ monthlyPence: 0, overdue: true });
  });

  it("never suggests below zero once the target is reached", () => {
    const suggestion = suggestMonthly(10_000, 20_000, "2027-12-01", new Date(2027, 2, 15));
    expect(suggestion).toEqual({ monthlyPence: 0, overdue: false });
  });
});

describe("progressPercent", () => {
  it("computes and clamps the display percentage", () => {
    expect(progressPercent(0, 100_000)).toBe(0);
    expect(progressPercent(40_000, 100_000)).toBe(40);
    expect(progressPercent(200_000, 100_000)).toBe(100); // over-saved clamps
    expect(progressPercent(-5_000, 100_000)).toBe(0); // over-withdrawn clamps
    expect(progressPercent(1_000, 0)).toBe(0); // no target, no bar
  });
});

describe("month helpers", () => {
  it("round-trips the month input value", () => {
    expect(monthValueToIso("2027-09")).toBe("2027-09-01");
    expect(isoToMonthValue("2027-09-01")).toBe("2027-09");
  });

  it("labels a target month for humans", () => {
    expect(monthLabel("2027-09-01")).toBe("September 2027");
    expect(monthLabel("2027-01-01")).toBe("January 2027");
  });
});

describe("goalSplitProblem", () => {
  const equal = { method: "equal" as const, participants: ["a", "b"], values: [] };

  it("never constrains a personal goal's split", () => {
    // The server fixes it to the owner; any shape is acceptable here.
    expect(goalSplitProblem("personal", equal, null)).toBeNull();
    expect(goalSplitProblem("personal", { ...equal, participants: [] }, null)).toBe(
      "Choose at least one person.",
    );
  });

  it("requires at least one participant", () => {
    expect(goalSplitProblem("joint", { ...equal, participants: [] }, null)).toBe(
      "Choose at least one person.",
    );
  });

  it("accepts an equal joint split", () => {
    expect(goalSplitProblem("joint", equal, null)).toBeNull();
  });

  it("blocks a percent split that does not total 100%", () => {
    const split = {
      method: "percent" as const,
      participants: ["a", "b"],
      values: [7_000, 2_000],
    };
    expect(goalSplitProblem("joint", split, null)).toMatch(/100%/);
    expect(goalSplitProblem("joint", { ...split, values: [7_000, 3_000] }, null)).toBeNull();
    expect(goalSplitProblem("joint", { ...split, values: [7_000] }, null)).toMatch(/percentage/);
  });

  it("blocks an amount split without a planned monthly", () => {
    const split = { method: "amount" as const, participants: ["a", "b"], values: [6_000, 4_000] };
    expect(goalSplitProblem("joint", split, null)).toMatch(/planned monthly/);
  });

  it("blocks an amount split that does not total the planned monthly", () => {
    const split = { method: "amount" as const, participants: ["a", "b"], values: [6_000, 3_000] };
    expect(goalSplitProblem("joint", split, 10_000)).toMatch(/add up/);
    expect(goalSplitProblem("joint", { ...split, values: [6_000, 4_000] }, 10_000)).toBeNull();
  });
});
