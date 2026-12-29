/**
 * The Bills screen (feedback round 2): the month's at-a-glance charts
 * (category donut + member-share bars from the viewed month's entries)
 * and the bill list with each member's own share — no due list.
 */

import { describe, expect, it, vi } from "vitest";

import { HomePotStore } from "../src/store";
import type { PanelHass } from "../src/api";
import type { ScreenContext } from "../src/context";
import type { Bill, Entry, RosterMember, SessionInfo } from "../src/types";
import "../src/screens/bills";
import type { ScreenBills } from "../src/screens/bills";

const MEMBERS: RosterMember[] = [
  { id: "a", display_name: "Alex", colour: "#e63946", active: true },
  { id: "b", display_name: "Sam", colour: "#2a9d8f", active: true },
];

const SESSION: SessionInfo = {
  member: {
    id: "a",
    ha_user_id: "u-a",
    display_name: "Alex",
    colour: "#e63946",
    active: true,
    share_income_for_splits: false,
    notify_target: null,
    remind_days_before: 3,
    remind_time: "09:00",
  },
  is_admin: false,
};

function entry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "e1",
    bill_id: "b1",
    due_date: "2027-03-01",
    name: "Rent",
    category: "housing",
    amount: 120_000,
    shares: { a: 60_000, b: 60_000 },
    overridden: false,
    ...overrides,
  };
}

function bill(overrides: Partial<Bill> = {}): Bill {
  return {
    id: "b1",
    name: "Rent",
    category: "housing",
    amount: 99_500,
    one_off: false,
    frequency: "monthly",
    anchor_date: "2027-03-31",
    end_date: null,
    split: { method: "amount", participants: ["a", "b"], values: [54_500, 45_000] },
    needs_review: false,
    notes: "",
    created: "2027-03-01",
    revision: 1,
    shares: { a: 54_500, b: 45_000 },
    ...overrides,
  };
}

/** A store whose listings never resolve on their own; state is set by hand. */
function store(): HomePotStore {
  const hass = {
    callWS: vi.fn((): Promise<unknown> => Promise.resolve({})),
    connection: {
      subscribeMessage: vi.fn((): Promise<() => void> => Promise.resolve(() => undefined)),
    },
  } as unknown as PanelHass;
  const s = new HomePotStore(hass);
  s.state = {
    session: SESSION,
    roster: MEMBERS,
    bills: [],
    incomes: [],
    entries: [],
    goals: [],
    contributions: [],
    pot: null,
    me: null,
    trends: [],
    month: { year: 2027, month: 3 },
    loading: false,
    error: null,
  };
  return s;
}

async function screen(setup: (s: HomePotStore) => void): Promise<ScreenBills> {
  const s = store();
  setup(s);
  const ctx: ScreenContext = {
    store: s,
    navigate: vi.fn(),
    openDialog: vi.fn(),
    dismissDialog: vi.fn(),
  };
  const el = document.createElement("screen-bills") as ScreenBills;
  document.body.append(el);
  el.ctx = ctx;
  el.requestUpdate();
  await el.updateComplete;
  await el.updateComplete;
  return el;
}

function text(el: ScreenBills): string {
  return (el.shadowRoot?.textContent ?? "").replace(/\s+/g, " ");
}

interface DonutProps {
  categories: string[];
  values: number[];
}

interface BarProps {
  rows: { label: string; value: number; colour: string }[];
}

describe("bills at a glance", () => {
  it("charts the month by category and by member", async () => {
    const el = await screen((s) => {
      s.state.entries = [
        entry(),
        entry({
          id: "e2",
          name: "Power",
          category: "utilities",
          amount: 40_000,
          shares: { a: 20_000, b: 20_000 },
        }),
      ];
    });
    const donut = el.shadowRoot!.querySelector("hp-donut") as unknown as DonutProps | null;
    expect(donut).not.toBeNull();
    // Biggest category first.
    expect(donut?.categories).toEqual(["housing", "utilities"]);
    expect(donut?.values).toEqual([120_000, 40_000]);
    const bars = el.shadowRoot!.querySelector("hp-member-bars") as unknown as BarProps | null;
    expect(bars?.rows.map((row) => [row.label, row.value])).toEqual([
      ["Alex", 80_000],
      ["Sam", 80_000],
    ]);
    expect(text(el)).toContain("March 2027 at a glance");
  });

  it("keeps erased members' shares visible as Former member", async () => {
    const el = await screen((s) => {
      s.state.entries = [entry({ shares: { a: 60_000, gone: 60_000 } })];
    });
    const bars = el.shadowRoot!.querySelector("hp-member-bars") as unknown as BarProps | null;
    expect(bars?.rows.map((row) => row.label)).toContain("Former member");
  });

  it("ships a table alternative in a collapsed details", async () => {
    const el = await screen((s) => {
      s.state.entries = [entry()];
    });
    const details = el.shadowRoot!.querySelector(".at-glance-details");
    expect(details).not.toBeNull();
    const rows = details?.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(3); // 1 category + 2 members
  });

  it("shows the member's own share on each bill in the Bills list", async () => {
    const el = await screen((s) => {
      s.state.bills = [bill({ shares: { a: 54_500, b: 45_000 } })];
    });
    const content = text(el);
    expect(content).toContain("£995.00"); // the bill total
    expect(content).toContain("Your share £545.00"); // Alex's own share
  });

  it("shows no due list — only the charts and the bill list", async () => {
    const el = await screen((s) => {
      s.state.entries = [entry()];
      s.state.bills = [bill()];
    });
    const content = text(el);
    expect(el.shadowRoot!.querySelector(".glance")).not.toBeNull();
    expect(content).toContain("Rent"); // the bill definition is listed
    expect(content).not.toContain("— due");
    expect(content).not.toContain("Skip this one");
    expect(content).not.toContain("Paid");
  });

  it("applies search, category and member filters to both charts", async () => {
    const el = await screen((s) => {
      s.state.roster = [
        ...MEMBERS,
        { id: "c", display_name: "Cara", colour: "#457b9d", active: true },
      ];
      s.state.bills = [
        bill({
          id: "b1",
          name: "Rent",
          category: "housing",
          split: { method: "equal", participants: ["a", "b"], values: [] },
        }),
        bill({
          id: "b2",
          name: "Power",
          category: "utilities",
          split: { method: "equal", participants: ["a", "b"], values: [] },
        }),
        bill({
          id: "b3",
          name: "Gym",
          category: "leisure",
          split: { method: "equal", participants: ["a", "c"], values: [] },
        }),
      ];
      s.state.entries = [
        entry({ id: "e1", bill_id: "b1" }),
        entry({
          id: "e2",
          bill_id: "b2",
          name: "Power",
          category: "utilities",
          amount: 40_000,
          shares: { a: 20_000, b: 20_000 },
        }),
        entry({
          id: "e3",
          bill_id: "b3",
          name: "Gym",
          category: "leisure",
          amount: 30_000,
          shares: { a: 15_000, c: 15_000 },
        }),
      ];
    });
    const donut = (): DonutProps | null =>
      el.shadowRoot!.querySelector("hp-donut") as unknown as DonutProps | null;
    const bars = (): BarProps | null =>
      el.shadowRoot!.querySelector("hp-member-bars") as unknown as BarProps | null;

    // Search by bill name filters both charts and flags the heading.
    const search = el.shadowRoot!.querySelector('input[type="search"]') as HTMLInputElement;
    search.value = "power";
    search.dispatchEvent(new Event("input"));
    await el.updateComplete;
    await el.updateComplete;
    expect(text(el)).toContain("March 2027 at a glance · filtered");
    expect(donut()?.categories).toEqual(["utilities"]);
    expect(donut()?.values).toEqual([40_000]);
    expect(bars()?.rows.map((row) => [row.label, row.value])).toEqual([
      ["Alex", 20_000],
      ["Sam", 20_000],
      ["Cara", 0],
    ]);

    // Clear search, filter by category.
    search.value = "";
    search.dispatchEvent(new Event("input"));
    await el.updateComplete;
    await el.updateComplete;
    const category = el.shadowRoot!.querySelector("#category-filter") as HTMLSelectElement;
    category.value = "leisure";
    category.dispatchEvent(new Event("change"));
    await el.updateComplete;
    await el.updateComplete;
    expect(donut()?.categories).toEqual(["leisure"]);
    expect(donut()?.values).toEqual([30_000]);
    expect(bars()?.rows.map((row) => [row.label, row.value])).toEqual([
      ["Alex", 15_000],
      ["Sam", 0],
      ["Cara", 15_000],
    ]);

    // Category off, member filter: matching bills where Cara is a
    // participant (Gym), showing every participant's share of them.
    const categoryReset = el.shadowRoot!.querySelector("#category-filter") as HTMLSelectElement;
    categoryReset.value = "";
    categoryReset.dispatchEvent(new Event("change"));
    await el.updateComplete;
    await el.updateComplete;
    const member = el.shadowRoot!.querySelector("#member-filter") as HTMLSelectElement;
    member.value = "c";
    member.dispatchEvent(new Event("change"));
    await el.updateComplete;
    await el.updateComplete;
    expect(donut()?.categories).toEqual(["leisure"]);
    expect(donut()?.values).toEqual([30_000]);
    expect(bars()?.rows.map((row) => [row.label, row.value])).toEqual([
      ["Alex", 15_000],
      ["Sam", 0],
      ["Cara", 15_000],
    ]);
    // The bill list follows the same filters.
    expect(text(el)).toContain("Gym");
    expect(text(el)).not.toContain("Power");
  });

  it("shows a no-matching-bills state when filters match nothing", async () => {
    const el = await screen((s) => {
      s.state.entries = [entry()];
      s.state.bills = [bill()];
    });
    const search = el.shadowRoot!.querySelector('input[type="search"]') as HTMLInputElement;
    search.value = "nothing like this";
    search.dispatchEvent(new Event("input"));
    await el.updateComplete;
    await el.updateComplete;
    const content = text(el);
    expect(content).toContain("· filtered");
    expect(content).toContain("No matching bills.");
    expect(el.shadowRoot!.querySelector("hp-donut")).toBeNull();
    expect(el.shadowRoot!.querySelector("hp-member-bars")).toBeNull();
  });

  it("omits the share line when the member is not in the bill's split", async () => {
    const el = await screen((s) => {
      s.state.bills = [
        bill({
          shares: { b: 99_500 },
          split: { method: "equal", participants: ["b"], values: [] },
        }),
      ];
    });
    expect(text(el)).not.toContain("Your share");
  });
});
