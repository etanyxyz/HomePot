/**
 * The chart components (plan §5): donut, stacked bars, member bars,
 * Sankey, progress ring and projection line — all hand-rolled SVG.
 *
 * Phase 7 deviations, recorded in PROGRESS.md:
 *
 * - No chart library: the pot is "own SVG" per the plan and six small
 *   static charts do not justify a dependency in a panel bundle.
 * - Fixed ``viewBox`` scales with the element instead of a
 *   ``ResizeObserver``: the geometry is resolution-independent, so
 *   there is nothing to re-measure.
 * - Static drawings: no motion exists, so ``prefers-reduced-motion``
 *   is satisfied by construction.
 * - Accessible names are SVG ``<title>`` text set through Lit text
 *   bindings — user-typed names are never injected into HTML.
 */

import { LitElement, css, html, svg, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";

import { shortMonthLabel } from "../dates";
import { formatMoney } from "../money";
import type { TrendMonth } from "../types";
import {
  arcStrokePath,
  donutLayout,
  hBarGeometry,
  pointsAttr,
  projectionGeometry,
  sankeyLayout,
  stackedBarGeometry,
  type DonutSegment,
} from "./geometry";
import { FILLS, categoryColor } from "./palette";

/** Shared chart-element styling. */
const chartStyles = css`
  :host {
    display: block;
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
  }
  text {
    fill: var(--primary-text-color);
    font-family: inherit;
    font-variant-numeric: tabular-nums;
  }
`;

// --- Donut ----------------------------------------------------------------------

@customElement("hp-donut")
export class HpDonut extends LitElement {
  static override styles = chartStyles;

  /** Category names, parallel to ``values`` (user-typed: text only). */
  @property({ type: Array })
  categories: string[] = [];

  @property({ type: Array })
  values: number[] = [];

  override render(): TemplateResult {
    // Filter to positive values *first* so segment i always matches
    // row i (donutLayout drops zeros and keeps order).
    const rows = this.categories
      .map((category, index) => ({ category, value: Math.max(0, this.values[index] ?? 0) }))
      .filter((row) => row.value > 0);
    const segments = donutLayout(rows.map((row) => row.value));
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    // Zip segments with rows: donutLayout keeps order and drops zeros,
    // so the two lists always match — but TypeScript cannot see that.
    const parts: { segment: DonutSegment; row: { category: string; value: number } }[] = [];
    segments?.forEach((segment, index) => {
      const row = rows[index];
      if (row !== undefined) {
        parts.push({ segment, row });
      }
    });
    const label =
      total > 0
        ? `Donut chart: ${rows.length} categories totalling ${formatMoney(total)}.`
        : "Donut chart: nothing to show.";
    return html`
      <svg viewBox="0 0 120 120" role="img" aria-label=${label}>
        <title>${label}</title>
        ${
          segments === null
            ? svg`<circle
                cx="60"
                cy="60"
                r="44"
                fill="none"
                stroke="var(--divider-color)"
                stroke-width="16"
              ></circle>`
            : parts.map(({ segment, row }) => {
                const span = segment.endDeg - segment.startDeg;
                const color = this.colorFor(row.category);
                return span >= 360
                  ? svg`<circle
                      cx="60"
                      cy="60"
                      r="44"
                      fill="none"
                      stroke=${color}
                      stroke-width="16"
                    >
                      <title>${this.segmentTitle(row)}</title>
                    </circle>`
                  : svg`<path
                      d=${arcStrokePath(60, 60, 44, segment.startDeg, segment.endDeg) ?? ""}
                      fill="none"
                      stroke=${color}
                      stroke-width="16"
                    >
                      <title>${this.segmentTitle(row)}</title>
                    </path>`;
              })
        }
      </svg>
    `;
  }

  private colorFor(category: string): string {
    return categoryColor(category);
  }

  private segmentTitle(row: { category: string; value: number }): string {
    return `${row.category}: ${formatMoney(row.value)}`;
  }
}

// --- Stacked bars (trends) ----------------------------------------------------------

@customElement("hp-stacked-bars")
export class HpStackedBars extends LitElement {
  static override styles = chartStyles;

  @property({ type: Array })
  months: TrendMonth[] = [];

  /** The categories to stack, in legend order. */
  @property({ type: Array })
  categories: string[] = [];

  override render(): TemplateResult {
    const bars = stackedBarGeometry(this.months, this.categories, {
      x: 8,
      y: 8,
      width: 344,
      height: 148,
    });
    const label = `Stacked bar chart: bill totals per category for ${this.months.length} months.`;
    return html`
      <svg viewBox="0 0 360 190" role="img" aria-label=${label}>
        <title>${label}</title>
        <line
          x1="8"
          y1="156"
          x2="352"
          y2="156"
          stroke="var(--divider-color)"
          stroke-width="1"
        ></line>
        ${bars.map((bar, index) => {
          const month = this.months[index];
          const total = month?.total ?? 0;
          const detail = this.categories
            .map((category) => ({ category, value: month?.by_category[category] ?? 0 }))
            .filter((row) => row.value > 0)
            .map((row) => `${row.category} ${formatMoney(row.value)}`)
            .join(", ");
          return svg`
            <g>
              <title>
                ${month ? shortMonthLabel(month.year, month.month) : ""}:
                ${formatMoney(total)}${detail === "" ? "" : ` (${detail})`}
              </title>
              ${bar.segments.map(
                (segment) =>
                  svg`<rect
                    x=${bar.x}
                    y=${segment.y}
                    width=${bar.width}
                    height=${segment.height}
                    fill=${categoryColor(segment.category)}
                  ></rect>`,
              )}
              <text x=${bar.x + bar.width / 2} y="172" text-anchor="middle" font-size="9">
                ${month ? shortMonthLabel(month.year, month.month).slice(0, 3) : ""}
              </text>
            </g>
          `;
        })}
      </svg>
    `;
  }
}

// --- Member share bars -----------------------------------------------------------------

export interface MemberBarRow {
  label: string;
  value: number;
  colour: string;
}

@customElement("hp-member-bars")
export class HpMemberBars extends LitElement {
  static override styles = chartStyles;

  @property({ type: Array })
  rows: MemberBarRow[] = [];

  override render(): TemplateResult {
    const height = Math.max(1, this.rows.length) * 36 + 8;
    const bars = hBarGeometry(
      this.rows.map((row) => row.value),
      {
        x: 100,
        y: 4,
        width: 140,
        height: height - 8,
      },
    );
    // Zip bars with rows: hBarGeometry keeps one bar per value.
    const parts: { bar: (typeof bars)[number]; row: MemberBarRow }[] = [];
    bars.forEach((bar, index) => {
      const row = this.rows[index];
      if (row !== undefined) {
        parts.push({ bar, row });
      }
    });
    const label = `Bar chart: ${this.rows.length} members' shares.`;
    return html`
      <svg viewBox=${`0 0 320 ${height}`} role="img" aria-label=${label}>
        <title>${label}</title>
        ${parts.map(
          ({ bar, row }) => svg`
            <g>
              <title>${row.label}: ${formatMoney(bar.value)}</title>
              <text x="92" y=${bar.y + bar.height / 2 + 4} text-anchor="end" font-size="11">
                ${row.label}
              </text>
              <rect
                x="100"
                y=${bar.y}
                width=${Math.max(bar.width, bar.value > 0 ? 2 : 0)}
                height=${bar.height}
                rx="3"
                fill=${row.colour}
              ></rect>
              <text x="248" y=${bar.y + bar.height / 2 + 4} font-size="11">
                ${formatMoney(bar.value)}
              </text>
            </g>
          `,
        )}
      </svg>
    `;
  }
}

// --- Sankey (My money) -------------------------------------------------------------------

export interface SankeyFlow {
  label: string;
  value: number;
  colour: string;
}

@customElement("hp-sankey")
export class HpSankey extends LitElement {
  static override styles = chartStyles;

  /** Monthly income feeding the left node. */
  @property({ type: Number })
  income = 0;

  /** Where it goes: non-negative magnitudes, top-down. */
  @property({ type: Array })
  outflows: SankeyFlow[] = [];

  override render(): TemplateResult {
    const layout = sankeyLayout(
      this.income,
      this.outflows.map((flow) => ({ label: flow.label, value: flow.value })),
      { x: 96, y: 20, width: 268, height: 180 },
      12,
      10,
    );
    const label =
      this.income > 0 || layout.rights.length > 0
        ? `Sankey chart: ${formatMoney(this.income)} of income into ${layout.rights.length} destinations.`
        : "Sankey chart: nothing flowing this month.";
    return html`
      <svg viewBox="0 0 560 220" role="img" aria-label=${label}>
        <title>${label}</title>
        ${layout.ribbons.map(
          (ribbon, index) =>
            svg`<path
              d=${ribbon.path}
              fill=${this.outflows[index]?.colour ?? FILLS.glaze}
              opacity="0.45"
            >
              <title>${this.outflows[index]?.label ?? ""}: ${formatMoney(ribbon.value)}</title>
            </path>`,
        )}
        <rect
          x="96"
          y=${layout.left.y}
          width="12"
          height=${Math.max(layout.left.height, this.income > 0 ? 2 : 0)}
          rx="3"
          fill=${FILLS.glaze}
        >
          <title>Income: ${formatMoney(this.income)} per month</title>
        </rect>
        <text
          x="88"
          y=${layout.left.y + layout.left.height / 2 + 4}
          text-anchor="end"
          font-size="12"
        >
          Income
        </text>
        ${layout.rights.map(
          (node, index) =>
            svg`<g>
              <rect
                x="364"
                y=${node.y}
                width="12"
                height=${Math.max(node.height, 2)}
                rx="3"
                fill=${this.outflows[index]?.colour ?? FILLS.glaze}
              >
                <title>${node.label}: ${formatMoney(node.value)}</title>
              </rect>
              <text x="384" y=${node.y + node.height / 2 + 4} font-size="12">
                ${node.label} ${formatMoney(node.value)}
              </text>
            </g>`,
        )}
      </svg>
    `;
  }
}

// --- Progress ring (Goals, Overview) ----------------------------------------------------------

@customElement("hp-ring")
export class HpRing extends LitElement {
  static override styles = chartStyles;

  /** 0 … 1+; anything at or above 1 draws a full ring. */
  @property({ type: Number })
  fraction = 0;

  @property({ type: String })
  colour = FILLS.teal;

  /** Short text in the middle (percent by default). */
  @property({ type: String })
  caption = "";

  override render(): TemplateResult {
    const fraction = Math.min(1, Math.max(0, this.fraction));
    const percent = `${Math.round(fraction * 100)}%`;
    const caption = this.caption === "" ? percent : this.caption;
    const label = `Progress ring: ${caption}.`;
    const arc = fraction >= 1 ? null : arcStrokePath(60, 60, 48, 0, Math.max(fraction * 360, 0.01));
    return html`
      <svg viewBox="0 0 120 120" role="img" aria-label=${label}>
        <title>${label}</title>
        <circle
          cx="60"
          cy="60"
          r="48"
          fill="none"
          stroke="var(--divider-color)"
          stroke-width="10"
        ></circle>
        ${
          fraction >= 1
            ? svg`<circle
                cx="60"
                cy="60"
                r="48"
                fill="none"
                stroke=${this.colour}
                stroke-width="10"
              ></circle>`
            : svg`<path
                d=${arc ?? ""}
                fill="none"
                stroke=${this.colour}
                stroke-width="10"
                stroke-linecap="round"
              ></path>`
        }
        <text x="60" y="66" text-anchor="middle" font-size="20">${caption}</text>
      </svg>
    `;
  }
}

// --- Projection line (Goals) ------------------------------------------------------------------

@customElement("hp-projection")
export class HpProjection extends LitElement {
  static override styles = chartStyles;

  @property({ type: Number })
  saved = 0;

  @property({ type: Number })
  target = 0;

  /** Monthly contribution the line projects with. */
  @property({ type: Number })
  monthly = 0;

  /** Months from now until the target date (at least 1). */
  @property({ type: Number })
  months = 1;

  override render(): TemplateResult {
    const geometry = projectionGeometry(this.saved, this.target, this.monthly, this.months, {
      x: 8,
      y: 8,
      width: 304,
      height: 88,
    });
    const label = `Projection line: ${formatMoney(this.saved)} saved of ${formatMoney(
      this.target,
    )} over ${this.months} months.`;
    return html`
      <svg viewBox="0 0 320 120" role="img" aria-label=${label}>
        <title>${label}</title>
        <line
          x1="8"
          y1=${geometry.targetY}
          x2="312"
          y2=${geometry.targetY}
          stroke=${FILLS.berry}
          stroke-width="1.5"
          stroke-dasharray="5 4"
        ></line>
        <polyline
          points=${pointsAttr(geometry.points)}
          fill="none"
          stroke=${FILLS.glaze}
          stroke-width="2.5"
          stroke-linejoin="round"
        ></polyline>
        <text
          x="312"
          y=${geometry.targetY - 5 < 10 ? geometry.targetY + 14 : geometry.targetY - 5}
          text-anchor="end"
          font-size="10"
        >
          Target ${formatMoney(this.target)}
        </text>
      </svg>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "hp-donut": HpDonut;
    "hp-stacked-bars": HpStackedBars;
    "hp-member-bars": HpMemberBars;
    "hp-sankey": HpSankey;
    "hp-ring": HpRing;
    "hp-projection": HpProjection;
  }
}
