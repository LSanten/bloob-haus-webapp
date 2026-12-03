import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const page = readFileSync(path.join(dir, "page.html"), "utf-8");
const manifest = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf-8"));
const example = page.match(/<script type="text\/markdown" id="seeds">\n([\s\S]*?)\n<\/script>/)?.[1] ?? "";

describe("cells, a one-page visualizer", () => {
  it("is a page, published by the visualizers site", () => {
    expect(manifest.format).toBe("page");
    expect(page).toContain("<title>Cells");
  });
  it("carries an example note that works on its own (making-visualizers.md, rung 0)", () => {
    expect(example).toMatch(/^---\ntitle: /);
    expect((example.match(/^## /gm) || []).length).toBeGreaterThanOrEqual(2);
    expect(example).toMatch(/^\s+- ".+" \(.+\)$/m);
    expect(example).toMatch(/^\s+- comment: /m);
    expect(example).toMatch(/^\s+- tied to: /m);
  });
  it("speaks the three messages a host uses, and replies only to its host", () => {
    for (const m of ["bloob-ready", "bloob-note", "bloob-note-changed"]) expect(page).toContain(m);
    expect(page).toContain("parent.postMessage({type:'bloob-note-changed', md: toMarkdown()}, hostOrigin)");
    expect(page).not.toMatch(/bloob-note-changed[^\n]*'\*'\)/);
  });
  it("reads a note from its address", () => {
    expect(page).toContain("new URLSearchParams(location.search).get('note')");
  });
  it("draws note words as text, never as markup", () => {
    // the reading strip and the screen-reader list take words through textContent or esc()
    expect(page).toContain("readTxt.textContent = txt");
    expect(page).toContain("${esc(words)}");
  });
});

describe("cells is the drawing; its tools stay put away until asked for", () => {
  it("starts quiet: the body has no gui class; the dials open from the one belt", () => {
    expect(page).toMatch(/<body[^>]*data-style="glassine"[^>]*>/);
    expect(page).not.toMatch(/<body[^>]*class="[^"]*\bgui\b/);
    expect(page).toContain('id="guiToggle"');
    expect(page).toMatch(/body:not\(\.gui\) \.panel[^{]*\{[^}]*display:\s*none/);
    expect(page).toMatch(/id: 'dials', label: 'Dials: tune the feel'/);
  });
  it("the button opens the tools and dials, and the visitor's choice is kept in this browser", () => {
    expect(page).toContain("document.body.classList.toggle('gui'");
    expect(page).toContain("'bloob-cells:gui'");
  });
});

describe("cells carries the one belt, with its note, always", () => {
  it("sends a note with its context to the post office", () => {
    expect(page).toContain("https://post-office.bloob.haus/api/feedback");
    expect(page).toContain('"visualizer: cells');
    expect(page).toContain("<!-- bh:belt -->");
  });
  it("stays visible while the tools are put away", () => {
    expect(page).not.toMatch(/body:not\(\.gui\)[^{]*(#noteBtn|\.note-btn|#notePanel)/);
  });
});

describe("cells has a way back to the shelf", () => {
  it("links to all visualizers, and keeps the link while the tools are put away", () => {
    expect(page).toMatch(/<a[^>]*class="shelf-link"[^>]*href="\.\.\/"/);
    expect(page).not.toMatch(/body:not\(\.gui\)[^{]*\.shelf-link/);
  });
});
