/**
 * The split editor component (plan §9 frontend tests): live shares and
 * the rule that Save stays blocked until the totals match.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import "../src/components/split-editor";
import type { HpSplitEditor } from "../src/components/split-editor";
import type { RosterMember, Split } from "../src/types";

const MEMBERS: RosterMember[] = [
  { id: "a", display_name: "Alex", colour: "#e63946", active: true },
  { id: "b", display_name: "Sam", colour: "#2a9d8f", active: true },
];

function editor(split: Split, amount = 100000): HpSplitEditor {
  const el = document.createElement("hp-split-editor") as HpSplitEditor;
  el.members = MEMBERS;
  el.amount = amount;
  el.value = split;
  document.body.append(el);
  return el;
}

/** Let pending Lit updates flush. */
async function settle(el: HpSplitEditor): Promise<void> {
  await el.updateComplete;
  await el.updateComplete;
}

function checkboxes(el: HpSplitEditor): HTMLInputElement[] {
  return [...el.shadowRoot!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
}

function tick(el: HpSplitEditor, index: number): void {
  const box = checkboxes(el)[index];
  if (box === undefined) {
    throw new Error(`no checkbox ${index}`);
  }
  box.checked = true;
  box.dispatchEvent(new Event("change", { bubbles: true }));
}

function shareTexts(el: HpSplitEditor): string[] {
  return [...el.shadowRoot!.querySelectorAll(".share")].map((s) => (s.textContent ?? "").trim());
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("hp-split-editor", () => {
  it("shows live equal shares as the user picks people", async () => {
    const el = editor({ method: "equal", participants: [], values: [] });
    await settle(el);
    expect(shareTexts(el)).toEqual([]);

    tick(el, 0);
    await settle(el);
    expect(shareTexts(el)).toEqual(["£1,000.00"]); // one person takes all

    tick(el, 1);
    await settle(el);
    expect(shareTexts(el)).toEqual(["£500.00", "£500.00"]);
    expect(el.value.participants).toEqual(["a", "b"]);
  });

  it("blocks an incomplete percent split and reports the problem", async () => {
    const el = editor({
      method: "percent",
      participants: ["a", "b"],
      values: [7000, 2000],
    });
    await settle(el);
    expect(el.problem()).toMatch(/100%/);

    const events: { valid: boolean; problem: string | null }[] = [];
    el.addEventListener("split-change", (event) => {
      events.push((event as CustomEvent).detail);
    });

    // Fix the second weight to 30% through its number input.
    const numbers = [...el.shadowRoot!.querySelectorAll<HTMLInputElement>('input[type="number"]')];
    numbers[1]!.value = "30";
    numbers[1]!.dispatchEvent(new Event("input", { bubbles: true }));
    await settle(el);
    expect(el.problem()).toBeNull();
    expect(events.at(-1)?.valid).toBe(true);
    expect(shareTexts(el)).toEqual(["£700.00", "£300.00"]);
  });

  it("blocks an amount split that does not total the bill", async () => {
    const el = editor({ method: "amount", participants: ["a", "b"], values: [7000, 2000] }, 10000);
    await settle(el);
    expect(el.problem()).toMatch(/add up/);
  });

  it("accepts amounts that total the bill", async () => {
    const el = editor({ method: "amount", participants: ["a", "b"], values: [7000, 3000] }, 10000);
    await settle(el);
    expect(el.problem()).toBeNull();
    expect(shareTexts(el)).toEqual(["£70.00", "£30.00"]);
  });

  it("requires at least one participant", async () => {
    const el = editor({ method: "equal", participants: [], values: [] });
    await settle(el);
    expect(el.problem()).toMatch(/at least one/);
  });

  it("uses the injected preview for income splits", async () => {
    vi.useFakeTimers();
    const preview = vi.fn().mockResolvedValue({ a: 60000, b: 40000 });
    const el = editor({ method: "income", participants: ["a", "b"], values: [] });
    el.previewIncome = preview;
    // The preview is debounced by 250 ms; advance past the window.
    await vi.advanceTimersByTimeAsync(300);
    await el.updateComplete;
    expect(preview).toHaveBeenCalledTimes(1);
    expect(shareTexts(el)).toEqual(["£600.00", "£400.00"]);
    expect(el.problem()).toBeNull();
  });
});
