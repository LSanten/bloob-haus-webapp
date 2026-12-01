import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

// Leon, 2026-12-01: every Bloob Haus page carries the feedback button, it says what it is for
// ("Feedback or a wish"), and pointing at something is marked with a target, so it reads at a glance.
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf-8");
const pages = {
  "haus tool belt": read("themes/bloob-haus-26/partials/toolbelt.njk"),
  cells: read("lib/visualizers/cells/page.html"),
  compass: read("lib/visualizers/compass/page.html"),
  catalog: read("lib/visualizer-editor/ui.js"),
};

describe("feedback reads the same everywhere", () => {
  for (const [name, src] of Object.entries(pages)) {
    it(`${name}: calls it "Feedback or a wish"`, () => {
      expect(src).toContain("Feedback or a wish");
      expect(src).not.toMatch(/>\s*Send a note\s*</);
    });
    it(`${name}: pointing carries the target symbol`, () => {
      expect(src).toMatch(/class="?target"?|class: "target"/);
    });
  }
  it("the catalog says feedback on every visualizer is read and built in, with one big button", () => {
    expect(pages.catalog).toContain("read and built in");
    expect(pages.catalog).toContain('import { startFeedback } from "../visualizers/_engine/feedback.js"');
  });
});
