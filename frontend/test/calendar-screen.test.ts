/**
 * The Calendar screen (feedback round 2): the month grid lists the
 * bills due each day with their household amount, prev/next fetches
 * the neighbouring month, and the heading shows the month's total.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { HomePotStore } from "../src/store";
import type { PanelHass } from "../src/api";
import type { Entry, RosterMember, SessionInfo } from "../src/types";
import "../src/screens/calendar";
import type { ScreenCalendar } from "../src/screens/calendar";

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

function entry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: "e1",
    bill_id: "b1",
    due_date: "2027-03-15",
    name: "Rent",
    category: "housing",
    amount: 99_500,
    shares: { a: 54_500, b: 45_000 },
    overridden: false,
    ...overrides,
  };
}

interface Call {
  type: string;
  params: Record<string, unknown>;
}

function fakeHass(byMonth: Record<string, Entry[]>): {
  hass: PanelHass;
  calls: Call[];
} {
  const calls: Call[] = [];
  const hass = {
    callWS: vi.fn((message: Record<string, unknown>): Promise<unknown> => {
      const type = String(message["type"]);
      calls.push({ type, params: message });
      if (type === "homepot/month/get") {
        const year = Number(message["year"]);
        const month = Number(message["month"]);
        return Promise.resolve({
          year,
          month,
          entries: byMonth[`${year}-${month}`] ?? [],
        });
      }
      return Promise.resolve({});
    }),
    connection: {
      subscribeMessage: vi.fn((): Promise<() => void> => Promise.resolve(() => undefined)),
    },
  } as unknown as PanelHass;
  return { hass, calls };
}

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

async function screen(
  byMonth: Record<string, Entry[]>,
): Promise<{ el: ScreenCalendar; calls: Call[] }> {
  const { hass, calls } = fakeHass(byMonth);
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
  const el = document.createElement("screen-calendar") as ScreenCalendar;
  document.body.append(el);
  el.ctx = { store: s, navigate: vi.fn(), openDialog: vi.fn(), dismissDialog: vi.fn() };
  el.requestUpdate();
  await el.updateComplete;
  await el.updateComplete;
  return { el, calls };
}

function text(el: ScreenCalendar): string {
  return (el.shadowRoot?.textContent ?? "").replace(/\s+/g, " ");
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("calendar screen", () => {
  it("shows each day's bills with amounts and the month total", async () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const { el } = await screen({
      [`${year}-${month}`]: [
        entry({ id: "e1", name: "Rent", due_date: iso(year, month, 15), amount: 99_500 }),
        entry({
          id: "e2",
          name: "Electricity + Gas",
          due_date: iso(year, month, 15),
          amount: 12_000,
        }),
      ],
    });
    await vi.waitFor(() => {
      expect(text(el)).toContain("Rent");
    });
    const content = text(el);
    expect(content).toContain("£995.00");
    expect(content).toContain("Electricity + Gas");
    expect(content).toContain("£120.00");
    expect(content).toContain("£1,115.00 in bills this month");
    // Monday-first weekday header.
    const heads = [...el.shadowRoot!.querySelectorAll("thead th")].map((th) =>
      (th.textContent ?? "").trim(),
    );
    expect(heads).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    // The day cell carries the day number and the bills.
    const cells = [...el.shadowRoot!.querySelectorAll("td.day")].filter(
      (td) => td.querySelector(".num")?.textContent?.trim() === "15",
    );
    expect(cells).toHaveLength(1);
    expect(cells[0]?.textContent).toContain("Rent");
  });

  it("moves to the next and previous month", async () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
    const { el, calls } = await screen({
      [`${next.year}-${next.month}`]: [
        entry({
          id: "e2",
          name: "Insurance",
          due_date: iso(next.year, next.month, 10),
          amount: 20_000,
        }),
      ],
    });
    await vi.waitFor(() => expect(text(el)).toContain("No bills this month."));

    const nextBtn = el.shadowRoot!.querySelector(
      'button[aria-label="Next month"]',
    ) as HTMLButtonElement;
    nextBtn.click();
    await vi.waitFor(() => expect(text(el)).toContain("Insurance"));
    expect(
      calls.some(
        (c) =>
          c.type === "homepot/month/get" &&
          c.params["year"] === next.year &&
          c.params["month"] === next.month,
      ),
    ).toBe(true);
    expect(text(el)).toContain("£200.00 in bills this month");

    // Back again: the original (empty) month returns.
    const prevBtn = el.shadowRoot!.querySelector(
      'button[aria-label="Previous month"]',
    ) as HTMLButtonElement;
    prevBtn.click();
    await vi.waitFor(() => expect(text(el)).toContain("No bills this month."));
  });

  it("guards non-members like the other screens", async () => {
    const { el } = await screen({});
    await vi.waitFor(() => expect(text(el)).toContain("No bills this month."));
    const ctx = el.ctx;
    expect(ctx).not.toBeNull();
    if (ctx === null) {
      return;
    }
    ctx.store.state = { ...ctx.store.state, session: { member: null, is_admin: false } };
    el.requestUpdate();
    await el.updateComplete;
    expect(text(el)).toContain("not a HomePot member yet");
  });
});
