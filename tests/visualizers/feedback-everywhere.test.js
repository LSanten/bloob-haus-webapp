import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

// Leon, 2026-12-01: every Bloob Haus page carries the feedback button, it says what it is for
// ("Feedback or a wish"), and pointing at something is marked with a target, so it reads at a glance.
// Since 2026-12-03 every page wears the one tool belt (belt.js), so they say it the same way by being
// the same thing: the haus, the catalog, and the compass and cells pages (put in at their bh:belt mark).
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf-8");
const belt = read("lib/visualizers/_engine/belt.js");
const own = {
  cells: read("lib/visualizers/cells/page.html"),
  compass: read("lib/visualizers/compass/page.html"),
  haus: read("lib/visualizers/haus/page.html"),
  "haus, opening a folder": read("lib/visualizers/haus/folder.html"),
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
    it(`${name}: wears the one belt, put in at its mark, and mounts it once`, () => {
      expect(src.split("<!-- bh:belt -->").length).toBe(2);
      expect(src.match(/\.mountBelt\(/g)).toHaveLength(1);
    });
    it(`${name}: carries no belt or note form of its own`, () => {
      expect(src).not.toMatch(/id="(fbForm|notePanel|beltPanel|beltBtn|beltOpen|fbText|fbPoint)"/);
      expect(src).not.toMatch(/fetch\([^)]*api\/feedback/);
    });
  }
  it("haus: what people wrote is marked private, so pointing at it never sends a word of it", () => {
    // belt.js names what you point at by its words, unless it sits in something marked data-private
    expect(belt).toMatch(/const PRIVATE = "[^"]*\[data-private\]/);
    expect(own.haus).toMatch(/<body[^>]* data-private[ >]/);
  });
  it("cells: its own tools ride in the belt, as page tools", () => {
    expect(own.cells).toMatch(/id: 'cells', label: 'Edit the cells'/);
    expect(own.cells).toMatch(/id: 'dials', label: 'Dials: tune the feel'/);
    expect(own.cells).toContain("sky: false");
  });
});
