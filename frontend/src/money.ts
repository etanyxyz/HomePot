/**
 * Money parsing and formatting (plan §5).
 *
 * The API deals in integer pence; people type ``1,234.56``. Everything
 * here is pure so it is unit-tested without a DOM (plan §9).
 */

import { FREQUENCIES, type FrequencyName } from "./types";

/** Per-year occurrences for a frequency name; 0 for a one-off. */
export function perYear(frequency: FrequencyName | null): number {
  if (frequency === null) {
    return 0;
  }
  const found = FREQUENCIES.find((f) => f.name === frequency);
  return found ? found.perYear : 0;
}

/**
 * Parse what a person typed into pence.
 *
 * Accepts ``1,234.56``, ``1234.56``, ``1234`` and ``£1,234.56``;
 * commas (or spaces) are thousands separators and must group in threes,
 * with at most two decimals. Returns ``null`` for anything else
 * (empty, trailing separators, negatives, junk).
 */
export function parseMoney(input: string): number | null {
  const cleaned = input
    .trim()
    .replace(/^[£$€]\s*/, "")
    .replace(/ /g, ",");
  const grouped = /^\d{1,3}(,\d{3})+(\.\d{1,2})?$/;
  const plain = /^\d+(\.\d{1,2})?$/;
  if (!grouped.test(cleaned) && !plain.test(cleaned)) {
    return null;
  }
  const [whole, frac = ""] = cleaned.replace(/,/g, "").split(".");
  const pence = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return Number.isSafeInteger(pence) ? pence : null;
}

/** Format pence as ``1,234.56`` for display and inputs. */
export function formatPence(pence: number): string {
  const sign = pence < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(pence));
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const frac = (abs % 100).toString().padStart(2, "0");
  return `${sign}${whole}.${frac}`;
}

/** Format pence with a currency symbol: ``£1,234.56``; ``-£500.00``. */
export function formatMoney(pence: number): string {
  const sign = pence < 0 ? "-" : "";
  return `${sign}£${formatPence(Math.abs(Math.trunc(pence)))}`;
}

/**
 * Round a division half up, mirroring the backend's ``round_half_up_div``
 * (plan §4). Only used for display conversions; stored money never goes
 * through here.
 */
export function roundHalfUpDiv(numerator: number, denominator: number): number {
  if (denominator <= 0) {
    throw new RangeError("denominator must be positive");
  }
  const quotient = Math.floor(numerator / denominator);
  const remainder = numerator - quotient * denominator;
  return remainder * 2 >= denominator ? quotient + 1 : quotient;
}

/** Annual total of a recurring amount (plan §4: annual = amount × n). */
export function annualPence(amount: number, frequency: FrequencyName | null): number {
  return amount * perYear(frequency);
}

/** Monthly average of a recurring amount; ``null`` for a one-off. */
export function monthlyAveragePence(
  amount: number,
  frequency: FrequencyName | null,
): number | null {
  if (frequency === null) {
    return null;
  }
  return roundHalfUpDiv(annualPence(amount, frequency), 12);
}

/**
 * The "≈ £X/month · £Y/year" hint shown under every amount field as the
 * user types (plan §5). Empty for a one-off, which has no averages.
 */
export function conversionHint(amount: number | null, frequency: FrequencyName | null): string {
  if (amount === null || frequency === null) {
    return "";
  }
  const monthly = monthlyAveragePence(amount, frequency);
  const annual = annualPence(amount, frequency);
  if (monthly === null) {
    return "";
  }
  return `≈ ${formatMoney(monthly)}/month · ${formatMoney(annual)}/year`;
}
