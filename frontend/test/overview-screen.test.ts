/**
 * The Overview screen (plan §5, phase 7): the pot figures, the due
 * list badges, the needs-review card, the goal rings and the table
 * alternatives for the charts.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { HomePotStore } from "../src/store";
import type { PanelHass } from "../src/api";
import type { ScreenContext } from "../src/context";
import type {
  Bill,
  Entry,
  Goal,
  HouseholdPot,
  RosterMember,
  SessionInfo,
  TrendMonth,
} from "../src/types";
import "../src/screens/overview";
import type { ScreenOverview } from "../src/screens/overview";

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

function pot(overrides: Partial<HouseholdPot> = {}): HouseholdPot {
  return {
    year: 2027,
    month: 3,
    categories: [{ category: "housing", total: 100_000, share: 50_000 }],
    total: 100_000,
    share: 50_000,
    needs_review: [],
    personal: {
      categories: [{ category: "housing", total: 50_000 }],
      total: 50_000,
      needs_review: [],
    },
    ...overrides,
  };
}

function bill(overrides: Partial<Bill> = {}): Bill {
  return {
    id: "b1",
    name: "Rent",
    category: "housing",
    amount: 100_000,
    one_off: false,
    frequency: "monthly",
    anchor_date: "2027-03-01",
    end_date: null,
    split: { method: "equal", participants: ["a", "b"], values: [] },
    needs_review: false,
    notes: "",
    created: "2027-03-01",
    revision: 1,
    shares: { a: 50_000, b: 50_000 },
    ...overrides,
  };
}

function entry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "e1",
    bill_id: "b1",
    due_date: "2027-03-10",
    name: "Rent",
    category: "housing",
    amount: 100_000,
    shares: { a: 50_000, b: 50_000 },
    overridden: false,
    ...overrides,
  };
}

function goal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: "g1",
    type: "personal",
    owner_id: "a",
    name: "Trip",
    target: 100_000,
    target_date: "2027-12-01",
    planned_monthly: null,
    split: { method: "equal", participants: ["a"], values: [] },
    archived: false,
    revision: 1,
    saved: 40_000,
    suggested_monthly: 6_000,
    overdue: false,
    suggested_shares: null,
    ...overrides,
  };
}

const TRENDS: TrendMonth[] = [
  { year: 2027, month: 2, total: 50_000, by_category: { housing: 50_000 } },
  { year: 2027, month: 3, total: 100_000, by_category: { housing: 100_000 } },
];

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

function ctx(store: HomePotStore): ScreenContext {
  return { store, navigate: vi.fn(), openDialog: vi.fn(), dismissDialog: vi.fn() };
}

async function screen(setup: (s: HomePotStore) => void): Promise<ScreenOverview> {
  const s = store();
  setup(s);
  const el = document.createElement("screen-overview") as ScreenOverview;
  document.body.append(el);
  el.ctx = ctx(s);
  el.requestUpdate();
  await el.updateComplete;
  await el.updateComplete;
  return el;
}

function text(el: ScreenOverview): string {
  return (el.shadowRoot?.textContent ?? "").replace(/\s+/g, " ");
}

function tag(el: ScreenOverview, name: string): Element | null {
  return el.shadowRoot?.querySelector(name) ?? null;
}

afterEach(() => {
  localStorage.clear();
  document.body.innerHTML = "";
});

describe("overview screen", () => {
  it("shows the membership guards", async () => {
    const el = await screen((s) => {
      s.state.session = { member: null, is_admin: false };
    });
    expect(text(el)).toContain("not a HomePot member yet");

    const off = await screen((s) => {
      s.state.session = {
        ...SESSION,
        member: { ...SESSION.member!, active: false },
      };
    });
    expect(text(off)).toContain("turned off");
  });

  it("shows the pot's grand total for the month with a legend row", async () => {
    const el = await screen((s) => {
      s.state.pot = pot();
    });
    const content = text(el);
    expect(content).toContain("The pot — March 2027");
    expect(content).toContain("£1,000.00");
    expect(content).toContain("shared bills this month");
    expect(tag(el, "hp-pot")).not.toBeNull();
    // The legend row lists each category with its amount.
    const legend = el.shadowRoot!.querySelector(".pot-legend");
    expect(legend?.textContent).toContain("housing");
    expect(legend?.textContent).toContain("£1,000.00");
    // The table view lists categories, totals and the member's own share,
    // with a total row — no paid state.
    const table = el.shadowRoot!.querySelector("details table");
    const heads = [...(table?.querySelectorAll("thead th") ?? [])].map((th) =>
      (th.textContent ?? "").trim(),
    );
    expect(heads).toEqual(["Category", "Total", "Your share"]);
    const cells = [...(table?.querySelectorAll("tbody td") ?? [])].map((td) =>
      (td.textContent ?? "").trim(),
    );
    expect(cells).toEqual(["housing", "£1,000.00", "£500.00"]);
    const foot = [...(table?.querySelectorAll("tfoot th, tfoot td") ?? [])].map((c) =>
      (c.textContent ?? "").trim(),
    );
    expect(foot).toEqual(["Total", "£1,000.00", "£500.00"]);
    expect(content).not.toContain("paid");
  });

  it("offers the next action when there are no shared bills this month", async () => {
    const el = await screen((s) => {
      s.state.pot = pot({
        categories: [],
        total: 0,
        share: 0,
        personal: { categories: [], total: 0, needs_review: [] },
      });
    });
    expect(text(el)).toContain("No shared bills this month.");
    const buttons = [...el.shadowRoot!.querySelectorAll("button")];
    expect(buttons.some((b) => b.textContent?.includes("Add a bill"))).toBe(true);
  });

  it("lists the needs-review bills with guidance", async () => {
    const el = await screen((s) => {
      s.state.pot = pot({ needs_review: [{ id: "b1", name: "Rent" }] });
    });
    const content = text(el);
    expect(content).toContain("Needs review");
    expect(content).toContain("Rent");
    expect(content).toContain("Check split");
    expect(content).toContain("fell back to an equal split");
  });

  it("lists due entries in due-date order without status badges", async () => {
    const el = await screen((s) => {
      s.state.entries = [
        entry({ id: "late", name: "Late one", due_date: "2027-03-10" }),
        entry({ id: "soon", name: "Soon one", due_date: "2027-03-12" }),
        entry({ id: "later", name: "Later one", due_date: "2027-03-30" }),
      ];
    });
    const content = text(el);
    // Due-status badges are gone entirely (feedback round 3).
    expect(content).not.toContain("Overdue");
    expect(content).not.toContain("Due soon");
    const dueCard = el.shadowRoot!.querySelector('section[aria-label="Due this month"]');
    expect(dueCard?.querySelectorAll(".badge")).toHaveLength(0);
    // Payment state is not tracked (feedback round 2).
    expect(content).not.toContain("Paid");
    expect(content).not.toContain("Skipped");
    // Sorted by due date: the earliest entry precedes the later ones.
    const names = [
      ...el.shadowRoot!.querySelectorAll('section[aria-label="Due this month"] li.row .name'),
    ].map((n) => (n.textContent ?? "").trim());
    expect(names).toEqual(["Late one", "Soon one", "Later one"]);
  });

  it("switches pot, due list, donut and trends between shared and personal", async () => {
    const sharedPot = pot({
      personal: {
        categories: [
          { category: "housing", total: 50_000 },
          { category: "utility", total: 30_000 },
        ],
        total: 80_000,
        needs_review: [],
      },
    });
    const trend: TrendMonth = {
      year: 2027,
      month: 3,
      total: 100_000,
      by_category: { housing: 100_000 },
      personal: {
        total: 80_000,
        by_category: { housing: 50_000, utility: 30_000 },
      },
    };
    const el = await screen((s) => {
      s.state.pot = sharedPot;
      s.state.bills = [
        bill(),
        bill({
          id: "b2",
          name: "Phone",
          category: "utility",
          amount: 30_000,
          split: { method: "equal", participants: ["a"], values: [] },
          shares: { a: 30_000 },
        }),
      ];
      s.state.entries = [
        entry(),
        entry({
          id: "e2",
          bill_id: "b2",
          name: "Phone",
          category: "utility",
          amount: 30_000,
          shares: { a: 30_000 },
        }),
      ];
      s.state.trends = [trend];
    });
    // Shared is the default: shared bills only, shared totals.
    expect(text(el)).toContain("The pot — March 2027");
    expect(text(el)).toContain("shared bills this month");
    expect(text(el)).not.toContain("Phone");
    const sharedTable = el.shadowRoot!.querySelector("details table");
    const sharedHeads = [...(sharedTable?.querySelectorAll("thead th") ?? [])].map((th) =>
      (th.textContent ?? "").trim(),
    );
    expect(sharedHeads).toEqual(["Category", "Total", "Your share"]);

    // Switch to Personal: your share of all bills, including your own
    // personal bill.
    const personalButton = [...el.shadowRoot!.querySelectorAll(".scope-toggle button")].find(
      (b) => b.textContent?.trim() === "Personal",
    ) as HTMLButtonElement;
    personalButton.click();
    await el.updateComplete;
    await el.updateComplete;
    const personal = text(el);
    expect(personal).toContain("Your pot — March 2027");
    expect(personal).toContain("£800.00");
    expect(personal).toContain("your share of all bills this month");
    expect(personal).toContain("Phone");
    const personalTable = el.shadowRoot!.querySelector("details table");
    const personalHeads = [...(personalTable?.querySelectorAll("thead th") ?? [])].map((th) =>
      (th.textContent ?? "").trim(),
    );
    expect(personalHeads).toEqual(["Category", "Your share"]);
    const personalCells = [...(personalTable?.querySelectorAll("tbody td") ?? [])].map((td) =>
      (td.textContent ?? "").trim(),
    );
    expect(personalCells).toEqual(["housing", "£500.00", "utility", "£300.00"]);
    const donut = el.shadowRoot!.querySelector("hp-donut") as unknown as {
      values: number[];
    } | null;
    expect(donut?.values).toEqual([50_000, 30_000]);
    // The choice is remembered for the next visit.
    expect(localStorage.getItem("homepot.overview.scope")).toBe("personal");

    const again = await screen((s) => {
      s.state.pot = sharedPot;
    });
    expect(text(again)).toContain("Your pot — March 2027");
  });

  it("shows a ring per visible goal and hides archived ones", async () => {
    const el = await screen((s) => {
      s.state.goals = [goal(), goal({ id: "g2", name: "Car", archived: true })];
    });
    expect(el.shadowRoot?.querySelectorAll("hp-ring")).toHaveLength(1);
    const button = el.shadowRoot?.querySelector(".rings button");
    expect(button?.getAttribute("aria-label")).toContain("Trip: 40% saved");
  });

  it("ships table alternatives for the donut and the trends", async () => {
    const el = await screen((s) => {
      s.state.pot = pot();
      s.state.trends = TRENDS;
    });
    const details = [...el.shadowRoot!.querySelectorAll("details")];
    expect(details).toHaveLength(2);
    const content = text(el);
    expect(content).toContain("Table view");
    // The second table (trends) carries both months.
    const trendsTable = details[1]?.querySelector("table");
    expect(trendsTable?.querySelectorAll("tbody tr")).toHaveLength(2);
    expect(tag(el, "hp-donut")).not.toBeNull();
    expect(tag(el, "hp-stacked-bars")).not.toBeNull();
  });

  it("shows the error banner with a retry", async () => {
    const el = await screen((s) => {
      s.state.error = "boom";
    });
    expect(text(el)).toContain("boom");
    const buttons = [...el.shadowRoot!.querySelectorAll("button")];
    expect(buttons.some((b) => b.textContent?.trim() === "Retry")).toBe(true);
  });
});
