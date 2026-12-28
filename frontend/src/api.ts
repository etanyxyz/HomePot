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
  Entry,
  Income,
  RosterMember,
  SessionInfo,
  Split,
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
        "display_name" | "colour" | "share_income_for_splits" | "remind_days_before" | "remind_time"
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
}
