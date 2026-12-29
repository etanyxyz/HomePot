/**
 * The bill editor (plan §5): the Repeats select shows the bill's own
 * frequency (not the first option), unchecking One-off starts from
 * monthly, and a successful save confirms with "Saved.".
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { HomePotStore } from "../src/store";
import type { PanelHass } from "../src/api";
import type { Bill, RosterMember, SessionInfo } from "../src/types";
import "../src/screens/bill-edit";
import type { ScreenBillEdit } from "../src/screens/bill-edit";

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
    revision: 3,
    shares: { a: 54_500, b: 45_000 },
    ...overrides,
  };
}

/** One recorded ``callWS`` command. */
interface Call {
  type: string;
  params: Record<string, unknown>;
}

function fakeHass(responses: Record<string, unknown> = {}): {
  hass: PanelHass;
  calls: Call[];
} {
  const calls: Call[] = [];
  const map: Record<string, unknown> = {
    "homepot/session/get": SESSION,
    "homepot/summary/household": {
      year: 2027,
      month: 3,
      categories: [],
      total: 0,
      share: 0,
      needs_review: [],
      personal: { categories: [], total: 0, needs_review: [] },
    },
    "homepot/summary/me": { year: 2027, month: 3 },
    "homepot/summary/trends": { months: [] },
    "homepot/members/roster": { members: MEMBERS },
    "homepot/bills/list": { bills: [] },
    "homepot/month/get": { year: 2027, month: 3, entries: [] },
    ...responses,
  };
  const hass = {
    callWS: vi.fn((message: Record<string, unknown>): Promise<unknown> => {
      const type = String(message["type"]);
      calls.push({ type, params: message });
      return Promise.resolve(map[type] ?? {});
    }),
    connection: {
      subscribeMessage: vi.fn((): Promise<() => void> => Promise.resolve(() => undefined)),
    },
  } as unknown as PanelHass;
  return { hass, calls };
}

async function screen(
  billId: string | null,
  bills: Bill[],
  responses: Record<string, unknown> = {},
): Promise<{ el: ScreenBillEdit; calls: Call[] }> {
  const { hass, calls } = fakeHass({ "homepot/bills/list": { bills }, ...responses });
  const s = new HomePotStore(hass);
  s.state = {
    session: SESSION,
    roster: MEMBERS,
    bills,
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
  const el = document.createElement("screen-bill-edit") as ScreenBillEdit;
  document.body.append(el);
  el.billId = billId;
  el.ctx = { store: s, navigate: vi.fn(), openDialog: vi.fn(), dismissDialog: vi.fn() };
  el.requestUpdate();
  await el.updateComplete;
  await el.updateComplete;
  return { el, calls };
}

function text(el: ScreenBillEdit): string {
  return (el.shadowRoot?.textContent ?? "").replace(/\s+/g, " ");
}

function selectedOption(select: HTMLSelectElement): string | undefined {
  return [...select.options].find((option) => option.selected)?.value;
}

async function settle(el: ScreenBillEdit): Promise<void> {
  el.requestUpdate();
  await el.updateComplete;
  await el.updateComplete;
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("bill editor", () => {
  it("shows the bill's own repeat frequency, not the first option", async () => {
    const { el } = await screen("b1", [bill({ frequency: "monthly" })]);
    const select = el.shadowRoot?.querySelector("#bill-frequency") as HTMLSelectElement | null;
    expect(select).not.toBeNull();
    expect(selectedOption(select as HTMLSelectElement)).toBe("monthly");
  });

  it("defaults the frequency to monthly when unchecking One-off", async () => {
    const oneOff = bill({ one_off: true, frequency: null });
    const { el, calls } = await screen("b1", [oneOff], {
      "homepot/bills/update": { bill: bill({ frequency: "monthly", revision: 4 }) },
    });
    const checkbox = el.shadowRoot?.querySelector("#bill-oneoff") as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    checkbox.checked = false;
    checkbox.dispatchEvent(new Event("change", { bubbles: true }));
    await settle(el);

    const select = el.shadowRoot?.querySelector("#bill-frequency") as HTMLSelectElement | null;
    expect(select).not.toBeNull();
    expect(selectedOption(select as HTMLSelectElement)).toBe("monthly");

    el.shadowRoot
      ?.querySelector("form")
      ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await vi.waitFor(() => {
      expect(calls.some((c) => c.type === "homepot/bills/update")).toBe(true);
    });
    const update = calls.find((c) => c.type === "homepot/bills/update");
    expect(update?.params["frequency"]).toBe("monthly");
    expect(update?.params["one_off"]).toBe(false);
  });

  it("confirms a successful save with a Saved. status", async () => {
    const { el } = await screen("b1", [bill()], {
      "homepot/bills/update": { bill: bill({ revision: 4 }) },
    });
    expect(text(el)).not.toContain("Saved.");
    el.shadowRoot
      ?.querySelector("form")
      ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await vi.waitFor(() => {
      expect(text(el)).toContain("Saved.");
    });
    expect(el.shadowRoot?.querySelector('[role="status"]')?.textContent).toContain("Saved.");
  });
});
