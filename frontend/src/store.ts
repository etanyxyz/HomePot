/**
 * Client-side state for the panel (plan §5).
 *
 * One store per loaded panel: it holds the session, roster, bills,
 * incomes and the viewed month's entries, and refetches on
 * subscription events and navigation — never because ``hass`` was
 * reassigned (plan §5: that happens on every state change).
 */

import { HomePotApi, type PanelHass } from "./api";
import type { Bill, Contribution, Entry, Goal, Income, RosterMember, SessionInfo } from "./types";

/** What the store knows right now. */
export interface HomePotState {
  /** null until the first load finishes. */
  session: SessionInfo | null;
  roster: RosterMember[];
  bills: Bill[];
  incomes: Income[];
  /** Entries for the currently viewed month. */
  entries: Entry[];
  /** Visible goals (joint + own personal) and their contributions. */
  goals: Goal[];
  contributions: Contribution[];
  month: { year: number; month: number };
  loading: boolean;
  /** Set when a load failed; screens show it with a retry. */
  error: string | null;
}

type Listener = (state: HomePotState) => void;

function currentMonth(): { year: number; month: number } {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export class HomePotStore {
  readonly api: HomePotApi;
  state: HomePotState = {
    session: null,
    roster: [],
    bills: [],
    incomes: [],
    entries: [],
    goals: [],
    contributions: [],
    month: currentMonth(),
    loading: true,
    error: null,
  };

  private listeners: Listener[] = [];
  private unsubscribe: (() => void) | null = null;
  private loadSeq = 0;

  constructor(hass: PanelHass) {
    this.api = new HomePotApi(hass);
  }

  /** Start listening and load everything the first screen needs. */
  async init(): Promise<void> {
    this.unsubscribe = await this.api.subscribe((area) => {
      void this.refresh(area);
    });
    await this.refresh("all");
  }

  /** Stop listening (called when the panel disconnects). */
  dispose(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.listeners = [];
  }

  subscribe(listener: Listener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private emit(): void {
    const state = this.state;
    for (const listener of [...this.listeners]) {
      listener(state);
    }
  }

  /** Surface a mutation failure on the current screen. */
  setError(message: string | null): void {
    this.patch({ error: message });
  }

  private patch(changes: Partial<HomePotState>): void {
    this.state = { ...this.state, ...changes };
    this.emit();
  }

  /**
   * Refetch after a change event or navigation. ``area`` is the
   * subscription's area name ("members", "bills", "incomes",
   * "entries", "goals") or "all". Private data only ever arrives from
   * the caller's own commands, never from these public listings.
   */
  async refresh(area: string): Promise<void> {
    const seq = ++this.loadSeq;
    this.patch({ loading: true, error: null });
    try {
      const session = await this.api.sessionGet();
      if (seq !== this.loadSeq) {
        return; // a newer refresh superseded this one
      }
      const changes: Partial<HomePotState> = { session };
      const wantsRoster =
        area === "all" || area === "members" || area === "bills" || area === "goals";
      const wantsBills = area === "all" || area === "bills";
      const wantsEntries =
        area === "all" || area === "bills" || area === "entries" || area === "incomes";
      const wantsGoals = area === "all" || area === "goals";
      if (wantsRoster || wantsBills) {
        const roster = await this.api.roster();
        if (seq !== this.loadSeq) {
          return;
        }
        changes.roster = roster.members;
        if (wantsBills) {
          const bills = await this.api.billsList();
          if (seq !== this.loadSeq) {
            return;
          }
          changes.bills = bills.bills;
        }
      }
      if (area === "all" || area === "incomes") {
        const incomes = await this.api.incomesList();
        if (seq !== this.loadSeq) {
          return;
        }
        changes.incomes = incomes.incomes;
      }
      if (wantsEntries) {
        const month = await this.api.monthGet(this.state.month.year, this.state.month.month);
        if (seq !== this.loadSeq) {
          return;
        }
        changes.entries = month.entries;
      }
      if (wantsGoals) {
        const goals = await this.api.goalsList();
        if (seq !== this.loadSeq) {
          return;
        }
        changes.goals = goals.goals;
        changes.contributions = goals.contributions;
      }
      this.patch({ ...changes, loading: false });
    } catch (err) {
      if (seq !== this.loadSeq) {
        return;
      }
      this.patch({
        loading: false,
        error: err instanceof Error ? err.message : "Something went wrong.",
      });
    }
  }

  /** Show a different month (plan §5: the Bills month switcher). */
  async setMonth(year: number, month: number): Promise<void> {
    this.patch({ month: { year, month } });
    const seq = ++this.loadSeq;
    try {
      const result = await this.api.monthGet(year, month);
      if (seq === this.loadSeq) {
        this.patch({ entries: result.entries });
      }
    } catch (err) {
      if (seq === this.loadSeq) {
        this.patch({ error: err instanceof Error ? err.message : "Something went wrong." });
      }
    }
  }

  /**
   * Refetch what a screen needs when the user navigates to it
   * (plan §5: refetch on navigation). Cheap listings only — private
   * data comes from the caller's own commands.
   */
  refreshForScreen(screen: string): Promise<void> {
    switch (screen) {
      case "bills":
      case "bill-edit":
        return this.refresh("bills");
      case "money":
        return this.refresh("incomes");
      case "goals":
        return this.refresh("goals");
      case "settings":
        return this.refresh("members");
      default:
        return this.refresh("all");
    }
  }

  /** Member display helpers used across screens. */
  memberName(memberId: string): string {
    return this.state.roster.find((m) => m.id === memberId)?.display_name ?? "Former member";
  }

  memberColour(memberId: string): string {
    return this.state.roster.find((m) => m.id === memberId)?.colour ?? "#888888";
  }
}
