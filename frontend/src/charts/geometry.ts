/**
 * Pure chart geometry (plan §5, phase 7 deviation: hand-rolled SVG).
 *
 * Every function here is deterministic math over plain numbers, so the
 * charts are unit-tested without a DOM and the Lit components stay
 * thin. Angles are degrees clockwise from 12 o'clock (chart
 * convention); paths are SVG ``d`` strings in a fixed viewBox, which
 * scales with the element instead of a ResizeObserver (recorded in
 * PROGRESS.md as a phase 7 deviation).
 */

export interface Point {
  x: number;
  y: number;
}

/** A point on a circle: 0° is 12 o'clock, angles run clockwise. */
export function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number): Point {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
}

/**
 * A stroked arc from ``startDeg`` to ``endDeg`` (clockwise). Returns
 * ``null`` for a full turn — the caller draws a ``<circle>`` instead,
 * which renders more smoothly than a degenerate arc.
 */
export function arcStrokePath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string | null {
  const sweep = endDeg - startDeg;
  if (sweep >= 360) {
    return null;
  }
  const p0 = polarToCartesian(cx, cy, r, startDeg);
  const p1 = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${round(p0.x)} ${round(p0.y)} A ${r} ${r} 0 ${largeArc} 1 ${round(p1.x)} ${round(p1.y)}`;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

// --- Donut --------------------------------------------------------------------

export interface DonutSegment {
  fraction: number;
  startDeg: number;
  endDeg: number;
}

/**
 * Slice values into donut segments starting at 12 o'clock. ``null``
 * when everything is zero (the component then shows an empty ring).
 */
export function donutLayout(values: number[]): DonutSegment[] | null {
  const total = values.reduce((sum, v) => sum + Math.max(0, v), 0);
  if (total <= 0) {
    return null;
  }
  let angle = 0;
  return values
    .filter((v) => v > 0)
    .map((v) => {
      const fraction = v / total;
      const startDeg = angle;
      angle += fraction * 360;
      return { fraction, startDeg, endDeg: angle };
    });
}

// --- The pot ------------------------------------------------------------------

export interface PotInterior {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PotLayer {
  /** Top edge of the layer band. */
  y: number;
  height: number;
  /** Width of the coloured (paid) part, anchored to the left. */
  paidWidth: number;
  total: number;
  paid: number;
}

/**
 * Stack the pot's category layers bottom-up, in the order given (the
 * API sorts categories by total descending, so the biggest sits at the
 * bottom of the jar). Each layer's height is its share of the total;
 * its paid part is a left-anchored band of ``paid/total`` of the
 * layer's width — the rest stays an outline (plan §5).
 */
export function potLayerGeometry(
  layers: { total: number; paid: number }[],
  interior: PotInterior,
): PotLayer[] {
  const visible = layers.filter((l) => l.total > 0);
  const total = visible.reduce((sum, l) => sum + l.total, 0);
  if (total <= 0 || visible.length === 0) {
    return [];
  }
  const result: PotLayer[] = [];
  let y = interior.y + interior.height; // build bottom-up
  for (const layer of visible) {
    const height = (layer.total / total) * interior.height;
    y -= height;
    const fraction = layer.total > 0 ? Math.min(1, Math.max(0, layer.paid / layer.total)) : 0;
    result.push({
      y,
      height,
      paidWidth: fraction * interior.width,
      total: layer.total,
      paid: layer.paid,
    });
  }
  return result;
}

// --- Stacked bars (trends) -------------------------------------------------------

export interface StackedSegment {
  category: string;
  y: number;
  height: number;
  value: number;
}

export interface StackedBar {
  x: number;
  width: number;
  segments: StackedSegment[];
}

/**
 * One bar per month, categories stacked bottom-up in ``categories``
 * order. The scale comes from the largest month total; an all-zero
 * window still renders full-width empty bars at zero height.
 */
export function stackedBarGeometry(
  months: { by_category: Record<string, number> }[],
  categories: string[],
  plot: { x: number; y: number; width: number; height: number },
): StackedBar[] {
  if (months.length === 0) {
    return [];
  }
  const max = Math.max(
    1,
    ...months.map((m) => categories.reduce((sum, c) => sum + (m.by_category[c] ?? 0), 0)),
  );
  const slot = plot.width / months.length;
  const barWidth = slot * 0.7;
  return months.map((month, index) => {
    const x = plot.x + index * slot + (slot - barWidth) / 2;
    let bottom = plot.y + plot.height;
    const segments: StackedSegment[] = [];
    for (const category of categories) {
      const value = month.by_category[category] ?? 0;
      if (value <= 0) {
        continue;
      }
      const height = (value / max) * plot.height;
      bottom -= height;
      segments.push({ category, y: bottom, height, value });
    }
    return { x, width: barWidth, segments };
  });
}

// --- Horizontal bars (member shares) ----------------------------------------------

export interface HBar {
  y: number;
  height: number;
  width: number;
  value: number;
}

/** One horizontal bar per value, scaled to the largest. */
export function hBarGeometry(
  values: number[],
  plot: { x: number; y: number; width: number; height: number },
): HBar[] {
  if (values.length === 0) {
    return [];
  }
  const max = Math.max(1, ...values);
  const slot = plot.height / values.length;
  const barHeight = slot * 0.7;
  return values.map((value, index) => ({
    y: plot.y + index * slot + (slot - barHeight) / 2,
    height: barHeight,
    width: (Math.max(0, value) / max) * plot.width,
    value,
  }));
}

// --- Sankey (My money) --------------------------------------------------------------

export interface SankeyRibbon {
  path: string;
  value: number;
}

export interface SankeyLayout {
  left: { y: number; height: number };
  rights: { label: string; value: number; y: number; height: number }[];
  ribbons: SankeyRibbon[];
}

/** A cubic-Bézier ribbon of constant thickness between two edges. */
export function sankeyRibbonPath(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  thickness: number,
): string {
  const cx = (x0 + x1) / 2;
  return [
    `M ${round(x0)} ${round(y0)}`,
    `C ${round(cx)} ${round(y0)}, ${round(cx)} ${round(y1)}, ${round(x1)} ${round(y1)}`,
    `L ${round(x1)} ${round(y1 + thickness)}`,
    `C ${round(cx)} ${round(y1 + thickness)}, ${round(cx)} ${round(y0 + thickness)}, ${round(x0)} ${round(y0 + thickness)}`,
    "Z",
  ].join(" ");
}

/**
 * Lay out income → outflows. ``outflows`` are non-negative magnitudes
 * (a negative left-over arrives as a "Shortfall" flow). The scale fits
 * the taller column; ribbons stack top-down inside each node.
 */
export function sankeyLayout(
  income: number,
  outflows: { label: string; value: number }[],
  plot: { x: number; y: number; width: number; height: number },
  nodeWidth: number,
  gap: number,
): SankeyLayout {
  const visible = outflows.filter((o) => o.value > 0);
  const outTotal = visible.reduce((sum, o) => sum + o.value, 0);
  const gaps = Math.max(0, visible.length - 1) * gap;
  const scale = (plot.height - gaps) / Math.max(1, Math.max(income, outTotal));
  const leftHeight = Math.max(0, income) * scale;
  const left = { y: plot.y, height: leftHeight };
  let rightY = plot.y;
  const rights: SankeyLayout["rights"] = [];
  let offset = 0;
  const ribbons: SankeyRibbon[] = [];
  const x0 = plot.x + nodeWidth;
  const x1 = plot.x + plot.width - nodeWidth;
  for (const out of visible) {
    const height = out.value * scale;
    const thickness = out.value * scale;
    rights.push({ label: out.label, value: out.value, y: rightY, height });
    ribbons.push({
      path: sankeyRibbonPath(x0, plot.y + offset, x1, rightY, thickness),
      value: out.value,
    });
    offset += thickness;
    rightY += height + gap;
  }
  return { left, rights, ribbons };
}

// --- Projection line (Goals) ----------------------------------------------------------

export interface ProjectionGeometry {
  points: Point[];
  /** The y of the target amount, for the dashed target line. */
  targetY: number;
}

/**
 * A straight savings projection: ``saved`` now, rising by ``monthly``
 * per month for ``months`` months. ``months`` is at least 1; the y
 * scale covers the target so the line visibly approaches it.
 */
export function projectionGeometry(
  saved: number,
  target: number,
  monthly: number,
  months: number,
  plot: { x: number; y: number; width: number; height: number },
): ProjectionGeometry {
  const steps = Math.max(1, Math.round(months));
  const yMax = Math.max(target, saved + monthly * steps, 1);
  const points: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const value = saved + monthly * i;
    points.push({
      x: plot.x + (i / steps) * plot.width,
      y: plot.y + plot.height * (1 - Math.min(value, yMax) / yMax),
    });
  }
  return { points, targetY: plot.y + plot.height * (1 - target / yMax) };
}

/** Points as an SVG polyline ``points`` attribute value. */
export function pointsAttr(points: Point[]): string {
  return points.map((p) => `${round(p.x)},${round(p.y)}`).join(" ");
}
