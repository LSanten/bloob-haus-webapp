import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const page = readFileSync(path.join(dir, "page.html"), "utf-8");
const manifest = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf-8"));
const example = page.match(/<script type="text\/markdown" id="example">\n([\s\S]*?)\n<\/script>/)?.[1] ?? "";

// The page's reading and writing, lifted out of it as they are, so the note's round trip is tested.
const start = page.indexOf("// ---- reading a compass note");
const end = page.indexOf("// ---- where the note lives");
const { parseNote, toMd } = new Function(
  `let doc; ${page.slice(start, end)}; return { parseNote, toMd: (d) => { doc = d; return toMarkdown(); } };`,
)();

describe("compass, a one-page visualizer", () => {
  it("is a page, published by the visualizers site", () => {
    expect(manifest.format).toBe("page");
    expect(page).toContain("<title>Compass");
  });

  it("carries an example note that works on its own", () => {
    expect(example).toMatch(/^---\nbloob-shape: compass\ntitle: /);
    expect((example.match(/^# /gm) || []).length).toBe(4);
    expect(example).toMatch(/^Currently:$/m);
    expect(example).toMatch(/^Aim: /m);
  });

  it("reads the example into points, roles, aims and names", () => {
    const d = parseNote(example);
    expect(d.title).toBe("Our Collective Compass");
    expect(d.sections.map((s) => s.angle)).toEqual([0, 90, 180, 270]);
    const roles = d.sections[1].roles;
    expect(roles.map((r) => r.name)).toEqual(["Caretakers", "Hosts", "Helpers", "Guides"]);
    expect(roles[0].sub).toBe("Logistics and care");
    expect(roles[0].aim).toEqual([2, 3]);
    expect(roles[1].aim).toEqual([2, null]);
    expect(roles[2].aim).toEqual([0, null]);
    expect(roles[3].people).toEqual(["Ada", "Sam"]);
    expect(roles[0].people).toEqual([]);
  });

  it("writes what a person could have typed, and reads back to the same compass", () => {
    const once = toMd(parseNote(example));
    expect(toMd(parseNote(once))).toBe(once);
    expect(once).toContain("Currently:\n- (add yourself)");
    expect(once).toContain("points:\n  Why we gather: 0\n  Roles: 90");
  });

  it("places points without a number in the widest gap, snapped to 5 degrees", () => {
    const d = parseNote("# A\n\n# B\n\n# C\n\n# D\n\n# E\n");
    expect(d.sections.map((s) => s.angle)).toEqual([0, 90, 180, 270, 45]);
  });

  it("reads a note with no headings as one point", () => {
    const d = parseNote("just a line");
    expect(d.sections).toHaveLength(1);
    expect(d.sections[0].blocks[0].x).toBe("just a line");
  });

  it("speaks the three messages a host uses, and replies only to its host", () => {
    for (const m of ["bloob-ready", "bloob-note", "bloob-note-changed"]) expect(page).toContain(m);
    expect(page).toContain('parent.postMessage({ type: "bloob-note-changed", md: toMarkdown(), rev: hostRev }, hostOrigin)');
    expect(page).not.toMatch(/bloob-note-changed[^\n]*"\*"\)/);
  });

  it("reads a note from its address", () => {
    expect(page).toContain("new URLSearchParams(location.search).get('note')");
  });

  it("puts note words on the page as text, never as markup", () => {
    expect(page).not.toMatch(/innerHTML\s*=\s*[^\s'"]/);
  });

  it("sends feedback with its context to the post office", () => {
    expect(page).toContain("https://post-office.bloob.haus/api/feedback");
    expect(page).toContain('"visualizer: " + VERSION');
  });
});

describe("compass, held by a room (bloob.haus/viz)", () => {
  const handler = page.slice(page.indexOf('d.type === "bloob-note"'), page.indexOf('d.type === "bloob-note"') + 600);
  it("defers a host note while typing", () => {
    expect(page).toContain("function applyHostNote(md, rev)");
    expect(page).toMatch(/pendingHostMd = md/);
    expect(page).toContain("TYPING_IDLE_MS = 1200");
    expect(page).toMatch(/addEventListener\("focusout"/);
  });
  it("keeps the open point when a host sends a note", () => {
    expect(handler).toContain("applyHostNote(d.md, d.rev)");
    expect(handler).not.toContain("current = 0");
  });
  it("tells the room which version each change started from", () => {
    expect(page).toContain("let hostRev = 0");
    expect(page).toContain('d.type === "bloob-rev"');
    expect(page).toMatch(/applyHostNote\(d\.md, d\.rev\)/);
  });
  it("tells the room about a change at once, and drops a held note the room will merge anyway", () => {
    const changed = page.slice(page.indexOf("function changed()"), page.indexOf("function changed()") + 700);
    expect(changed).toMatch(/if \(noteHome === "host"\) \{ pendingHostMd = null;[^}]*postMessage/);
    expect(changed.indexOf('noteHome === "host"')).toBeLessThan(changed.indexOf("setTimeout"));
  });
  it("has a view mode", () => {
    expect(page).toContain('d.type === "bloob-mode"');
    expect(page).toContain('n.contentEditable = viewOnly ? "false" : "true"');
  });
  it("offers Make your own when not held, as a form a signed-in person sends", () => {
    expect(page).toMatch(/<form[^>]*method="post"[^>]*action="\/viz\/new\?v=compass"/);
  });
});

describe("compass skies: day, dawn and night (Leon, 2026-12-02 evening)", () => {
  it("offers dawn between day and night, and keeps it in this browser", () => {
    expect(page).toMatch(/data-sky="day"[\s\S]*data-sky="dawn"[\s\S]*data-sky="night"/);
    expect(page).toContain(':root[data-theme="dawn"]');
    expect(page).toContain('sv === "dawn"');
  });
  it("a dark system never paints over a chosen dawn", () => {
    expect(page).toContain(':root:not([data-theme="light"]):not([data-theme="dawn"])');
  });
  it("only dawn has a gradient sky", () => {
    const day = page.slice(page.indexOf(":root {"), page.indexOf("@media (prefers-color-scheme: dark)"));
    expect(day).toMatch(/--world-1: transparent; --world-2: transparent; --world-3: transparent/);
    const dawn = page.slice(page.indexOf(':root[data-theme="dawn"]'), page.indexOf(':root[data-theme="dawn"]') + 400);
    expect(dawn).not.toContain("transparent");
  });
});

describe("compass, who is where (79d55eef)", () => {
  const people = page.slice(page.indexOf('d.type === "bloob-people"'), page.indexOf('d.type === "bloob-people"') + 700);
  it("tells the room which point is open, when it opens and when the room first holds it", () => {
    expect(page).toContain('type: "bloob-at", point: current');
    const go = page.slice(page.indexOf("function go(i)"), page.indexOf("function go(i)") + 220);
    expect(go).toContain("tellAt()");
  });
  it("takes where people are only from its own room, and checks every field", () => {
    expect(people).toContain("e.source === parent && e.origin === location.origin");
    expect(people).toContain("Number.isInteger(p.point)");
    expect(people).toMatch(/\/\^#\[0-9a-f\]\{6\}\$\/i\.test\(p\.color\)/);
  });
  it("draws a name as text, never as markup", () => {
    const draw = page.slice(page.indexOf("function drawHere()"), page.indexOf("function drawHere()") + 900);
    expect(draw).toContain("createTextNode(p.initials)");
    expect(draw).not.toContain("innerHTML");
  });
  it("goes to a person's point when their face is tapped in the room, only to a point that exists", () => {
    expect(page).toMatch(/d\.type === "bloob-goto" && e\.source === parent && e\.origin === location\.origin && Number\.isInteger\(d\.point\) && d\.point >= 0 && d\.point < doc\.sections\.length/);
  });
});

describe("compass, bold, italic and links", () => {
  it("shows **bold**, *italic* and [links](https://...) when a paragraph is not being written in", () => {
    expect(page).toContain("function renderInline(node, text)");
    expect(page).toContain('document.createElement("strong")');
    expect(page).toContain('document.createElement("em")');
    expect(page).toMatch(/https\?:/);
  });
  it("Ctrl+B and Ctrl+I wrap the selection in the same marks a person would type", () => {
    expect(page).toMatch(/e\.key === "b" \? "\*\*" : "\*"/);
  });
  it("the text file keeps the marks", () => {
    const d = parseNote("# A\n\nSome **bold** and *soft* words, [a link](https://bloob.haus).\n");
    expect(toMd(d)).toContain("Some **bold** and *soft* words, [a link](https://bloob.haus).");
  });
});

describe("compass roles take as many people as want to come", () => {
  it("never caps a role and shows no count", () => {
    expect(page).not.toContain('" of " + aimText');
    expect(page).not.toMatch(/max == null \|\| r\.people\.length < max/);
  });
});

describe("a shared compass cannot be emptied by one person", () => {
  it("hides Start a blank one while a room holds the page", () => {
    expect(page).toMatch(/\.held[^{]*#startBlank[^{]*\{[^}]*display:\s*none/);
  });
});
