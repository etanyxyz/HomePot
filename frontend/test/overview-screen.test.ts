/**
 * The Overview screen (plan §5, phase 7): the pot figures, the due
 * list badges, the needs-review card, the goal rings and the table
 * alternatives for the charts.
 */

import { describe, expect, it, vi } from "vitest";

import { HomePotStore } from "../src/store";
import type { PanelHass } from "../src/api";
import type { ScreenContext } from "../src/context";
import { daysFromNowIso, todayIso } from "../src/dates";
import type {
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
    categories: [{ category: "housing", total: 100_000, paid: 40_000 }],
    total: 100_000,
    paid: 40_000,
    needs_review: [],
    ...overrides,
  };
}

function entry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "e1",
    bill_id: "b1",
    due_date: todayIso(),
    name: "Rent",
    category: "housing",
    amount: 100_000,
    shares: { a: 50_000, b: 50_000 },
    paid: {},
    skipped: false,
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

  it("shows the pot figures and the still-to-pay remainder", async () => {
    const el = await screen((s) => {
      s.state.pot = pot();
    });
    const content = text(el);
    expect(content).toContain("The pot — March 2027");
    expect(content).toContain("£400.00");
    expect(content).toContain("£1,000.00");
    expect(content).toContain("£600.00 still to pay");
    expect(tag(el, "hp-pot")).not.toBeNull();
  });

  it("offers the next action when nothing is due", async () => {
    const el = await screen((s) => {
      s.state.pot = pot({ categories: [], total: 0, paid: 0 });
    });
    expect(text(el)).toContain("Nothing due this month.");
    expect(tag(el, "button")?.textContent).toContain("Add a bill");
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

  it("badges the due list by status, never by colour alone", async () => {
    const el = await screen((s) => {
      s.state.entries = [
        entry({
          id: "paid",
          name: "Paid one",
          due_date: daysFromNowIso(-10),
          paid: { a: "2027-03-01" },
        }),
        entry({ id: "overdue", name: "Late one", due_date: daysFromNowIso(-2) }),
        entry({ id: "soon", name: "Soon one", due_date: daysFromNowIso(3) }),
        entry({ id: "later", name: "Later one", due_date: daysFromNowIso(30) }),
        entry({ id: "skipped", name: "Skipped one", skipped: true, due_date: daysFromNowIso(5) }),
      ];
    });
    const content = text(el);
    expect(content).toContain("Paid ✓");
    expect(content).toContain("Overdue");
    expect(content).toContain("Due soon");
    expect(content).toContain("Due");
    expect(content).toContain("Skipped");
    // Sorted by due date: the overdue entry precedes the future ones.
    const names = [...el.shadowRoot!.querySelectorAll("li.row .name")].map((n) =>
      (n.textContent ?? "").trim(),
    );
    expect(names.indexOf("Paid one")).toBeLessThan(names.indexOf("Late one"));
    expect(names.indexOf("Late one")).toBeLessThan(names.indexOf("Soon one"));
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
