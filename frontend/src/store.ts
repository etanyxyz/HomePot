/**
 * Client-side state for the panel (plan §5).
 *
 * One store per loaded panel: it holds the session, roster, bills,
 * incomes and the viewed month's entries, and refetches on
 * subscription events and navigation — never because ``hass`` was
 * reassigned (plan §5: that happens on every state change).
 */

import { HomePotApi, HomePotApiError, type PanelHass } from "./api";
import type {
  Bill,
  Contribution,
  Entry,
  Goal,
  HouseholdPot,
  Income,
  MySummary,
  RosterMember,
  SessionInfo,
  TrendMonth,
} from "./types";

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
  /** The household pot for the current month (Overview). */
  pot: HouseholdPot | null;
  /** The caller's own left-over figures (My money). */
  me: MySummary | null;
  /** The last twelve months of bill totals (Overview trends). */
  trends: TrendMonth[];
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
    pot: null,
    me: null,
    trends: [],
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
   * "entries", "goals", "settings") or "all". Private data only ever
   * arrives from the caller's own commands, never from these public
   * listings.
   *
   * The three dashboard summaries refetch on *every* refresh: the pot
   * and left-over figures must stay current after any change (plan §9
   * journey #5), and they are cheap read-only aggregates.
   *
   * Membership errors (``not_member`` / ``forbidden``) degrade to the
   * empty view: a turned-off member — or an admin who is not a member
   * yet — still gets the shell and, for admins, the member management,
   * instead of a panel that fails to load (plan §3).
   */
  async refresh(area: string): Promise<void> {
    const seq = ++this.loadSeq;
    this.patch({ loading: true, error: null });
    try {
      const [session, pot, me, trends] = await Promise.all([
        this.api.sessionGet(),
        this.degraded<HouseholdPot | null>(() => this.api.summaryHousehold(), null),
        this.degraded<MySummary | null>(() => this.api.summaryMe(), null),
        this.degraded(() => this.api.summaryTrends(), { months: [] }),
      ]);
      if (seq !== this.loadSeq) {
        return; // a newer refresh superseded this one
      }
      const changes: Partial<HomePotState> = {
        session,
        pot,
        me,
        trends: trends.months,
      };
      const wantsRoster =
        area === "all" || area === "members" || area === "bills" || area === "goals";
      const wantsBills = area === "all" || area === "bills";
      const wantsEntries =
        area === "all" || area === "bills" || area === "entries" || area === "incomes";
      const wantsGoals = area === "all" || area === "goals";
      if (wantsRoster || wantsBills) {
        const roster = await this.degraded(() => this.api.roster(), { members: [] });
        if (seq !== this.loadSeq) {
          return;
        }
        changes.roster = roster.members;
        if (wantsBills) {
          const bills = await this.degraded(() => this.api.billsList(), { bills: [] });
          if (seq !== this.loadSeq) {
            return;
          }
          changes.bills = bills.bills;
        }
      }
      if (area === "all" || area === "incomes") {
        const incomes = await this.degraded(() => this.api.incomesList(), {
          incomes: [],
        });
        if (seq !== this.loadSeq) {
          return;
        }
        changes.incomes = incomes.incomes;
      }
      if (wantsEntries) {
        const month = await this.degraded(
          () => this.api.monthGet(this.state.month.year, this.state.month.month),
          { year: this.state.month.year, month: this.state.month.month, entries: [] },
        );
        if (seq !== this.loadSeq) {
          return;
        }
        changes.entries = month.entries;
      }
      if (wantsGoals) {
        const goals = await this.degraded(() => this.api.goalsList(), {
          goals: [],
          contributions: [],
        });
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

  /**
   * ``call()`` unless it fails with a membership error, in which case
   * the empty ``fallback`` stands in; anything else propagates.
   */
  private async degraded<T>(call: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await call();
    } catch (err) {
      if (
        err instanceof HomePotApiError &&
        (err.code === "not_member" || err.code === "forbidden")
      ) {
        return fallback;
      }
      throw err;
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
      case "overview":
        // The pot and the due list are always the *current* month, so
        // leaving a past month in the Bills switcher must not leak here.
        this.patch({ month: currentMonth() });
        return this.refresh("all");
      case "bills":
      case "bill-edit":
        return this.refresh("bills");
      case "calendar":
        // The calendar fetches its own month; a full refresh keeps the
        // store's summaries (and its own entries) current too.
        return this.refresh("all");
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
