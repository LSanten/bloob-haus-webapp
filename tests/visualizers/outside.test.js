import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, existsSync } from "fs";
import { pageExample } from "../../scripts/build-visualizer-editor.js";
import { parseFlatFrontmatter } from "../../lib/visualizer-editor/render-note.js";
import * as compass from "../../lib/visualizers/compass/closed.js";
import * as cells from "../../lib/visualizers/cells/closed.js";
import * as haus from "../../lib/visualizers/haus/closed.js";

// Everything has a shape (Leon, 2026-12-02: "things feel real once they have a shape, always have a
// shape. so we need to force visualizers to have an outside shape always - can be simple - but needs to
// be more than text"). Every visualizer that makes a whole note into an object ships an outside from
// its first day, drawn from the top block alone. This test is the force.
const ROOT = new URL("../../lib/visualizers/", import.meta.url);
const read = (rel) => readFileSync(new URL(rel, ROOT), "utf-8");
const folders = readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith("_")).map((d) => d.name);
const manifest = (name) => (existsSync(new URL(`${name}/manifest.json`, ROOT)) ? JSON.parse(read(`${name}/manifest.json`)) : null);
const exportsRenderClosed = (name) => readdirSync(new URL(`${name}/`, ROOT)).filter((f) => f.endsWith(".js") && !f.endsWith(".test.js")).some((f) => /export function renderClosed\b/.test(read(`${name}/${f}`)));
// A drawn thing, not only words: at least one shape element.
const DRAWN = /<(circle|ellipse|path|polygon|polyline|rect|line)\b/;

const objectMakers = folders.filter((n) => { const m = manifest(n); return m && (m.format === "page" || m.format === "template" || m.scope === "page"); });

describe("every object-making visualizer has an outside", () => {
  it("finds the ones that make objects (so a new one cannot slip past)", () => {
    for (const n of ["compass", "cells", "haus", "letter", "marble", "note", "vinyl-sleeve"]) expect(objectMakers).toContain(n);
  });
  for (const name of objectMakers) {
    it(`${name} ships one`, () => {
      const m = manifest(name);
      if (m.format === "page") {
        // a one-page visualizer draws its outside with closed.js beside its page
        expect(existsSync(new URL(`${name}/closed.js`, ROOT)), `${name}/closed.js`).toBe(true);
        expect(read(`${name}/closed.js`)).toMatch(/export function renderClosed\(/);
      } else if (m.format === "template") {
        // a template: closed.html, or no closed.html and its closed look is its open one at 0 (the note's rolled tip)
        expect(existsSync(new URL(`${name}/closed.html`, ROOT)) || existsSync(new URL(`${name}/open.html`, ROOT))).toBe(true);
      } else {
        expect(exportsRenderClosed(name), `${name} exports renderClosed`).toBe(true);
      }
    });
  }
});

const outsides = { compass, cells, haus };
for (const [name, mod] of Object.entries(outsides)) {
  const example = pageExample(read(`${name}/page.html`));
  const { data, body } = parseFlatFrontmatter(example);
  describe(`the ${name}'s outside`, () => {
    it("is drawn from the top block alone, one SVG, and more than text", () => {
      const svg = mod.renderClosed(data);
      expect(svg.startsWith("<svg")).toBe(true);
      expect(svg).toMatch(DRAWN);
      expect(svg).toContain(String(data.title));
      expect(svg).toMatch(/role="img" aria-label="[^"]+"/);
    });
    it("is the same picture every time for the same note", () => {
      expect(mod.renderClosed(data, { md: body })).toBe(mod.renderClosed(data, { md: body }));
    });
    it("still draws a shape with nothing in its top block", () => {
      expect(mod.renderClosed({})).toMatch(DRAWN);
      expect(mod.renderClosed(undefined)).toMatch(DRAWN);
    });
    it("escapes every word it draws", () => {
      const svg = mod.renderClosed({ title: '<script>alert(1)</script> & "q"', points: { "<img src=x>": 0 } }, { md: "# <b>x</b>\n## <i>y</i>\n- z\n" });
      expect(svg).not.toMatch(/<script|<img|<b>|<i>/);
      expect(svg).toContain("&lt;script&gt;");
    });
    it("imports nothing, so any host can carry it as it is", () => {
      expect(read(`${name}/closed.js`)).not.toMatch(/^\s*import\s/m);
      expect(read(`${name}/closed.js`)).toMatch(/^\/\/ @ts-check/);
    });
    it("is typed with no em dashes in what it draws", () => {
      expect(mod.renderClosed(data, { md: body })).not.toContain("—");
    });
  });
}

describe("the compass's outside reads like the open compass", () => {
  it("puts the top block's points round the rim, the needle on the first", () => {
    const svg = compass.renderClosed({ title: "T", points: { North: 0, East: 90 } });
    expect(svg).toContain(">North<");
    expect(svg).toContain(">East<");
    expect(svg).toContain('class="needle" transform="rotate(0 ');
  });
  it("reads points written as lines too (a flat top-block reader keeps them as text)", () => {
    expect(compass.compassPoints({ points: "Why we gather: 0\nRoles: 90" })).toEqual([{ name: "Why we gather", angle: 0 }, { name: "Roles", angle: 90 }]);
  });
  it("with the inside, places unnumbered points as the open page does: north, east, south, west, then the widest gap", () => {
    const pts = compass.compassPoints({ points: { B: 45 } }, { md: "# A\n\n# B\n\n# C\n\n# D\n\n# E\n" });
    expect(pts).toEqual([{ name: "A", angle: 0 }, { name: "B", angle: 45 }, { name: "C", angle: 180 }, { name: "D", angle: 270 }, { name: "E", angle: 115 }]); // the widest gap, 45° to 180°, snapped to 5° as the page does
  });
  it("names at most eight points and none crowded onto another; every point keeps its dot", () => {
    const points = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`P${i}`, i * 30]));
    points.Close = 10;
    const svg = compass.renderClosed({ title: "Many", points });
    expect((svg.match(/class="pt"/g) || []).length).toBe(13);
    expect((svg.match(/class="label"/g) || []).length).toBeLessThanOrEqual(8);
    expect(svg).not.toContain(">Close<");
  });
});

describe("the cells' outside shows the note's shape", () => {
  // f3a71e0d (Leon, 2026-12-03): the outside looks like the open page as it settles.
  it("one ochre centre per ##, one rose bud per top bullet ringed round it, as the open page draws them", () => {
    const svg = cells.renderClosed({ title: "T" }, { md: "## A\n- a\n- b\n## B\n- c\n  - not a bud\n## C\n" });
    expect((svg.match(/class="cell d0"/g) || []).length).toBe(3);
    expect((svg.match(/class="cell d1"/g) || []).length).toBe(3);
    expect(svg).not.toContain('class="cell d2"');
    expect(svg).toContain('stroke="#a97c1a"'); // centres: ochre
    expect(svg).toContain('stroke="#d4698d"'); // buds: rose
  });
  it("one centre or none to read: one ochre cell with its ring", () => {
    const svg = cells.renderClosed({ title: "T" }, { md: "## Only\n- a\n- b\n- c\n" });
    expect((svg.match(/class="cell d0"/g) || []).length).toBe(1);
    expect((svg.match(/class="cell d1"/g) || []).length).toBe(3);
  });
  it("two centres sit side by side, as the open page's grid puts them on a wide screen", () => {
    const svg = cells.renderClosed({ title: "T" }, { md: "## A\n- a\n## B\n- b\n" });
    // a cell's centre: the average of its outline's points
    const centres = [...svg.matchAll(/class="cell d0"><path d="([^"]+)"/g)].map((m) => {
      const n = m[1].match(/-?[\d.]+/g).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
      return [xs.reduce((a, b) => a + b, 0) / xs.length, ys.reduce((a, b) => a + b, 0) / ys.length];
    });
    expect(centres).toHaveLength(2);
    expect(Math.abs(centres[0][1] - centres[1][1])).toBeLessThan(12); // same row
    expect(Math.abs(centres[0][0] - centres[1][0])).toBeGreaterThan(40); // apart
  });
  it("from the top block alone, its cluster is seeded from the title", () => {
    expect(cells.renderClosed({ title: "Garden" })).toBe(cells.renderClosed({ title: "Garden" }));
    expect(cells.renderClosed({ title: "Garden" })).not.toBe(cells.renderClosed({ title: "Kitchen" }));
  });
});

describe("the haus's outside is a haus, with a lit room for each room", () => {
  const rooms = (svg) => (svg.match(/class="room"/g) || []).length;
  it("the example's card shows as many rooms as the example has", () => {
    const page = read("haus/page.html"), has = new Set([...page.matchAll(/data-path="([^"/]+)\//g)].map((m) => m[1]));
    expect(has.size).toBe(3);
    expect(rooms(haus.renderClosed(parseFlatFrontmatter(pageExample(page)).data))).toBe(3);
  });
  it("from the top block alone, how many rooms it shows is seeded from the title", () => {
    for (const title of ["Garden", "Kitchen", "Workshop", "A small haus"]) {
      expect(rooms(haus.renderClosed({ title }))).toBeGreaterThanOrEqual(2);
      expect(rooms(haus.renderClosed({ title }))).toBeLessThanOrEqual(4);
    }
    expect(haus.renderClosed({ title: "Garden" })).not.toBe(haus.renderClosed({ title: "Kitchen" }));
  });
  it("a host that has the folder says how many rooms there are, up to the six that fit", () => {
    for (const n of [1, 2, 3, 5, 6]) expect(rooms(haus.renderClosed({ title: "T" }, { rooms: n }))).toBe(n);
    expect(rooms(haus.renderClosed({ title: "T" }, { rooms: 40 }))).toBe(6);
  });
  it("a folder without rooms is still a haus, with nothing lit", () => {
    const svg = haus.renderClosed({ title: "T" }, { rooms: 0 });
    expect(rooms(svg)).toBe(0);
    expect(svg).toMatch(DRAWN);
  });
});
