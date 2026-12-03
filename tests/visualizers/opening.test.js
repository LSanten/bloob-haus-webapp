import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, existsSync } from "fs";
import { OPENING_CSS, ARRIVE_SCRIPT, OPEN_NAME } from "../../lib/visualizers/_engine/opening.js";

// Opening is a motion, never a cut (Leon, 2026-12-02). The engine holds the motion once; every
// one-page visualizer carries an exact copy, and its main picture is the one a card grows into.
const ROOT = new URL("../../lib/visualizers/", import.meta.url);
const src = readFileSync(new URL("_engine/opening.js", ROOT), "utf-8");
const pages = readdirSync(ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith("_") && existsSync(new URL(`${d.name}/page.html`, ROOT)))
  .map((d) => d.name);

describe("the opening motion", () => {
  it("names one thing, and moves only when motion is welcome", () => {
    expect(OPEN_NAME).toBe("bh-open");
    expect(OPENING_CSS).toContain("@media (prefers-reduced-motion: no-preference)");
    expect(OPENING_CSS).toContain("@view-transition { navigation: auto; }");
    expect(OPENING_CSS).toContain("[data-bh-opens] { view-transition-name: bh-open; }");
    expect(ARRIVE_SCRIPT).toContain('matchMedia("(prefers-reduced-motion: no-preference)")');
  });
  it("never pops a page held in a frame (its host moves), and steps aside for the browser's own transition", () => {
    expect(ARRIVE_SCRIPT).toContain("window.top!==window");
    expect(ARRIVE_SCRIPT).toContain("if(e.viewTransition)d.classList.remove(\"bh-arrive\")");
  });
  it("leaves a click that asks for a new tab alone", () => {
    expect(src).toMatch(/e\.metaKey \|\| e\.ctrlKey \|\| e\.shiftKey \|\| e\.altKey/);
  });
});

for (const name of pages) {
  describe(`the ${name} page opens with it`, () => {
    const html = readFileSync(new URL(`${name}/page.html`, ROOT), "utf-8");
    const head = html.slice(0, html.indexOf("</head>"));
    it("carries exact copies of the motion in its head", () => {
      expect(head).toContain(OPENING_CSS);
      expect(head).toContain(ARRIVE_SCRIPT);
    });
    it("marks exactly one main picture as the one a card grows into", () => {
      expect((html.match(/\sdata-bh-opens[\s>]/g) || []).length).toBe(1);
    });
  });
}

describe("the catalog opens with it", () => {
  const ui = readFileSync(new URL("../visualizer-editor/ui.js", ROOT), "utf-8");
  const build = readFileSync(new URL("../../scripts/build-visualizer-editor.js", ROOT), "utf-8");
  it("puts the motion in the head of every catalog page", () => {
    expect(build).toContain("<style>\n${OPENING_CSS}\n</style>\n${ARRIVE_SCRIPT}\n</head>");
  });
  it("every card opens with a motion, and the editor's preview is what it grows into", () => {
    expect(ui).toContain("openWithMotion(a, thumb);");
    expect(ui).not.toMatch(/el\("a", \{ class: "card"(?![^)]*\}, thumb, \.\.\.rest\))/);
    expect(ui).toContain('el("div", { class: "surface", "data-bh-opens": "" }, frame)');
  });
});
