/**
 * The pot (plan §5, feedback round 3): a drawn glass jar on the
 * Overview, filled in coloured layers by bill category — the month's
 * grand total of bills, no paid split. The jar has a neck, a lip and
 * an open mouth; bands sit inset inside the glass with gaps, rounded
 * corners, a subtle bevel and a liquid-surface highlight, and a glint
 * over the layers makes them read as being behind glass.
 *
 * Hand-rolled SVG in a fixed viewBox: it scales with the element (the
 * phase 7 deviation — a ResizeObserver would only re-run the same
 * layout maths). No gradients or clip paths — ``url(#…)`` references do
 * not resolve inside a shadow root (the phase 7 clip-path lesson); the
 * bevels are solid strips tinted from the category colour instead.
 * Household-level — no private data (plan §5).
 */

import { LitElement, css, html, svg, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";

import { formatMoney } from "../money";
import type { PotCategory } from "../types";
import { categoryColor, shadeColor } from "./palette";
import { potLayerGeometry, type PotInterior } from "./geometry";

/** The liquid interior of the jar: bands are inset from the glass walls. */
const INTERIOR: PotInterior = { x: 54, y: 96, width: 112, height: 160 };
/** The jar silhouette: neck, shoulders and a rounded base. */
const BODY_PATH =
  "M 76 34 L 76 58 C 76 72 46 76 46 100 L 46 238 Q 46 264 72 264 L 148 264 " +
  "Q 174 264 174 238 L 174 100 C 174 76 144 72 144 58 L 144 34 Z";
/** The lip ring on top of the neck. */
const RIM = { x: 56, y: 20, width: 108, height: 22, rx: 10 };
/** The mouth, seen in perspective. */
const MOUTH = { cx: 110, cy: 31, rx: 46, ry: 6.5 };
/** Vertical glass glints over the layers: [x, y, width, height, rx, opacity]. */
const GLINTS: readonly [number, number, number, number, number, number][] = [
  [61, 104, 8, 128, 4, 0.14],
  [155, 108, 3.5, 112, 1.75, 0.08],
];

@customElement("hp-pot")
export class HpPot extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      max-width: 260px;
      height: auto;
      max-height: 380px;
      margin: 0 auto;
    }
  `;

  /** Category rows from ``summary/household``, biggest first. */
  @property({ type: Array })
  categories: PotCategory[] = [];

  @property({ type: Number })
  total = 0;

  /** Accessible name prefix: "The pot" (shared) or "Your pot" (personal). */
  @property({ type: String })
  name = "The pot";

  override render(): TemplateResult {
    const visible = this.categories.filter((c) => c.total > 0);
    const layers = potLayerGeometry(
      visible.map((c) => ({ total: c.total })),
      INTERIOR,
    );
    // Zip layers with their categories; the geometry keeps the order
    // and drops zero-total rows, exactly like ``visible``.
    const rows: {
      category: string;
      layer: (typeof layers)[number];
      colour: string;
    }[] = [];
    visible.forEach((row, index) => {
      const layer = layers[index];
      if (layer !== undefined) {
        rows.push({
          category: row.category,
          layer,
          colour: categoryColor(row.category),
        });
      }
    });
    const label =
      this.total > 0
        ? `${this.name}: ${formatMoney(this.total)} in bills this month.`
        : `${this.name}: no bills this month.`;
    return html`
      <svg viewBox="0 0 220 280" role="img" aria-label=${label}>
        <title>${label}</title>
        <ellipse cx="110" cy="270" rx="56" ry="5" fill="#000000" opacity="0.16"></ellipse>
        <path
          d=${BODY_PATH}
          fill="var(--divider-color)"
          stroke="var(--divider-color)"
          stroke-width="3"
          stroke-linejoin="round"
        ></path>
        ${rows.map(
          // ``svg`` (not ``html``): lit-html parses each nested
          // template on its own, so an ``html`` fragment would put
          // the <g>/<path> in the XHTML namespace, where they render
          // as invisible unknown elements.
          (row, index) => svg`
            <g>
              <title>${row.category}: ${formatMoney(row.layer.total)}</title>
              <path d=${row.layer.path} fill=${row.colour}></path>
              <path
                d=${row.layer.highlightPath}
                fill=${shadeColor(row.colour, index === rows.length - 1 ? 0.45 : 0.28)}
              ></path>
              <path d=${row.layer.shadePath} fill=${shadeColor(row.colour, -0.18)}></path>
            </g>
          `,
        )}
        ${GLINTS.map(
          ([x, y, width, height, rx, opacity]) => svg`
            <rect
              x=${x}
              y=${y}
              width=${width}
              height=${height}
              rx=${rx}
              fill="#ffffff"
              opacity=${opacity}
            ></rect>
          `,
        )}
        <rect
          x=${RIM.x}
          y=${RIM.y}
          width=${RIM.width}
          height=${RIM.height}
          rx=${RIM.rx}
          fill="var(--divider-color)"
          stroke="var(--divider-color)"
          stroke-width="3"
        ></rect>
        <ellipse
          cx=${MOUTH.cx}
          cy=${MOUTH.cy}
          rx=${MOUTH.rx}
          ry=${MOUTH.ry}
          fill="#000000"
          opacity="0.25"
          stroke="var(--divider-color)"
          stroke-width="2"
        ></ellipse>
      </svg>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "hp-pot": HpPot;
  }
}
