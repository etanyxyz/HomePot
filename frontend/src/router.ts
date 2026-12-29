/**
 * Panel routing (plan §5).
 *
 * Real paths under the panel prefix (``/homepot/bills/<id>``); the
 * parsing here is pure so it is unit-tested without a browser. The
 * panel element owns the history interplay: ``history.pushState`` for
 * in-app navigation, ``popstate`` to resync (closing an open dialog
 * first), and a parent-screen fallback when a deep link has no
 * in-app history behind it.
 */

/** The screens the panel can show. */
export type Screen =
  "overview" | "bills" | "bill-edit" | "calendar" | "money" | "settings" | "goals" | "not-found";

/** A parsed route: which screen plus any ids it carries. */
export interface RouteInfo {
  screen: Screen;
  /** Bill id for ``bill-edit``; ``null`` means "new bill". */
  billId: string | null;
}

/** The panel's URL prefix, as registered by the integration. */
export const PREFIX = "/homepot";

/**
 * Parse a path into a route. Accepts both the full path
 * (``/homepot/bills/x``) and the panel-relative remainder
 * (``/bills/x``), because HA hands the panel ``route.path`` while
 * ``location.pathname`` carries the prefix.
 */
export function parseRoute(rawPath: string): RouteInfo {
  let path = rawPath.split("?")[0] ?? "";
  if (path === PREFIX || path.startsWith(`${PREFIX}/`)) {
    path = path.slice(PREFIX.length);
  }
  const parts = path.split("/").filter((part) => part !== "");
  if (parts.length === 0) {
    return { screen: "overview", billId: null };
  }
  const [first, second] = parts as [string | undefined, string | undefined];
  if (first === "bills") {
    if (second === undefined) {
      return { screen: "bills", billId: null };
    }
    if (second === "new") {
      return { screen: "bill-edit", billId: null };
    }
    return { screen: "bill-edit", billId: second };
  }
  if (first === "calendar" && second === undefined) {
    return { screen: "calendar", billId: null };
  }
  if (first === "money" && second === undefined) {
    return { screen: "money", billId: null };
  }
  if (first === "settings" && second === undefined) {
    return { screen: "settings", billId: null };
  }
  if (first === "goals" && second === undefined) {
    return { screen: "goals", billId: null };
  }
  return { screen: "not-found", billId: null };
}

/** Build the in-panel path for a screen. */
export function buildPath(screen: Screen, billId?: string | null): string {
  switch (screen) {
    case "overview":
      return `${PREFIX}/`;
    case "bills":
      return `${PREFIX}/bills`;
    case "bill-edit":
      return billId ? `${PREFIX}/bills/${billId}` : `${PREFIX}/bills/new`;
    case "calendar":
      return `${PREFIX}/calendar`;
    case "money":
      return `${PREFIX}/money`;
    case "settings":
      return `${PREFIX}/settings`;
    case "goals":
      return `${PREFIX}/goals`;
    case "not-found":
      return `${PREFIX}/`;
  }
}

/**
 * The parent screen a deep link falls back to on Back (plan §5): the
 * bill editor goes to the bills list, everything else to the overview.
 */
export function parentPath(route: RouteInfo): string {
  return route.screen === "bill-edit" ? buildPath("bills") : buildPath("overview");
}
