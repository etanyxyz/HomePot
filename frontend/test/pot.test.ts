/**
 * The pot (feedback round 3): a glass jar SVG whose bands are inset,
 * gapped, bevelled and labelled per category, with the total in the
 * accessible label and the empty state showing an empty jar.
 */

import { afterEach, describe, expect, it } from "vitest";

import { categoryColor, shadeColor } from "../src/charts/palette";
import "../src/charts/pot";
import type { HpPot } from "../src/charts/pot";

const HOSTS: HTMLElement[] = [];

async function pot(
  categories: { category: string; total: number; share: number }[],
  total: number,
): Promise<HpPot> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  HOSTS.push(host);
  const el = document.createElement("hp-pot") as HpPot;
  el.categories = categories;
  el.total = total;
  host.appendChild(el);
  await el.updateComplete;
  return el;
}

afterEach(() => {
  for (const host of HOSTS.splice(0)) {
    host.remove();
  }
});

describe("hp-pot", () => {
  it("draws a glass jar with a filled band per category", async () => {
    const el = await pot(
      [
        { category: "housing", total: 100_000, share: 50_000 },
        { category: "utility", total: 50_000, share: 25_000 },
      ],
      150_000,
    );
    const svg = el.shadowRoot!.querySelector("svg")!;
    expect(svg.getAttribute("role")).toBe("img");
    expect(svg.getAttribute("aria-label")).toBe("The pot: £1,500.00 in bills this month.");
    // Two category groups, each with title + body + highlight + shade.
    const groups = [...svg.querySelectorAll("g")];
    expect(groups).toHaveLength(2);
    expect(groups.map((g) => g.querySelector("title")?.textContent)).toEqual([
      "housing: £1,000.00",
      "utility: £500.00",
    ]);
    for (const [index, group] of groups.entries()) {
      const paths = [...group.querySelectorAll("path")];
      expect(paths).toHaveLength(3);
      const colour = categoryColor(index === 0 ? "housing" : "utility");
      expect(paths[0]?.getAttribute("fill")).toBe(colour);
      expect(paths[1]?.getAttribute("fill")).toBe(
        shadeColor(colour, index === groups.length - 1 ? 0.45 : 0.28),
      );
      expect(paths[2]?.getAttribute("fill")).toBe(shadeColor(colour, -0.18));
    }
    // Glass glints over the layers, and the rim/mouth framing the jar.
    expect(svg.querySelectorAll('rect[fill="#ffffff"]').length).toBeGreaterThanOrEqual(2);
    expect(svg.querySelectorAll("ellipse").length).toBe(2);
  });

  it("shows an empty jar when there are no bills", async () => {
    const el = await pot([], 0);
    const svg = el.shadowRoot!.querySelector("svg")!;
    expect(svg.getAttribute("aria-label")).toBe("The pot: no bills this month.");
    expect(svg.querySelectorAll("g")).toHaveLength(0);
  });
});
