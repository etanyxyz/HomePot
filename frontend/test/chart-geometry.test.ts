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

  it("is empty when nothing is owed", () => {
    expect(potLayerGeometry([], interior)).toEqual([]);
    expect(potLayerGeometry([{ total: 0, paid: 0 }], interior)).toEqual([]);
  });

  it("stacks bottom-up in list order with proportional heights", () => {
    const layers = potLayerGeometry(
      [
        { total: 60, paid: 30 },
        { total: 40, paid: 0 },
      ],
      interior,
    );
    expect(layers).toHaveLength(2);
    // First (biggest) layer sits at the bottom of the jar.
    expect(at(layers, 0)).toEqual({ y: 80, height: 120, paidWidth: 50, total: 60, paid: 30 });
    expect(at(layers, 1)).toEqual({ y: 0, height: 80, paidWidth: 0, total: 40, paid: 0 });
  });

  it("clamps the paid band into the layer width", () => {
    const over = potLayerGeometry([{ total: 10, paid: 50 }], interior);
    expect(at(over, 0).paidWidth).toBe(100);
    const negative = potLayerGeometry([{ total: 10, paid: -5 }], interior);
    expect(at(negative, 0).paidWidth).toBe(0);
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
