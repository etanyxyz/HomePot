/**
 * Chart geometry (plan §5): pure maths for the pot, donut, stacked
 * bars, member bars, Sankey, ring and projection line.
 */

import { describe, expect, it } from "vitest";

import { shortMonthLabel } from "../src/dates";
import {
  arcStrokePath,
  donutLayout,
  hBarGeometry,
  pointsAttr,
  polarToCartesian,
  potLayerGeometry,
  projectionGeometry,
  sankeyLayout,
  sankeyRibbonPath,
  stackedBarGeometry,
} from "../src/charts/geometry";

/** Indexed access that satisfies ``noUncheckedIndexedAccess``. */
function at<T>(items: T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new Error(`index ${index} out of range`);
  }
  return item;
}

describe("polarToCartesian", () => {
  it("starts at 12 o'clock and runs clockwise", () => {
    expect(polarToCartesian(60, 60, 44, 0)).toEqual({ x: 60, y: 16 });
    const right = polarToCartesian(60, 60, 44, 90);
    expect(right.x).toBeCloseTo(104, 5);
    expect(right.y).toBeCloseTo(60, 5);
    const bottom = polarToCartesian(60, 60, 44, 180);
    expect(bottom.x).toBeCloseTo(60, 5);
    expect(bottom.y).toBeCloseTo(104, 5);
  });
});

describe("arcStrokePath", () => {
  it("draws a half turn without the large-arc flag", () => {
    const d = arcStrokePath(60, 60, 44, 0, 180);
    expect(d).toMatch(/^M 60 16 A 44 44 0 0 1 60 104$/);
  });

  it("sets the large-arc flag past a half turn", () => {
    const d = arcStrokePath(60, 60, 44, 0, 270);
    expect(d).toContain("A 44 44 0 1 1");
  });

  it("returns null for a full turn (the caller draws a circle)", () => {
    expect(arcStrokePath(60, 60, 44, 0, 360)).toBeNull();
    expect(arcStrokePath(60, 60, 44, 90, 450)).toBeNull();
  });
});

describe("donutLayout", () => {
  it("is null when everything is zero or absent", () => {
    expect(donutLayout([])).toBeNull();
    expect(donutLayout([0, 0])).toBeNull();
  });

  it("splits proportions clockwise from 12 o'clock", () => {
    const segments = donutLayout([0, 50, 50]);
    expect(segments).not.toBeNull();
    expect(segments).toHaveLength(2); // zeros dropped
    expect(segments?.[0]).toEqual({ fraction: 0.5, startDeg: 0, endDeg: 180 });
    expect(segments?.[1]).toEqual({ fraction: 0.5, startDeg: 180, endDeg: 360 });
  });

  it("gives a single positive value the full turn", () => {
    expect(donutLayout([100])).toEqual([{ fraction: 1, startDeg: 0, endDeg: 360 }]);
  });
});

describe("potLayerGeometry", () => {
  const interior = { x: 0, y: 0, width: 100, height: 200 };
  const corners = (path: string): number => (path.match(/Q/g) ?? []).length;

  it("is empty when there is nothing to show", () => {
    expect(potLayerGeometry([], interior)).toEqual([]);
    expect(potLayerGeometry([{ total: 0 }], interior)).toEqual([]);
  });

  it("stacks bottom-up with proportional heights and a gap between bands", () => {
    const layers = potLayerGeometry([{ total: 60 }, { total: 40 }], interior);
    expect(layers).toHaveLength(2);
    // Interior height 200 less one 3-unit gap: 197 split 60:40.
    expect(layers[0]?.y).toBeCloseTo(200 - 118.2, 5);
    expect(layers[0]?.height).toBeCloseTo(118.2, 5);
    expect(layers[0]?.total).toBe(60);
    expect(layers[1]?.y).toBeCloseTo(0, 5);
    expect(layers[1]?.height).toBeCloseTo(78.8, 5);
    // The gap sits between the bottom band and the one above it.
    const gap = (layers[0]?.y ?? 0) - ((layers[1]?.y ?? 0) + (layers[1]?.height ?? 0));
    expect(gap).toBeCloseTo(3, 5);
  });

  it("rounds the lowest band's bottom corners and the top band's top", () => {
    const layers = potLayerGeometry([{ total: 60 }, { total: 40 }], interior);
    // Bottom band: two rounded bottom corners, square top.
    expect(corners(at(layers, 0).path)).toBe(2);
    // Top band: two rounded top corners, square bottom.
    expect(corners(at(layers, 1).path)).toBe(2);
    // A single band gets both.
    const single = potLayerGeometry([{ total: 100 }], interior);
    expect(corners(at(single, 0).path)).toBe(4);
    // The bevel strips carry the same corners as their band.
    expect(corners(at(layers, 0).highlightPath)).toBe(0);
    expect(corners(at(layers, 0).shadePath)).toBe(2);
    expect(corners(at(layers, 1).highlightPath)).toBe(2);
    expect(corners(at(layers, 1).shadePath)).toBe(0);
  });

  it("keeps a tiny category visible with a minimum band height", () => {
    const layers = potLayerGeometry([{ total: 9999 }, { total: 1 }], interior);
    expect(layers).toHaveLength(2);
    // The 1-in-10000 band would be a fraction of a unit; it gets the
    // 6-unit minimum and the big band takes the rest (197 - 6 = 191).
    expect(layers[1]?.height).toBeCloseTo(6, 5);
    expect(layers[0]?.height).toBeCloseTo(191, 5);
    expect(layers[1]?.y).toBeCloseTo(0, 5);
    expect(layers[0]?.y).toBeCloseTo(9, 5);
  });

  it("drops zero-total layers and fills the interior for one band", () => {
    const layers = potLayerGeometry([{ total: 100 }, { total: 0 }], interior);
    expect(layers).toHaveLength(1);
    expect(at(layers, 0).y).toBe(0);
    expect(at(layers, 0).height).toBe(200);
    expect(at(layers, 0).total).toBe(100);
  });
});

describe("stackedBarGeometry", () => {
  const plot = { x: 0, y: 0, width: 200, height: 100 };

  it("is empty for no months", () => {
    expect(stackedBarGeometry([], ["a"], plot)).toEqual([]);
  });

  it("scales to the largest month and stacks bottom-up", () => {
    const bars = stackedBarGeometry(
      [{ by_category: { a: 100 } }, { by_category: { a: 30, b: 70 } }, { by_category: {} }],
      ["a", "b"],
      plot,
    );
    expect(bars).toHaveLength(3);
    const slot = 200 / 3;
    expect(at(bars, 0).x).toBeCloseTo((slot - slot * 0.7) / 2, 5);
    expect(at(bars, 0).segments).toEqual([{ category: "a", y: 0, height: 100, value: 100 }]);
    // Second month: a (30) at the bottom, b (70) on top of it.
    expect(at(bars, 1).segments).toEqual([
      { category: "a", y: 70, height: 30, value: 30 },
      { category: "b", y: 0, height: 70, value: 70 },
    ]);
    expect(at(bars, 2).segments).toEqual([]);
  });

  it("renders an all-zero window as empty bars, not a crash", () => {
    const bars = stackedBarGeometry([{ by_category: {} }], ["a"], plot);
    expect(bars).toHaveLength(1);
    expect(at(bars, 0).segments).toEqual([]);
  });
});

describe("hBarGeometry", () => {
  const plot = { x: 0, y: 0, width: 200, height: 80 };

  it("is empty for no rows", () => {
    expect(hBarGeometry([], plot)).toEqual([]);
  });

  it("scales to the largest value and never goes negative", () => {
    const bars = hBarGeometry([50, 100, -10], plot);
    expect(at(bars, 0).width).toBe(100);
    expect(at(bars, 1).width).toBe(200);
    expect(at(bars, 2).width).toBe(0);
    expect(at(bars, 1).y).toBeGreaterThan(at(bars, 0).y);
  });
});

describe("sankey", () => {
  it("builds a cubic ribbon path", () => {
    expect(sankeyRibbonPath(0, 0, 100, 50, 10)).toBe(
      "M 0 0 C 50 0, 50 50, 100 50 L 100 60 C 50 60, 50 10, 0 10 Z",
    );
  });

  it("lays out income and outflows with gaps", () => {
    const layout = sankeyLayout(
      100,
      [
        { label: "bills", value: 60 },
        { label: "zero", value: 0 },
        { label: "goals", value: 40 },
      ],
      { x: 0, y: 0, width: 300, height: 200 },
      10,
      10,
    );
    // Scale fits the taller column minus the gap: (200-10)/100 = 1.9.
    expect(layout.left).toEqual({ y: 0, height: 190 });
    expect(layout.rights).toEqual([
      { label: "bills", value: 60, y: 0, height: 114 },
      { label: "goals", value: 40, y: 124, height: 76 },
    ]);
    expect(layout.ribbons).toHaveLength(2);
    expect(at(layout.ribbons, 0).path).toContain("M 10 0");
    expect(at(layout.ribbons, 1).path).toContain("M 10 114");
  });

  it("handles zero income (a shortfall month)", () => {
    const layout = sankeyLayout(
      0,
      [{ label: "shortfall", value: 30 }],
      { x: 0, y: 0, width: 300, height: 200 },
      10,
      10,
    );
    expect(layout.left.height).toBe(0);
    expect(layout.ribbons).toHaveLength(1);
    expect(at(layout.rights, 0).height).toBeCloseTo(200, 5);
  });
});

describe("projectionGeometry", () => {
  const plot = { x: 0, y: 0, width: 100, height: 100 };

  it("rises by the monthly amount and keeps the target in view", () => {
    const geometry = projectionGeometry(100, 500, 50, 4, plot);
    expect(geometry.points).toHaveLength(5);
    expect(at(geometry.points, 0)).toEqual({ x: 0, y: 80 }); // 100 of 500
    expect(at(geometry.points, 4).x).toBe(100);
    expect(at(geometry.points, 4).y).toBeCloseTo(40, 5); // 300 of 500
    expect(geometry.targetY).toBe(0);
  });

  it("rescales when the projection overshoots the target", () => {
    const geometry = projectionGeometry(0, 100, 60, 4, plot);
    // yMax = 0 + 60*4 = 240: the last point sits at the top.
    expect(at(geometry.points, 4).y).toBeCloseTo(0, 5);
    expect(geometry.targetY).toBeCloseTo(100 * (1 - 100 / 240), 5);
  });

  it("treats a zero month count as one step", () => {
    const geometry = projectionGeometry(10, 100, 0, 0, plot);
    expect(geometry.points).toHaveLength(2);
  });
});

describe("pointsAttr", () => {
  it("joins rounded pairs", () => {
    expect(
      pointsAttr([
        { x: 1.234, y: 2 },
        { x: 3, y: 4.567 },
      ]),
    ).toBe("1.23,2 3,4.57");
  });
});

describe("shortMonthLabel", () => {
  it("formats 1-12 deterministically", () => {
    expect(shortMonthLabel(2027, 1)).toBe("Jan 2027");
    expect(shortMonthLabel(2027, 3)).toBe("Mar 2027");
    expect(shortMonthLabel(2027, 12)).toBe("Dec 2027");
  });
});
