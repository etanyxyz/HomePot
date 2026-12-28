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
  /** member id → ISO date paid */
  paid: Record<string, string>;
  skipped: boolean;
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
