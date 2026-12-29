/**
 * Chart colours and the contrast rules behind them (plan §5).
 *
 * The token table in the plan is the *identity* palette. Graphic fills
 * must keep at least 3:1 contrast (WCAG 1.4.11) against both the light
 * and the dark card backgrounds, and the raw tokens do not: honey
 * ``#E9A23B`` measures 2.2:1 on white. So every fill below is a shade
 * of its token that passes 3:1 against ``#ffffff`` *and* ``#1c1c1c``
 * (Home Assistant's light and dark ``--card-background-color``), and
 * ``test/palette.test.ts`` asserts it — change a hex and the test
 * tells you what broke.
 *
 * Text never relies on these colours: labels use HA theme text
 * variables, and state is signalled with an icon or a word as well as
 * a colour (plan §5).
 */

/** Plan §5 token table (identity colours, UI accents). */
export const TOKENS = {
  glaze: "#1F6F8B",
  teal: "#2A9D8F",
  honey: "#E9A23B",
  berry: "#B4436C",
  plum: "#6D5A9E",
  moss: "#6F8F3F",
} as const;

/**
 * Graphic fills: 3:1+ against both card backgrounds (see above).
 * Teal, berry and moss already pass; glaze, honey and plum are
 * adjusted (glaze/honey darker-lighter into the safe band, plum
 * lightened).
 */
export const FILLS = {
  glaze: "#2A7D99",
  teal: "#2A9D8F",
  honey: "#C77F1A",
  berry: "#B4436C",
  plum: "#7C69B0",
  moss: "#6F8F3F",
} as const;

/** HA's light and dark ``--card-background-color``. */
export const LIGHT_CARD = "#ffffff";
export const DARK_CARD = "#1c1c1c";

/** The fill palette in a stable order (donut legend, category hashing). */
export const FILL_ORDER: readonly string[] = [
  FILLS.glaze,
  FILLS.teal,
  FILLS.honey,
  FILLS.berry,
  FILLS.plum,
  FILLS.moss,
];

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of a hex colour (0 = black, 1 = white). */
export function relativeLuminance(hex: string): number {
  const value = hex.replace("#", "");
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio between two colours (1 … 21). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Deterministic category → fill mapping: the same category always gets
 * the same colour across screens, and the hash is stable across loads.
 * FNV-1a over the lowercased name (categories are user-typed strings,
 * so the mapping must never collide unpredictably or reorder).
 */
export function categoryColor(category: string): string {
  let hash = 0x811c9dc5;
  for (const ch of category.toLowerCase()) {
    hash ^= ch.codePointAt(0) as number;
    hash = Math.imul(hash, 0x01000193);
  }
  return FILL_ORDER[Math.abs(hash) % FILL_ORDER.length] ?? FILLS.glaze;
}

/**
 * Mix a hex colour toward white (positive ``amount``) or black (negative
 * ``amount``), clamped to [-1, 1]. Used for the pot's bevel highlights
 * and glass shading without SVG gradients — ``url(#…)`` references do
 * not resolve inside a shadow root (phase 7 lesson).
 */
export function shadeColor(hex: string, amount: number): string {
  const clamped = Math.max(-1, Math.min(1, amount));
  const value = hex.replace("#", "");
  const target = clamped >= 0 ? 255 : 0;
  const mix = (pair: string): string => {
    const channelValue = Number.parseInt(pair, 16);
    const mixed = Math.round(channelValue + (target - channelValue) * Math.abs(clamped));
    return mixed.toString(16).padStart(2, "0");
  };
  return `#${mix(value.slice(0, 2))}${mix(value.slice(2, 4))}${mix(value.slice(4, 6))}`;
}
