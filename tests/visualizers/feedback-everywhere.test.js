import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

// Leon, 2026-12-01: every Bloob Haus page carries the feedback button, it says what it is for
// ("Feedback or a wish"), and pointing at something is marked with a target, so it reads at a glance.
// Since 2026-12-03 the haus and the catalog wear the one tool belt (belt.js), so they say it the same
// way by being the same thing; the compass and cells pages still carry their own until they join it.
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf-8");
const belt = read("lib/visualizers/_engine/belt.js");
const own = {
  cells: read("lib/visualizers/cells/page.html"),
  compass: read("lib/visualizers/compass/page.html"),
};

describe("feedback reads the same everywhere", () => {
  it("the one tool belt calls it a feedback or a wish, and pointing carries the target symbol", () => {
    expect(belt).toContain('"Feedback or a wish"');
    expect(belt).toMatch(/iconEl\("target"\), "Point at something on the page"/);
  });
  it("the haus and the catalog wear the one belt, not a copy of their own", () => {
    expect(read("lib/visualizers/_engine/toolbelt.js")).toContain('import { mountBelt, sendNote } from "./belt.js"');
    expect(read("lib/visualizer-editor/ui.js")).toContain('import { mountBelt, sendNote } from "../visualizers/_engine/belt.js"');
    expect(read("themes/bloob-haus-26/partials/toolbelt.njk")).not.toContain("<form");
    expect(read("lib/visualizer-editor/ui.js")).not.toContain("bloob-feedback");
  });
  for (const [name, src] of Object.entries(own)) {
    it(`${name}: calls it "Feedback or a wish"`, () => {
      expect(src).toContain("Feedback or a wish");
      expect(src).not.toMatch(/>\s*Send a note\s*</);
    });
    it(`${name}: pointing carries the target symbol`, () => {
      expect(src).toMatch(/class="?target"?|class: "target"/);
    });
  }
});
