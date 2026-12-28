/**
 * Goal projection helpers (plan §4).
 *
 * Mirrors ``custom_components/homepot/domain/goals.py`` so the editor
 * can show live figures before a save round-trip; the server remains
 * the source of truth (its figures ride along in every goal response).
 * Pure functions, unit-tested without a DOM (plan §9).
 */

import { PERCENT_TOTAL } from "./splits";
import type { Split } from "./types";

/** Whole months from today to the target month, inclusive of it. */
export function monthsUntil(targetIso: string, today: Date): number {
  const parts = targetIso.split("-").map(Number);
  const year = parts[0] ?? today.getFullYear();
  const month = parts[1] ?? 1;
  return (year - today.getFullYear()) * 12 + (month - (today.getMonth() + 1)) + 1;
}

/** Integer division rounded up, for positive denominators. */
function ceilDiv(numerator: number, denominator: number): number {
  return -Math.floor(-numerator / denominator);
}

export interface GoalSuggestion {
  monthlyPence: number;
  overdue: boolean;
}

/**
 * Suggested monthly contribution, never below 0:
 * ``ceil((target - saved) / months)``. A past target date is overdue.
 */
export function suggestMonthly(
  targetPence: number,
  savedPence: number,
  targetIso: string,
  today: Date,
): GoalSuggestion {
  const months = monthsUntil(targetIso, today);
  if (months <= 0) {
    return { monthlyPence: 0, overdue: true };
  }
  const remaining = targetPence - savedPence;
  if (remaining <= 0) {
    return { monthlyPence: 0, overdue: false };
  }
  return { monthlyPence: ceilDiv(remaining, months), overdue: false };
}

/** Progress towards the target, clamped to 0–100 for display. */
export function progressPercent(savedPence: number, targetPence: number): number {
  if (targetPence <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round((savedPence / targetPence) * 100)));
}

/** ``2027-09`` (month input) → ``2027-09-01`` (stored ISO date). */
export function monthValueToIso(monthValue: string): string {
  return `${monthValue}-01`;
}

/** ``2027-09-01`` (stored ISO date) → ``2027-09`` (month input). */
export function isoToMonthValue(iso: string): string {
  return iso.slice(0, 7);
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** ``2027-09-01`` → ``September 2027`` for human-readable targets. */
export function monthLabel(iso: string): string {
  const [year, month] = iso.split("-").map(Number);
  const name = MONTH_NAMES[(month ?? 1) - 1] ?? "";
  return `${name} ${year}`;
}

/**
 * The split problem for a *joint goal*, mirroring the server: an
 * ``amount`` split must total the planned monthly (the suggestion
 * itself moves as money comes in, so it cannot be a static total).
 * Returns ``null`` when the split is complete. Pure, so tests cover
 * it without a DOM.
 */
export function goalSplitProblem(
  goalType: "personal" | "joint",
  split: Split,
  plannedMonthly: number | null,
): string | null {
  if (split.participants.length === 0) {
    return "Choose at least one person.";
  }
  if (goalType !== "joint") {
    return null; // a personal goal's split is fixed to its owner
  }
  if (split.method === "percent") {
    if (split.values.length !== split.participants.length) {
      return "Every person needs a percentage.";
    }
    if (split.values.reduce((a, b) => a + b, 0) !== PERCENT_TOTAL) {
      return "Percentages must add up to 100%.";
    }
  } else if (split.method === "amount") {
    if (plannedMonthly === null) {
      return "An amount split needs a planned monthly figure to total.";
    }
    if (split.values.length !== split.participants.length) {
      return "Every person needs an amount.";
    }
    if (split.values.reduce((a, b) => a + b, 0) !== plannedMonthly) {
      return "Amounts must add up to the planned monthly figure.";
    }
  }
  return null;
}
