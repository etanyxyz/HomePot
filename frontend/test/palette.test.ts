/**
 * The chart palette (plan §5): every graphic fill must keep 3:1
 * contrast against both Home Assistant's light and dark card
 * backgrounds, and the category mapping must be deterministic.
 */

import { describe, expect, it } from "vitest";

import {
  DARK_CARD,
  FILL_ORDER,
  FILLS,
  LIGHT_CARD,
  categoryColor,
  contrastRatio,
  relativeLuminance,
  shadeColor,
} from "../src/charts/palette";

describe("contrast", () => {
  it("knows its own luminance bounds", () => {
    expect(relativeLuminance("#000000")).toBeCloseTo(0, 5);
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1, 5);
  });

  it("computes the classic black-on-white ratio", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
  });

  it("gives every fill at least 3:1 on the light card", () => {
    for (const [name, fill] of Object.entries(FILLS)) {
      expect(contrastRatio(fill, LIGHT_CARD), name).toBeGreaterThanOrEqual(3);
    }
  });

  it("gives every fill at least 3:1 on the dark card", () => {
    for (const [name, fill] of Object.entries(FILLS)) {
      expect(contrastRatio(fill, DARK_CARD), name).toBeGreaterThanOrEqual(3);
    }
  });

  it("documents why the raw honey token is not a fill", () => {
    // Plan §5: "check contrast of the tokens in both and adjust shades
    // if needed" — raw honey fails on white, which is why FILLS.honey
    // is a darker shade.
    expect(contrastRatio("#E9A23B", LIGHT_CARD)).toBeLessThan(3);
    expect(FILLS.honey).not.toBe("#E9A23B");
  });
});

describe("categoryColor", () => {
  it("is deterministic and case-insensitive", () => {
    expect(categoryColor("housing")).toBe(categoryColor("housing"));
    expect(categoryColor("Housing")).toBe(categoryColor("housing"));
  });

  it("always returns a palette fill", () => {
    for (const name of ["", "a", "housing", "utilities", "z", "🎉"]) {
      expect(FILL_ORDER).toContain(categoryColor(name));
    }
  });
});

describe("shadeColor", () => {
  it("mixes a colour toward white or black", () => {
    expect(shadeColor("#2a7d99", 0)).toBe("#2a7d99");
    expect(shadeColor("#2a7d99", 1)).toBe("#ffffff");
    expect(shadeColor("#2a7d99", -1)).toBe("#000000");
    expect(shadeColor("#000000", 0.5)).toBe("#808080");
    expect(shadeColor("#ffffff", -0.5)).toBe("#808080");
  });

  it("clamps amounts outside [-1, 1]", () => {
    expect(shadeColor("#2a7d99", 5)).toBe("#ffffff");
    expect(shadeColor("#2a7d99", -5)).toBe("#000000");
  });
});
