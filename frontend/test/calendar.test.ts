/**
 * Calendar layout helpers (feedback round 2): the Monday-first month
 * grid and the month total.
 */

import { describe, expect, it } from "vitest";

import { monthGrid, monthTotal, weekdayLabels } from "../src/calendar";
import type { Entry } from "../src/types";

function entry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "e1",
    bill_id: "b1",
    due_date: "2027-03-15",
    name: "Rent",
    category: "housing",
    amount: 100_000,
    shares: { a: 100_000 },
    overridden: false,
    ...overrides,
  };
}

describe("weekdayLabels", () => {
  it("starts the week on Monday", () => {
    expect(weekdayLabels()).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  });
});

describe("monthGrid", () => {
  it("lays out March 2027 with Monday-first weeks", () => {
    // 1 March 2027 is a Monday.
    const weeks = monthGrid(2027, 3, []);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.[0]).toEqual({ day: 1, iso: "2027-03-01", entries: [] });
    expect(weeks[0]?.[6]).toEqual({ day: 7, iso: "2027-03-07", entries: [] });
    expect(weeks[4]?.[2]).toEqual({ day: 31, iso: "2027-03-31", entries: [] });
    expect(weeks[4]?.[3]).toEqual({ day: null, iso: null, entries: [] });
  });

  it("pads leading days when the month does not start on a Monday", () => {
    // 1 April 2027 is a Thursday: three leading blanks (Mon, Tue, Wed).
    const weeks = monthGrid(2027, 4, []);
    expect(weeks[0]?.[0]).toEqual({ day: null, iso: null, entries: [] });
    expect(weeks[0]?.[2]).toEqual({ day: null, iso: null, entries: [] });
    expect(weeks[0]?.[3]).toEqual({ day: 1, iso: "2027-04-01", entries: [] });
  });

  it("groups entries by day, sorted by name", () => {
    const weeks = monthGrid(2027, 3, [
      entry({ id: "b", name: "Wifi", due_date: "2027-03-15" }),
      entry({ id: "a", name: "Electricity", due_date: "2027-03-15" }),
      entry({ id: "c", name: "Rent", due_date: "2027-03-01" }),
    ]);
    expect(weeks[0]?.[0]?.entries.map((e) => e.name)).toEqual(["Rent"]);
    expect(weeks[2]?.[0]?.entries.map((e) => e.name)).toEqual(["Electricity", "Wifi"]);
    expect(weeks[0]?.[1]?.entries).toEqual([]);
  });

  it("handles February, including a leap year", () => {
    // 1 February 2027 is a Monday: exactly four weeks.
    const feb = monthGrid(2027, 2, []);
    expect(feb).toHaveLength(4);
    expect(feb[3]?.[6]).toEqual({ day: 28, iso: "2027-02-28", entries: [] });
    // 2028 is a leap year: 29 February exists and is a Tuesday.
    expect(monthGrid(2028, 2, [])[4]?.[1]).toEqual({
      day: 29,
      iso: "2028-02-29",
      entries: [],
    });
  });
});

describe("monthTotal", () => {
  it("sums the household amounts", () => {
    expect(monthTotal([])).toBe(0);
    expect(monthTotal([entry({ amount: 99_500 }), entry({ amount: 12_000 })])).toBe(111_500);
  });
});
