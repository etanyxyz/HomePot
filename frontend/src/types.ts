/**
 * Shared types mirroring the backend's allow-listed views (plan §3).
 *
 * Money is always an integer number of pence; ids are opaque strings;
 * dates are ISO ``YYYY-MM-DD``.
 */

/** Recurring frequencies, as stored and sent by the API (plan §4). */
export const FREQUENCIES = [
  { name: "weekly", label: "Weekly", perYear: 52 },
  { name: "fortnightly", label: "Fortnightly", perYear: 26 },
  { name: "every_4_weeks", label: "Every 4 weeks", perYear: 13 },
  { name: "monthly", label: "Monthly", perYear: 12 },
  { name: "quarterly", label: "Quarterly", perYear: 4 },
  { name: "annual", label: "Annual", perYear: 1 },
] as const;

export type FrequencyName = (typeof FREQUENCIES)[number]["name"];

/** How a bill or joint goal is divided (plan §3 data model). */
export type SplitMethod = "equal" | "income" | "percent" | "amount";

/** The split attached to a bill: method, ordered participants, weights. */
export interface Split {
  method: SplitMethod;
  participants: string[];
  /** Basis points for ``percent``, pence for ``amount``; empty otherwise. */
  values: number[];
}

/** Public member fields every active member may see (members/roster). */
export interface RosterMember {
  id: string;
  display_name: string;
  colour: string;
  active: boolean;
}

/** The caller's own member record (session/get, profile/update). */
export interface OwnMember {
  id: string;
  ha_user_id: string;
  display_name: string;
  colour: string;
  active: boolean;
  share_income_for_splits: boolean;
  notify_target: string | null;
  remind_days_before: number;
  remind_time: string;
}

export interface SessionInfo {
  member: OwnMember | null;
  is_admin: boolean;
}

/** An income record; ``frequency`` is null for a one-off. */
export interface Income {
  id: string;
  member_id: string;
  name: string;
  amount: number;
  one_off: boolean;
  frequency: FrequencyName | null;
  anchor_date: string;
  end_date: string | null;
  revision: number;
}

/** A bill definition. */
export interface Bill {
  id: string;
  name: string;
  category: string;
  amount: number;
  one_off: boolean;
  frequency: FrequencyName | null;
  anchor_date: string;
  end_date: string | null;
  split: Split;
  needs_review: boolean;
  notes: string;
  created: string;
  revision: number;
  /** member id → pence: each participant's share of the bill (server-computed). */
  shares: Record<string, number>;
}

/** One dated occurrence of a bill. */
export interface Entry {
  id: string;
  bill_id: string;
  due_date: string;
  name: string;
  category: string;
  amount: number;
  /** member id → pence */
  shares: Record<string, number>;
  /** Direct edit: recalculations leave it alone (plan §4). */
  overridden: boolean;
}

/** A HA user who could join (members/candidates, admin only). */
export interface Candidate {
  ha_user_id: string;
  name: string;
}

/** A savings goal with its projection figures (plan §3, §4). */
export interface Goal {
  id: string;
  /** Fixed at creation: a personal goal is private to its owner. */
  type: "personal" | "joint";
  owner_id: string;
  name: string;
  /** Target amount in pence. */
  target: number;
  /** First day of the target month (ISO). */
  target_date: string;
  planned_monthly: number | null;
  split: Split;
  archived: boolean;
  revision: number;
  /** Sum of contributions so far, in pence. */
  saved: number;
  /** Suggested monthly contribution to reach the target (pence). */
  suggested_monthly: number;
  overdue: boolean;
  /**
   * Each participant's slice of ``suggested_monthly`` under the split
   * method (joint goals only; null otherwise or when there is no
   * suggestion left to divide).
   */
  suggested_shares: Record<string, number> | null;
}

/** One money movement on a goal; negative amount = withdrawal. */
export interface Contribution {
  id: string;
  goal_id: string;
  member_id: string;
  amount: number;
  date: string;
  note: string;
}

/** One category row of the household pot (summary/household). */
export interface PotCategory {
  category: string;
  total: number;
  /** The caller's own share of the category's total (pence). */
  share: number;
}

/** A bill flagged "Needs review" (plan §4: income-split fallback). */
export interface ReviewBill {
  id: string;
  name: string;
}

/** One category row of the personal pot: the caller's own share of all
 * bills they can see in that category (pence). */
export interface PersonalPotCategory {
  category: string;
  total: number;
}

/** The caller's own expenses for the month: their share of shared bills
 * plus their own personal bills (feedback round 3). */
export interface PersonalPot {
  categories: PersonalPotCategory[];
  total: number;
  needs_review: ReviewBill[];
}

/** The Overview pots for one month (summary/household): the top-level
 * fields are the shared pot (household totals of shared bills plus the
 * caller's own share); ``personal`` is the caller's own pot. */
export interface HouseholdPot {
  year: number;
  month: number;
  categories: PotCategory[];
  total: number;
  /** The caller's own share of the shared bills (pence). */
  share: number;
  needs_review: ReviewBill[];
  personal: PersonalPot;
}

/** The caller's own left-over figures (summary/me, plan §4). */
export interface MySummary {
  year: number;
  month: number;
  /** Recurring income, averaged per month (pence). */
  income_monthly: number;
  /** Own monthly share of the recurring bills (pence). */
  recurring_bill_share: number;
  /** Own monthly planned goal contributions (pence). */
  planned_goals: number;
  /** income_monthly - recurring_bill_share - planned_goals. */
  leftover_monthly: number;
  /** Own one-off incomes anchored this month (pence). */
  one_off_income: number;
  /** Own shares of this month's one-off bills (pence). */
  one_off_bill_share: number;
  /** The this-month view: adds the one-off figures. */
  leftover_this_month: number;
}

/** One month of shared bill totals (summary/trends). */
export interface TrendMonth {
  year: number;
  month: number;
  total: number;
  /** category → pence, largest first. */
  by_category: Record<string, number>;
  /** The caller's own expenses for the month (personal scope). */
  personal?: {
    total: number;
    by_category: Record<string, number>;
  };
}

/** The last twelve months of bill totals (summary/trends). */
export interface TrendsSummary {
  months: TrendMonth[];
}

/** The household settings an admin manages (settings/get). */
export interface SettingsInfo {
  publish_sensors: boolean;
}

/** A notify entity a member can pick as their reminder target. */
export interface NotifyTarget {
  id: string;
  name: string;
}

/** The error codes the API uses (plan §3). */
export type ApiErrorCode =
  | "not_loaded"
  | "not_member"
  | "forbidden"
  | "not_found"
  | "invalid"
  | "conflict"
  | "unauthorized"
  | "unknown";
