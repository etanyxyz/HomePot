/**
 * The Goals screen (plan §9 frontend tests): cards, badges, the add
 * money dialog (withdrawal sends a negative amount), own-contributions
 * only delete, and the editor's joint-only split section.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { HomePotStore } from "../src/store";
import type { PanelHass } from "../src/api";
import type { ScreenContext } from "../src/context";
import type { Contribution, Goal, RosterMember, SessionInfo } from "../src/types";
import "../src/screens/goals";
import type { ScreenGoals } from "../src/screens/goals";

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

function contribution(overrides: Partial<Contribution> = {}): Contribution {
  return {
    id: "c1",
    goal_id: "g1",
    member_id: "a",
    amount: 40_000,
    date: "2027-03-01",
    note: "",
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

interface Ctx extends ScreenContext {
  opened: string[];
  dismissed: string[];
}

function ctx(store: HomePotStore): Ctx {
  const opened: string[] = [];
  const dismissed: string[] = [];
  return {
    store,
    navigate: vi.fn(),
    openDialog: (id: string) => {
      opened.push(id);
    },
    dismissDialog: (id: string) => {
      dismissed.push(id);
    },
    opened,
    dismissed,
  };
}

async function screen(
  goals: Goal[],
  contributions: Contribution[] = [],
): Promise<{ el: ScreenGoals; store: HomePotStore; ctx: Ctx }> {
  const s = store();
  s.state.goals = goals;
  s.state.contributions = contributions;
  const c = ctx(s);
  const el = document.createElement("screen-goals") as ScreenGoals;
  document.body.append(el);
  el.ctx = c;
  await settle(el);
  return { el, store: s, ctx: c };
}

/** Let pending Lit updates flush (twice: a re-render can schedule another). */
async function settle(el: ScreenGoals): Promise<void> {
  el.requestUpdate();
  await el.updateComplete;
  await el.updateComplete;
}

function text(el: ScreenGoals): string {
  return (el.shadowRoot?.textContent ?? "").replace(/\s+/g, " ");
}

function buttons(el: ScreenGoals): HTMLButtonElement[] {
  return [...el.shadowRoot!.querySelectorAll("button")];
}

function button(el: ScreenGoals, label: string): HTMLButtonElement {
  const found = buttons(el).find((b) => (b.textContent ?? "").trim().startsWith(label));
  if (found === undefined) {
    throw new Error(`no button starting with "${label}"`);
  }
  return found;
}

function dialog(el: ScreenGoals, titlePart: string): HTMLElement {
  const found = [...el.shadowRoot!.querySelectorAll("hp-dialog")].find((d) =>
    (d.getAttribute("title") ?? "").includes(titlePart),
  );
  if (found === undefined) {
    throw new Error(`no dialog titled ~"${titlePart}"`);
  }
  return found;
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("screen-goals", () => {
  it("shows the empty state with an invitation", async () => {
    const { el } = await screen([]);
    expect(text(el)).toContain("No goals yet.");
    expect(button(el, "Add your first goal")).toBeDefined();
  });

  it("renders a goal card with progress ring, badge and suggestion", async () => {
    const { el } = await screen([goal()]);
    expect(text(el)).toContain("Trip");
    expect(text(el)).toContain("Personal");
    expect(text(el)).toContain("£400.00 of £1,000.00");
    expect(text(el)).toContain("Suggested £60.00/month");
    expect(text(el)).toContain("December 2027");
    const ring = el.shadowRoot!.querySelector("hp-ring");
    expect(ring).not.toBeNull();
    const ringProps = ring as unknown as { fraction: number; caption: string };
    expect(ringProps.fraction).toBeCloseTo(0.4, 5);
    expect(ringProps.caption).toBe("40%");
  });

  it("projects a goal that is neither reached nor overdue", async () => {
    const { el } = await screen([goal({ target_date: "2099-12-01" })]);
    expect(text(el)).toContain("Projection at the suggested");
    expect(el.shadowRoot!.querySelector("hp-projection")).not.toBeNull();
  });

  it("hides the projection once reached or overdue", async () => {
    const { el } = await screen([
      goal({ id: "g1", name: "Done", saved: 200_000, suggested_monthly: 0 }),
      goal({ id: "g2", name: "Late", overdue: true, suggested_monthly: 0 }),
    ]);
    expect(el.shadowRoot!.querySelector("hp-projection")).toBeNull();
  });

  it("marks an overdue goal and a reached goal", async () => {
    const { el } = await screen([
      goal({ id: "g1", name: "Late", overdue: true, saved: 0, suggested_monthly: 0 }),
      goal({ id: "g2", name: "Done", saved: 200_000, suggested_monthly: 0 }),
    ]);
    expect(text(el)).toContain("Overdue");
    expect(text(el)).toContain("The target date has passed");
    expect(text(el)).toContain("Target reached");
  });

  it("keeps archived goals in their own section with Restore", async () => {
    const { el } = await screen([
      goal(),
      goal({ id: "g2", name: "Old", archived: true, saved: 5_000 }),
    ]);
    expect(text(el)).toContain("Archived");
    expect(button(el, "Restore")).toBeDefined();
    // The archived card offers no Add money of its own.
    const cards = [...el.shadowRoot!.querySelectorAll("li.card")];
    const archivedCard = cards.find((c) => c.textContent?.includes("Old"));
    expect(archivedCard?.querySelector("button.primary")).toBeNull();
  });

  it("opens the add money dialog through the panel", async () => {
    const { el, ctx: c } = await screen([goal()]);
    button(el, "Add money").click();
    await settle(el);
    expect(c.opened).toContain("goal-contribution");
    expect(text(el)).toContain("Withdraw");
  });

  it("sends a withdrawal as a negative amount", async () => {
    const { el, store: s } = await screen([goal()]);
    const add = vi
      .spyOn(s.api, "contributionAdd")
      .mockResolvedValue({ contribution: contribution() });
    vi.spyOn(s, "refresh").mockResolvedValue(undefined);

    button(el, "Add money").click();
    await settle(el);
    const dlg = dialog(el, "Add money");

    // Type 25 into the money input (its shadow input, like a user).
    const money = dlg.querySelector("hp-money-input");
    const input = money?.shadowRoot?.querySelector("input");
    expect(input).not.toBeNull();
    (input as HTMLInputElement).value = "25";
    (input as HTMLInputElement).dispatchEvent(new Event("input", { bubbles: true }));
    await settle(el);

    // Tick Withdraw, then confirm.
    const withdraw = dlg.querySelector<HTMLInputElement>("#goal-withdraw");
    expect(withdraw).not.toBeNull();
    (withdraw as HTMLInputElement).checked = true;
    (withdraw as HTMLInputElement).dispatchEvent(new Event("change", { bubbles: true }));
    await settle(el);
    dlg.dispatchEvent(new CustomEvent("dialog-confirm"));
    await settle(el);

    expect(add).toHaveBeenCalledTimes(1);
    expect(add.mock.calls[0]?.[0]).toBe("g1");
    expect(add.mock.calls[0]?.[1]).toBe(-2_500); // negative = withdrawal
  });

  it("offers Delete on a contribution only to its contributor", async () => {
    const { el } = await screen(
      [goal()],
      [
        contribution({ id: "c1", member_id: "a", amount: 30_000 }),
        contribution({ id: "c2", member_id: "b", amount: 10_000 }),
      ],
    );
    button(el, "History").click();
    await settle(el);
    const deletes = [...el.shadowRoot!.querySelectorAll(".contributions button")].filter(
      (b) => (b.textContent ?? "").trim() === "Delete",
    );
    expect(deletes).toHaveLength(1); // only Alex's own
    expect(text(el)).toContain("Sam"); // but Sam's contribution is visible
    expect(text(el)).toContain("£100.00");
  });

  it("shows the split editor only for joint goals", async () => {
    const { el } = await screen([]);
    button(el, "+ Add goal").click();
    await settle(el);
    const dlg = dialog(el, "Add goal");
    expect(dlg.querySelector("hp-split-editor")).toBeNull(); // personal by default

    const type = dlg.querySelector<HTMLSelectElement>('select[aria-label="Goal type"]');
    expect(type).not.toBeNull();
    (type as HTMLSelectElement).value = "joint";
    (type as HTMLSelectElement).dispatchEvent(new Event("change", { bubbles: true }));
    await settle(el);
    expect(dlg.querySelector("hp-split-editor")).not.toBeNull();
  });

  it("blocks saving a nameless goal with an error", async () => {
    const { el, store: s } = await screen([]);
    const create = vi.spyOn(s.api, "goalCreate");
    button(el, "+ Add goal").click();
    await settle(el);
    dialog(el, "Add goal").dispatchEvent(new CustomEvent("dialog-confirm"));
    await settle(el);
    expect(create).not.toHaveBeenCalled();
    expect(text(el)).toContain("Give the goal a name.");
  });

  it("never offers a type change when editing", async () => {
    const { el } = await screen([goal()]);
    button(el, "Edit").click();
    await settle(el);
    const dlg = dialog(el, "Edit goal");
    expect(dlg.querySelector('select[aria-label="Goal type"]')).toBeNull();
    expect((dlg.textContent ?? "").replace(/\s+/g, " ")).toContain("fixed at creation");
  });

  it("offers a date picker for the goal target and confirms the save", async () => {
    const { el, store: s } = await screen([]);
    const create = vi.spyOn(s.api, "goalCreate").mockResolvedValue({ goal: goal() });
    vi.spyOn(s, "refresh").mockResolvedValue(undefined);

    button(el, "+ Add goal").click();
    await settle(el);
    const dlg = dialog(el, "Add goal");
    const date = dlg.querySelector<HTMLInputElement>("#goal-target-date");
    expect(date).not.toBeNull();
    expect(date?.type).toBe("date");

    const name = dlg.querySelector<HTMLInputElement>("#goal-name") as HTMLInputElement;
    name.value = "Trip";
    name.dispatchEvent(new Event("input", { bubbles: true }));
    const money = dlg.querySelector("hp-money-input");
    const amount = money?.shadowRoot?.querySelector("input") as HTMLInputElement;
    amount.value = "1000";
    amount.dispatchEvent(new Event("input", { bubbles: true }));
    (date as HTMLInputElement).value = "2027-06-15";
    date?.dispatchEvent(new Event("change", { bubbles: true }));
    await settle(el);

    dlg.dispatchEvent(new CustomEvent("dialog-confirm"));
    await settle(el);

    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      name: "Trip",
      target: 100_000,
      target_date: "2027-06-15",
    });
    expect(text(el)).toContain("Saved.");
  });
});
