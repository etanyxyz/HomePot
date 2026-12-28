import { describe, expect, it } from "vitest";

import "../src/homepot-panel";

describe("homepot-panel", () => {
  it("is registered as a custom element", () => {
    expect(customElements.get("homepot-panel")).toBeDefined();
  });

  it("renders the phase 0 placeholder", async () => {
    const element = document.createElement("homepot-panel");
    document.body.append(element);
    await element.updateComplete;
    // Lit renders into the shadow root, so the light-DOM textContent is empty.
    expect(element.shadowRoot?.textContent).toContain("HomePot");
    element.remove();
  });
});
