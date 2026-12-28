/**
 * Typed WebSocket client for the HomePot commands (plan §3).
 *
 * Calls go through ``hass.callWS`` — the documented frontend API for
 * custom WebSocket commands — and every rejection is mapped onto the
 * plan's error codes so screens can react to ``conflict`` and friends
 * without touching HA's error shapes.
 */

import type {
  ApiErrorCode,
  Bill,
  Candidate,
  Contribution,
  Entry,
  Goal,
  HouseholdPot,
  Income,
  MySummary,
  NotifyTarget,
  RosterMember,
  SessionInfo,
  SettingsInfo,
  Split,
  TrendsSummary,
} from "./types";

/** The slice of HA's ``hass`` object the panel uses (plan §5: stable API only). */
export interface PanelHass {
  callWS<T>(message: Record<string, unknown>): Promise<T>;
  connection: {
    subscribeMessage<T>(
      callback: (message: T) => void,
      message: Record<string, unknown>,
    ): Promise<() => void>;
  };
}

/** An API failure with the plan's error code attached. */
export class HomePotApiError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.name = "HomePotApiError";
    this.code = code;
  }
}

const KNOWN_CODES: readonly string[] = [
  "not_loaded",
  "not_member",
  "forbidden",
  "not_found",
  "invalid",
  "conflict",
  "unauthorized",
];

/** Map whatever ``callWS`` rejected with onto a HomePotApiError. */
export function toApiError(err: unknown): HomePotApiError {
  if (err instanceof HomePotApiError) {
    return err;
  }
  const shaped = err as { code?: unknown; message?: unknown } | null;
  const code =
    typeof shaped?.code === "string" && KNOWN_CODES.includes(shaped.code)
      ? (shaped.code as ApiErrorCode)
      : "unknown";
  const message =
    typeof shaped?.message === "string" && shaped.message !== ""
      ? shaped.message
      : "Something went wrong.";
  return new HomePotApiError(code, message);
}

/** One typed wrapper per command group; identity comes from the connection. */
export class HomePotApi {
  constructor(private readonly hass: PanelHass) {}

  private async call<T>(type: string, params: Record<string, unknown> = {}): Promise<T> {
    try {
      return await this.hass.callWS<T>({ type, ...params });
    } catch (err) {
      throw toApiError(err);
    }
  }

  // --- Session -----------------------------------------------------------

  sessionGet(): Promise<SessionInfo> {
    return this.call<SessionInfo>("homepot/session/get");
  }

  /** Subscribe to change notifications; returns the unsubscribe. */
  async subscribe(onChanged: (area: string) => void): Promise<() => void> {
    return this.hass.connection.subscribeMessage<{ changed: string }>(
      (message) => onChanged(message.changed),
      { type: "homepot/subscribe" },
    );
  }

  // --- Members -----------------------------------------------------------

  roster(): Promise<{ members: RosterMember[] }> {
    return this.call("homepot/members/roster");
  }

  membersList(): Promise<{ members: SessionInfo["member"][] }> {
    return this.call("homepot/members/list");
  }

  candidates(): Promise<{ candidates: Candidate[] }> {
    return this.call("homepot/members/candidates");
  }

  setActive(haUserId: string, active: boolean): Promise<unknown> {
    return this.call("homepot/members/set_active", { ha_user_id: haUserId, active });
  }

  eraseMember(memberId: string): Promise<unknown> {
    return this.call("homepot/members/erase", { member_id: memberId });
  }

  // --- Own profile -------------------------------------------------------

  updateProfile(
    updates: Partial<
      Pick<
        NonNullable<SessionInfo["member"]>,
        | "display_name"
        | "colour"
        | "share_income_for_splits"
        | "notify_target"
        | "remind_days_before"
        | "remind_time"
      >
    >,
  ): Promise<unknown> {
    return this.call("homepot/profile/update", updates);
  }

  // --- Income (own only) ---------------------------------------------------

  incomesList(): Promise<{ incomes: Income[] }> {
    return this.call("homepot/incomes/list");
  }

  incomeCreate(income: {
    name: string;
    amount: number;
    one_off: boolean;
    frequency: string | null;
    anchor_date: string;
  }): Promise<{ income: Income }> {
    return this.call("homepot/incomes/create", income);
  }

  incomeUpdate(
    incomeId: string,
    revision: number,
    updates: Record<string, unknown>,
  ): Promise<{ income: Income }> {
    return this.call("homepot/incomes/update", {
      income_id: incomeId,
      revision,
      ...updates,
    });
  }

  incomeEnd(incomeId: string, endDate: string): Promise<{ income: Income }> {
    return this.call("homepot/incomes/end", { income_id: incomeId, end_date: endDate });
  }

  incomeDelete(incomeId: string): Promise<{ deleted: boolean }> {
    return this.call("homepot/incomes/delete", { income_id: incomeId });
  }

  // --- Bills ---------------------------------------------------------------

  billsList(): Promise<{ bills: Bill[] }> {
    return this.call("homepot/bills/list");
  }

  billCreate(bill: {
    name: string;
    category: string;
    amount: number;
    one_off: boolean;
    frequency: string | null;
    anchor_date: string;
    split: Split;
    notes?: string;
  }): Promise<{ bill: Bill }> {
    return this.call("homepot/bills/create", bill);
  }

  billUpdate(
    billId: string,
    revision: number,
    updates: Record<string, unknown>,
  ): Promise<{ bill: Bill }> {
    return this.call("homepot/bills/update", { bill_id: billId, revision, ...updates });
  }

  billEnd(billId: string, endDate: string): Promise<{ bill: Bill }> {
    return this.call("homepot/bills/end", { bill_id: billId, end_date: endDate });
  }

  billDelete(billId: string): Promise<{ deleted: boolean }> {
    return this.call("homepot/bills/delete", { bill_id: billId });
  }

  previewSplit(amount: number, split: Split): Promise<{ shares: Record<string, number> }> {
    return this.call("homepot/bills/preview_split", { amount, split });
  }

  // --- Month and entries ----------------------------------------------------

  monthGet(
    year?: number,
    month?: number,
  ): Promise<{ year: number; month: number; entries: Entry[] }> {
    return this.call("homepot/month/get", year === undefined ? {} : { year, month });
  }

  setSharePaid(entryId: string, memberId: string, paidOn?: string): Promise<{ entry: Entry }> {
    return this.call("homepot/entries/set_share_paid", {
      entry_id: entryId,
      member_id: memberId,
      ...(paidOn === undefined ? {} : { paid_on: paidOn }),
    });
  }

  entryUpdate(entryId: string, updates: Record<string, unknown>): Promise<{ entry: Entry }> {
    return this.call("homepot/entries/update", { entry_id: entryId, ...updates });
  }

  skipEntry(entryId: string): Promise<{ entry: Entry }> {
    return this.call("homepot/entries/skip", { entry_id: entryId });
  }

  // --- Goals ----------------------------------------------------------------

  goalsList(): Promise<{ goals: Goal[]; contributions: Contribution[] }> {
    return this.call("homepot/goals/list");
  }

  /**
   * Create a goal. The wire field is ``goal_type``: the message
   * envelope's own ``type`` key carries the command name, so the two
   * cannot share it. The response (and the stored record) uses
   * ``type``.
   */
  goalCreate(goal: {
    goal_type: Goal["type"];
    name: string;
    target: number;
    target_date: string;
    planned_monthly?: number | null;
    split?: Split;
  }): Promise<{ goal: Goal }> {
    return this.call("homepot/goals/create", goal);
  }

  goalUpdate(
    goalId: string,
    revision: number,
    updates: Record<string, unknown>,
  ): Promise<{ goal: Goal }> {
    return this.call("homepot/goals/update", { goal_id: goalId, revision, ...updates });
  }

  goalArchive(goalId: string): Promise<{ goal: Goal }> {
    return this.call("homepot/goals/archive", { goal_id: goalId });
  }

  goalDelete(goalId: string): Promise<{ deleted: boolean }> {
    return this.call("homepot/goals/delete", { goal_id: goalId });
  }

  /** A negative ``amount`` withdraws (plan §3). */
  contributionAdd(
    goalId: string,
    amount: number,
    date?: string,
    note?: string,
  ): Promise<{ contribution: Contribution }> {
    return this.call("homepot/goals/contributions/add", {
      goal_id: goalId,
      amount,
      ...(date === undefined ? {} : { date }),
      ...(note === undefined ? {} : { note }),
    });
  }

  /** Only the contributor may delete their own contribution. */
  contributionDelete(contributionId: string): Promise<{ deleted: boolean }> {
    return this.call("homepot/goals/contributions/delete", {
      contribution_id: contributionId,
    });
  }

  // --- Dashboard summaries -------------------------------------------------

  /** The pot for the current month (plan §3 Dashboard group). */
  summaryHousehold(): Promise<HouseholdPot> {
    return this.call("homepot/summary/household");
  }

  /** The caller's own left-over figures (own view only). */
  summaryMe(): Promise<MySummary> {
    return this.call("homepot/summary/me");
  }

  /** Bill totals per category for the last twelve months. */
  summaryTrends(): Promise<TrendsSummary> {
    return this.call("homepot/summary/trends");
  }

  // --- Settings and reminders (plan §6) ----------------------------------

  /** The household settings an admin manages (admin only). */
  settingsGet(): Promise<SettingsInfo> {
    return this.call("homepot/settings/get");
  }

  /** Turn the published sensors on or off (admin only). */
  settingsUpdate(publishSensors: boolean): Promise<SettingsInfo> {
    return this.call("homepot/settings/update", { publish_sensors: publishSensors });
  }

  /** The notify entities a member can pick as their reminder target. */
  notifyTargets(): Promise<{ targets: NotifyTarget[] }> {
    return this.call("homepot/notify/targets");
  }

  /** Erase every HomePot record — the only delete path (admin only, plan §7). */
  settingsEraseAll(): Promise<{ erased: boolean }> {
    return this.call("homepot/settings/erase_all");
  }
}
