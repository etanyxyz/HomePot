/**
 * Routing (plan §9 frontend tests): real paths under /homepot, the
 * deep-link Back fallback, and path building for every screen.
 */

import { describe, expect, it } from "vitest";

import { PREFIX, buildPath, parseRoute, parentPath } from "../src/router";

describe("parseRoute", () => {
  it("parses full and panel-relative paths alike", () => {
    expect(parseRoute("/homepot/bills")).toEqual({ screen: "bills", billId: null });
    expect(parseRoute("/bills")).toEqual({ screen: "bills", billId: null });
  });

  it("maps the root to the overview", () => {
    expect(parseRoute("/homepot")).toEqual({ screen: "overview", billId: null });
    expect(parseRoute("/homepot/")).toEqual({ screen: "overview", billId: null });
    expect(parseRoute("")).toEqual({ screen: "overview", billId: null });
  });

  it("parses bill editor routes", () => {
    expect(parseRoute("/homepot/bills/new")).toEqual({
      screen: "bill-edit",
      billId: null,
    });
    expect(parseRoute("/homepot/bills/abc-123")).toEqual({
      screen: "bill-edit",
      billId: "abc-123",
    });
  });

  it("parses the other screens", () => {
    expect(parseRoute("/homepot/money")).toEqual({ screen: "money", billId: null });
    expect(parseRoute("/homepot/settings")).toEqual({ screen: "settings", billId: null });
    expect(parseRoute("/homepot/goals")).toEqual({ screen: "goals", billId: null });
    expect(parseRoute("/homepot/calendar")).toEqual({
      screen: "calendar",
      billId: null,
    });
  });

  it("ignores query strings and unknown paths", () => {
    expect(parseRoute("/homepot/bills?x=1").screen).toBe("bills");
    expect(parseRoute("/homepot/nonsense/deep").screen).toBe("not-found");
    expect(parseRoute("/homepot/money/extra").screen).toBe("not-found");
  });
});

describe("buildPath", () => {
  it("builds every screen under the prefix", () => {
    expect(PREFIX).toBe("/homepot");
    expect(buildPath("overview")).toBe("/homepot/");
    expect(buildPath("bills")).toBe("/homepot/bills");
    expect(buildPath("bill-edit")).toBe("/homepot/bills/new");
    expect(buildPath("bill-edit", "xyz")).toBe("/homepot/bills/xyz");
    expect(buildPath("money")).toBe("/homepot/money");
    expect(buildPath("settings")).toBe("/homepot/settings");
    expect(buildPath("goals")).toBe("/homepot/goals");
    expect(buildPath("calendar")).toBe("/homepot/calendar");
  });

  it("round-trips through parseRoute", () => {
    for (const [screen, billId] of [
      ["overview", null],
      ["bills", null],
      ["bill-edit", null],
      ["bill-edit", "abc-123"],
      ["money", null],
      ["settings", null],
      ["goals", null],
      ["calendar", null],
    ] as const) {
      const parsed = parseRoute(buildPath(screen, billId));
      expect(parsed.screen).toBe(screen);
      expect(parsed.billId).toBe(billId);
    }
  });
});

describe("parentPath", () => {
  it("sends the bill editor back to the bills list", () => {
    expect(parentPath(parseRoute("/homepot/bills/abc"))).toBe("/homepot/bills");
    expect(parentPath(parseRoute("/homepot/bills/new"))).toBe("/homepot/bills");
  });

  it("sends everything else back to the overview", () => {
    expect(parentPath(parseRoute("/homepot/money"))).toBe("/homepot/");
    expect(parentPath(parseRoute("/homepot/settings"))).toBe("/homepot/");
  });
});
