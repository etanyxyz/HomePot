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
