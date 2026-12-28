/**
 * The pot (plan §5): a drawn jar on the Overview, filled in coloured
 * layers by bill category, with what is still unpaid shown as an
 * outline. Household-level — no private data (plan §5).
 *
 * Hand-rolled SVG in a fixed viewBox: it scales with the element
 * (phase 7 deviation recorded in PROGRESS.md — a ResizeObserver would
 * only re-run the same layout maths). Static drawing: there is no
 * motion at all, so ``prefers-reduced-motion`` is moot.
 */

import { LitElement, css, html, svg, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";

import { formatMoney } from "../money";
import type { PotCategory } from "../types";
import { categoryColor } from "./palette";
import { potLayerGeometry, type PotInterior } from "./geometry";

/**
 * The jar's inner cavity: a plain rectangle that sits inside the body
 * outline everywhere, so the layer bands need no clip path at all.
 * (An SVG ``clip-path`` cannot cross a shadow boundary — the reference
 * simply fails to resolve — and the layers must not need one.)
 */
const INTERIOR: PotInterior = { x: 52, y: 42, width: 96, height: 188 };
const BODY_PATH = "M 44 34 H 156 V 230 Q 156 246 140 246 H 60 Q 44 246 44 230 Z";

@customElement("hp-pot")
export class HpPot extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
      max-height: 320px;
    }
  `;

  /** Category rows from ``summary/household``, biggest first. */
  @property({ type: Array })
  categories: PotCategory[] = [];

  @property({ type: Number })
  total = 0;

  @property({ type: Number })
  paid = 0;

  override render(): TemplateResult {
    const visible = this.categories.filter((c) => c.total > 0);
    const layers = potLayerGeometry(
      visible.map((c) => ({ total: c.total, paid: c.paid })),
      INTERIOR,
    );
    // Zip layers with their categories; the geometry keeps the order
    // and drops zero-total rows, exactly like ``visible``.
    const rows: { category: string; layer: (typeof layers)[number] }[] = [];
    visible.forEach((row, index) => {
      const layer = layers[index];
      if (layer !== undefined) {
        rows.push({ category: row.category, layer });
      }
    });
    const label =
      this.total > 0
        ? `The pot: ${formatMoney(this.paid)} paid of ${formatMoney(this.total)} due this month.`
        : "The pot: nothing due this month.";
    return html`
      <svg viewBox="0 0 200 260" role="img" aria-label=${label}>
        <title>${label}</title>
        ${rows.map(
          // ``svg`` (not ``html``): lit-html parses each nested
          // template on its own, so an ``html`` fragment would put
          // the <g>/<rect> in the XHTML namespace, where they render
          // as invisible unknown elements.
          (row) => svg`
            <g>
              <title>
                ${row.category}: ${formatMoney(row.layer.paid)} paid of
                ${formatMoney(row.layer.total)}
              </title>
              <rect
                x=${INTERIOR.x}
                y=${row.layer.y}
                width=${INTERIOR.width}
                height=${row.layer.height}
                fill="none"
                stroke=${categoryColor(row.category)}
                stroke-width="1.5"
                stroke-dasharray="4 3"
              ></rect>
              <rect
                x=${INTERIOR.x}
                y=${row.layer.y}
                width=${row.layer.paidWidth}
                height=${row.layer.height}
                fill=${categoryColor(row.category)}
                opacity="0.85"
              ></rect>
            </g>
          `,
        )}
        <path
          d=${BODY_PATH}
          fill="none"
          stroke="var(--divider-color)"
          stroke-width="3"
          stroke-linejoin="round"
        ></path>
        <rect
          x="36"
          y="12"
          width="128"
          height="22"
          rx="9"
          fill="var(--card-background-color)"
          stroke="var(--divider-color)"
          stroke-width="3"
        ></rect>
      </svg>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "hp-pot": HpPot;
  }
}
