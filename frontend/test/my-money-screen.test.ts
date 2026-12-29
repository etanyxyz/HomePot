/**
 * The My money screen's left-over section (plan §4/§5, phase 7): the
 * two labelled views from ``summary/me``, the Monthly/Yearly switch
 * and the Sankey's flows (including the shortfall case).
 */

import { describe, expect, it, vi } from "vitest";

import { HomePotStore } from "../src/store";
import type { PanelHass } from "../src/api";
import type { ScreenContext } from "../src/context";
import type { Entry, Income, MySummary, RosterMember, SessionInfo } from "../src/types";
import "../src/screens/my-money";
import type { ScreenMyMoney } from "../src/screens/my-money";

const MEMBERS: RosterMember[] = [
  { id: "a", display_name: "Alex", colour: "#e63946", active: true },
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

function me(overrides: Partial<MySummary> = {}): MySummary {
  return {
    year: 2027,
    month: 3,
    income_monthly: 300_000,
    recurring_bill_share: 60_000,
    planned_goals: 20_000,
    leftover_monthly: 220_000,
    one_off_income: 50_000,
    one_off_bill_share: 10_000,
    leftover_this_month: 260_000,
    ...overrides,
  };
}

function entry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "e1",
    bill_id: "b1",
    due_date: "2027-03-01",
    name: "Rent",
    category: "housing",
    amount: 120_000,
    shares: { a: 60_000 },
    overridden: false,
    ...overrides,
  };
}

function income(overrides: Partial<Income> = {}): Income {
  return {
    id: "i1",
    member_id: "a",
    name: "Salary",
    amount: 300_000,
    one_off: false,
    frequency: "monthly",
    anchor_date: "2027-01-01",
    end_date: null,
    revision: 1,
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

async function screen(setup: (s: HomePotStore) => void): Promise<ScreenMyMoney> {
  const s = store();
  setup(s);
  const ctx: ScreenContext = {
    store: s,
    navigate: vi.fn(),
    openDialog: vi.fn(),
    dismissDialog: vi.fn(),
  };
  const el = document.createElement("screen-my-money") as ScreenMyMoney;
  document.body.append(el);
  el.ctx = ctx;
  el.requestUpdate();
  await el.updateComplete;
  await el.updateComplete;
  return el;
}

function text(el: ScreenMyMoney): string {
  return (el.shadowRoot?.textContent ?? "").replace(/\s+/g, " ");
}

interface SankeyProps {
  income: number;
  outflows: { label: string; value: number; colour: string }[];
}

describe("my-money left over", () => {
  it("renders both labelled views from summary/me", async () => {
    const el = await screen((s) => {
      s.state.me = me();
    });
    const content = text(el);
    expect(content).toContain("Left over");
    expect(content).toContain("Budget");
    expect(content).toContain("This month");
    // Monthly budget: 3000 - 600 - 200 = 2200.
    expect(content).toContain("£2,200.00");
    // This month adds the one-offs: 2200 + 500 - 100 = 2600.
    expect(content).toContain("£2,600.00");
    expect(content).toContain("£500.00");
  });

  it("shows the month's actual shares for the member", async () => {
    const el = await screen((s) => {
      s.state.entries = [entry()];
    });
    const content = text(el);
    expect(content).toContain("Your shares due");
    expect(content).toContain("£600.00");
    // Payment state is not tracked (feedback round 2).
    expect(content).not.toContain("Paid so far");
    expect(content).not.toContain("Still to pay");
  });

  it("scales the budget view to yearly on the switch", async () => {
    const el = await screen((s) => {
      s.state.me = me();
    });
    const yearly = [...el.shadowRoot!.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Yearly",
    );
    expect(yearly).toBeDefined();
    yearly?.click();
    el.requestUpdate();
    await el.updateComplete;
    await el.updateComplete;
    // 2200 × 12 = 26,400 per year.
    expect(text(el)).toContain("£26,400.00");
    expect(text(el)).toContain("Left over per year");
  });

  it("scales the Sankey to yearly with the Budget toggle", async () => {
    const el = await screen((s) => {
      s.state.me = me();
    });
    const yearly = [...el.shadowRoot!.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Yearly",
    );
    expect(yearly).toBeDefined();
    yearly?.click();
    el.requestUpdate();
    await el.updateComplete;
    await el.updateComplete;
    const sankey = el.shadowRoot!.querySelector("hp-sankey") as unknown as
      (SankeyProps & { income: number }) | null;
    expect(sankey?.income).toBe(300_000 * 12);
    expect(sankey?.outflows.map((flow) => [flow.label, flow.value])).toEqual([
      ["Recurring bills", 60_000 * 12],
      ["Planned goals", 20_000 * 12],
      ["Left over", 220_000 * 12],
    ]);
    expect(text(el)).toContain("Where the yearly income goes");
    // The This month table stays monthly; the Budget view is scaled.
    const thisMonth = el.shadowRoot!.querySelector('section[aria-label="This month view"]');
    expect(thisMonth?.textContent).toContain("£600.00");
    expect(thisMonth?.textContent).not.toContain("£7,200.00");
    const budget = el.shadowRoot!.querySelector('section[aria-label="Budget view"]');
    expect(budget?.textContent).toContain("£7,200.00");
  });

  it("feeds the Sankey with income, bills, goals and left over", async () => {
    const el = await screen((s) => {
      s.state.me = me();
    });
    const sankey = el.shadowRoot!.querySelector("hp-sankey") as unknown as
      (SankeyProps & { income: number }) | null;
    expect(sankey).not.toBeNull();
    expect(sankey?.income).toBe(300_000);
    expect(sankey?.outflows.map((flow) => [flow.label, flow.value])).toEqual([
      ["Recurring bills", 60_000],
      ["Planned goals", 20_000],
      ["Left over", 220_000],
    ]);
  });

  it("shows a shortfall flow when the month is negative", async () => {
    const el = await screen((s) => {
      s.state.me = me({
        income_monthly: 30_000,
        recurring_bill_share: 60_000,
        planned_goals: 20_000,
        leftover_monthly: -50_000,
        leftover_this_month: -50_000,
      });
    });
    const sankey = el.shadowRoot!.querySelector("hp-sankey") as unknown as SankeyProps | null;
    expect(sankey?.outflows.map((flow) => flow.label)).toContain("Shortfall");
    expect(sankey?.outflows.find((flow) => flow.label === "Shortfall")?.value).toBe(50_000);
    expect(text(el)).toContain("-£500.00");
  });

  it("hides the section until summary/me has arrived", async () => {
    const el = await screen(() => undefined);
    expect(text(el)).not.toContain("Left over");
    expect(el.shadowRoot!.querySelector("hp-sankey")).toBeNull();
  });

  it("shows the income's own repeat frequency when editing", async () => {
    const el = await screen((s) => {
      s.state.incomes = [income({ frequency: "annual" })];
    });
    const edit = [...el.shadowRoot!.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Edit",
    );
    expect(edit).toBeDefined();
    edit?.click();
    el.requestUpdate();
    await el.updateComplete;
    await el.updateComplete;
    const select = el.shadowRoot?.querySelector("#income-frequency") as HTMLSelectElement | null;
    expect(select).not.toBeNull();
    const chosen = [...(select as HTMLSelectElement).options].find((o) => o.selected)?.value;
    expect(chosen).toBe("annual");
  });

  it("confirms a successful income save with a Saved. status", async () => {
    const el = await screen((s) => {
      s.state.incomes = [income()];
    });
    const add = vi.spyOn(el.ctx!.store.api, "incomeCreate").mockResolvedValue({ income: income() });
    vi.spyOn(el.ctx!.store, "refresh").mockResolvedValue(undefined);

    // Open the editor and fill the required fields.
    const addButton = [...el.shadowRoot!.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "+ Add income",
    );
    addButton?.click();
    el.requestUpdate();
    await el.updateComplete;
    await el.updateComplete;
    const name = el.shadowRoot?.querySelector("#income-name") as HTMLInputElement;
    name.value = "Bonus";
    name.dispatchEvent(new Event("input", { bubbles: true }));
    const money = el.shadowRoot?.querySelector("hp-money-input");
    const amount = money?.shadowRoot?.querySelector("input") as HTMLInputElement;
    amount.value = "100";
    amount.dispatchEvent(new Event("input", { bubbles: true }));
    el.requestUpdate();
    await el.updateComplete;
    await el.updateComplete;

    const dialog = el.shadowRoot?.querySelector("hp-dialog") as HTMLElement;
    dialog.dispatchEvent(new CustomEvent("dialog-confirm"));
    el.requestUpdate();
    await el.updateComplete;
    await el.updateComplete;

    expect(add).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => {
      expect(text(el)).toContain("Saved.");
    });
  });
});
