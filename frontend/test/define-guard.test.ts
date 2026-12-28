/**
 * The define guard (post-1.0.0 hardening): a second evaluation of the
 * bundle in the same document — what a version-bumped re-import into
 * an open page does after an update — must not throw on names that are
 * already registered.
 */

import { describe, expect, it } from "vitest";

import "../src/define-guard";

describe("define-guard", () => {
  it("registers a name once and skips a second registration", () => {
    class First extends HTMLElement {}
    class Second extends HTMLElement {}
    customElements.define("hp-guard-test", First);
    expect(() => customElements.define("hp-guard-test", Second)).not.toThrow();
    // The first evaluation's class stays in place.
    expect(customElements.get("hp-guard-test")).toBe(First);
  });

  it("still registers fresh names normally", () => {
    class Fresh extends HTMLElement {}
    customElements.define("hp-guard-fresh", Fresh);
    expect(customElements.get("hp-guard-fresh")).toBe(Fresh);
  });
});
