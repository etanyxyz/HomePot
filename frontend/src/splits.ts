/**
 * Client-side split maths for the split editor's live preview
 * (plan §5: "shows each person's share live and blocks Save until
 * totals match").
 *
 * This mirrors ``custom_components/homepot/domain/splits.py``; the
 * server remains the source of truth at save time. The ``income``
 * method cannot be previewed here (other members' income is private),
 * so the editor asks the API's ``bills/preview_split`` for that one.
 */

import type { SplitMethod } from "./types";

/** Basis points a complete percentage split must total (plan §4). */
export const PERCENT_TOTAL = 10_000;

/** Thrown when weights do not add up to the total, like the backend. */
export class SplitError extends Error {}

/**
 * Divide ``total`` by ``weights`` with the largest-remainder method:
 * halves to the largest remainder, ties by participant order; the parts
 * always sum to the total (plan §4).
 */
export function largestRemainder(total: number, weights: number[]): number[] {
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (weightSum <= 0) {
    throw new SplitError("weights must be positive");
  }
  const shares = weights.map((weight) => Math.floor((total * weight) / weightSum));
  const remainders = weights.map((weight) => (total * weight) % weightSum);
  let leftover = total - shares.reduce((a, b) => a + b, 0);
  const order = remainders
    .map((remainder, index) => ({ remainder, index }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .map((entry) => entry.index);
  for (const index of order) {
    if (leftover <= 0) {
      break;
    }
    shares[index] = (shares[index] ?? 0) + 1;
    leftover -= 1;
  }
  return shares;
}

/** Member id → pence for one preview; mirrors the backend per method. */
export function computeShares(
  method: SplitMethod,
  total: number,
  participants: string[],
  values: number[],
  incomeByMember: Record<string, number> = {},
): Record<string, number> {
  if (participants.length === 0) {
    throw new SplitError("a split needs at least one participant");
  }
  let weights: number[];
  if (method === "equal") {
    weights = participants.map(() => 1);
  } else if (method === "percent") {
    weights = values;
  } else if (method === "amount") {
    return Object.fromEntries(participants.map((id, i) => [id, values[i] ?? 0]));
  } else {
    const incomes = participants.map((id) => incomeByMember[id] ?? 0);
    if (incomes.some((income) => income < 0)) {
      throw new SplitError("income cannot be negative");
    }
    if (incomes.reduce((a, b) => a + b, 0) === 0) {
      // Nobody shares income data: fall back to equal, like the server.
      weights = participants.map(() => 1);
    } else {
      weights = incomes;
    }
  }
  const pence = largestRemainder(total, weights);
  return Object.fromEntries(participants.map((id, i) => [id, pence[i] ?? 0]));
}

/**
 * Validate a split before saving; returns a human-readable problem or
 * ``null`` when the split is complete (plan §5: block Save until the
 * totals match). Mirrors the API's pre-mutation validation.
 */
export function validateSplit(
  method: SplitMethod,
  participants: string[],
  values: number[],
  total: number,
): string | null {
  if (participants.length === 0) {
    return "Choose at least one person.";
  }
  if (method === "percent") {
    if (values.length !== participants.length) {
      return "Every person needs a percentage.";
    }
    const sum = values.reduce((a, b) => a + b, 0);
    if (sum !== PERCENT_TOTAL) {
      return `Percentages must add up to 100% (${(sum / 100).toFixed(2)}% so far).`;
    }
  } else if (method === "amount") {
    if (values.length !== participants.length) {
      return "Every person needs an amount.";
    }
    const sum = values.reduce((a, b) => a + b, 0);
    if (sum !== total) {
      return "Amounts must add up to the bill total.";
    }
  }
  return null;
}
