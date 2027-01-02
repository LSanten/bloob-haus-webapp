/**
 * The letter's pure renderers. Ported with the letter from the post office
 * (bloob-haus-cloud/app/test/letter-closed.test.ts and note-render.test.ts, 2026-11-16);
 * the tests for the paper in the envelope, the webapp's glue and the copy rule are new here.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { renderBack, renderClosed, renderTearing, TEARS, renderEnvelopeSvg, heapOf, renderHeld, wrappingOf, POUCH } from "./renderer.js";
import { renderPaper, renderPaperBody, paperDateLine, thingsIn } from "./paper.js";
import { renderNote, renderFilescope, hausEnvelope, dayOf, stateOf, drawThing, holdsOf, ENVELOPE_KEYS } from "./index.js";
import { renderSite, siteName, SITE_LOOKS } from "./site.js";
import { renderOutside } from "../marble/outside.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** What the envelope says, as a reader hears it: tags gone, entities decoded, spaces collapsed. */
const text = (html) => html.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

describe("renderClosed", () => {
  it("draws a sealed envelope with to/from/stamp, escaped; no dates typed on the outside", () => {
    const html = renderClosed({ to: "Whitney <3", from: "Leon", date_created: "2026-09-17", stamp: "no-rush" });
    expect(html).toContain("Whitney &lt;3");
    expect(html).toContain("Leon");
    expect(html).toContain("no rush");
    expect(html).toContain("sealed, not opened yet");
    expect(text(html)).not.toContain("2026-09-17");   // the written date is inside, on the paper (2026-11-12)
    expect(text(html)).toContain("to: Whitney <3");
    expect(html).not.toContain("<3");
    expect(html).toMatch(/<figure[^>]*class="bh-env envelope envelope-sealed"/);
  });
  it("draws timing, intention, need and the writer's own fields; an old `stamp` still reads as timing", () => {
    const html = renderClosed({ date_created: "2026-09-24", timing: "please-open-soon", intention: "a thank you", need: "a short answer is fine", mood: "sunny", "sealed-id": "abc", mark_sticker: "x" });
    expect(html).toContain('aria-label="A stamp: open soon, please"');   // the timing is the stamp (2026-11-12)
    expect(text(html)).toContain("OPEN SOON please");
    expect(html).toContain("a thank you");
    expect(text(html)).toContain("a short answer is fine");   // wrapped onto two lines of the drawing, still one sentence
    expect(text(html)).toContain("mood: sunny");
    expect(html).not.toContain("sealed-id");
    expect(html).not.toContain("mark_sticker");
    expect(renderClosed({ date_created: "2026-09-24", stamp: "no-rush" })).toContain("no rush");
  });
  it("the writer's own timing goes on the stamp; words too long for a stamp are typed on the envelope", () => {
    const short = renderClosed({ date_created: "2026-09-24", timing: "on your birthday" });
    expect(short).toContain('aria-label="A stamp: on your birthday"');
    expect(text(short)).not.toContain("timing:");
    const long = "open it when the first snow falls on the roof";
    const html = renderClosed({ date_created: "2026-09-24", timing: long });
    expect(text(html)).toContain(`timing: ${long}`);
    expect(html).toContain('aria-label="A stamp"');
  });
  it("the system's own bloob-* keys are never drawn as if the writer wrote them", () => {
    const html = renderClosed({ date_created: "2026-09-20", "bloob-copied-from": "mail/xxxm9d8588cx07j96a6dhd97", mood: "sunny" });
    expect(html).not.toContain("copied");
    expect(text(html)).toContain("mood: sunny");
  });
  it("a stamp named like an Object property is shown verbatim, not looked up", () => {
    expect(renderClosed({ date_created: "2026-09-17", stamp: "constructor" })).toContain("constructor");
  });
  it("lots of writing: all of it is on the face, nothing cut to … or counted away (2026-11-12)", () => {
    const many = { date_created: "2026-09-17", date_postmarked: "2026-09-18", intention: "hi", need: "nothing" };
    for (let i = 0; i < 5; i++) many[`field_${i}`] = `value ${i} `.repeat(12);
    const html = renderClosed(many);
    for (let i = 0; i < 5; i++) expect(text(html)).toContain(`field ${i}: ${`value ${i} `.repeat(12).trim()}`);
    expect(text(html)).not.toMatch(/more|…/);
  });
  it("shows the post office's postmark when there is no stamp", () => {
    const html = renderClosed({ date_created: "2026-09-17", date_postmarked: "2026-09-20" });
    expect(text(html)).not.toContain("postmarked");   // the postmark says it (2026-11-12)
    expect(html).toContain('aria-label="Postmarked 2026-09-20"');
    expect(html).toContain("BLOOB HAUS POST");
    expect(text(html)).toContain("20 SEP");
    expect(text(html)).not.toContain("written");
  });
  it("draws a torn envelope once opened", () => {
    const html = renderClosed({ date_created: "2026-09-17", opened: "2026-09-20T10:00:00.000Z" });
    expect(html).toContain("opened");
    expect(html).not.toContain("sealed");
    expect(html).not.toContain("not opened yet");
  });
});

describe("renderTearing (U17)", () => {
  const env = { to: "Whitney", from: "Leon", date_created: "2026-10-02" };
  const tearLength = (html) => (/<path class="tear" d="([^"]*)"/.exec(html)?.[1].split(" L").length ?? 0);

  it("each tear rips more of the top, and changes nothing else on the envelope", () => {
    const outside = (html) => text(html).replace(/sealed, not opened yet|tearing open|torn open/, "");
    const closed = renderClosed(env);
    expect(tearLength(closed)).toBe(0);
    const frames = [1, 2, 3].map((n) => renderTearing(env, n));
    for (const f of frames) expect(outside(f)).toBe(outside(closed));
    expect(tearLength(frames[0])).toBeLessThan(tearLength(frames[1]));
    expect(tearLength(frames[1])).toBeLessThan(tearLength(frames[2]));
  });

  it("the last tear is the same tear the opened envelope has, and only it lets the strip float away", () => {
    const opened = renderClosed({ ...env, opened: "2026-10-02" });
    const last = renderTearing(env, TEARS);
    expect(/<path class="tear" d="[^"]*"/.exec(last)?.[0]).toBe(/<path class="tear" d="[^"]*"/.exec(opened)?.[0]);
    expect(last).toContain("bh-env__ghost");
    expect(renderTearing(env, 2)).not.toContain("bh-env__ghost");
    expect(opened).not.toContain("bh-env__ghost");
    expect(opened).toContain("bh-env__peek");
    // Torn all the way, the paper is already there to be seen (and taken out); not before.
    expect(last).toContain("bh-env__peek");
    expect(renderTearing(env, 2)).not.toContain("bh-env__peek");
  });

  // Leon, 2026-12-15 (2b98e3a8): the strip that floats off had sharp corners and no grain, "it should
  // just exactly look the same the way that part that was torn off looked" while it was being torn.
  it("the strip that floats away is the envelope's own top: the same paper, grain and folds, cut along the tear", () => {
    for (const e of [env, { ...env, intention: "so many words that the envelope grows ".repeat(12) }]) {
      const last = renderTearing(e, TEARS);
      const at = last.indexOf('<div class="bh-env__body bh-env__body--drawn bh-env__ghost"');
      expect(at).toBeGreaterThan(0);
      const body = last.slice(0, at), strip = last.slice(at);
      const sheet = (html) => /<g aria-hidden="true"><rect class="paper".*?<\/g><\/g>/.exec(html)?.[0];
      expect(sheet(strip)).toBeTruthy();
      expect(sheet(strip)).toBe(sheet(body));             // drawn once, used twice
      expect(strip).toMatch(/class="paper" width="320" height="[\d.]+" rx="12"/);   // round corners
      expect(strip).toContain('class="bh-env__rip"');      // torn along the same line
      expect(text(strip)).toBe("");                        // no word is there twice
      expect(strip).not.toContain("id=");                  // and no id
      expect(strip).toContain('aria-hidden="true"');
    }
  });

  it("the strip and what is left of the envelope are cut along the same tear, and meet", () => {
    const cuts = [...renderTearing(env, TEARS).matchAll(/clip-path:polygon\(([^"]*)\)"/g)].map((m) => m[1].split(", "));
    expect(cuts).toHaveLength(2);
    const ys = (cut) => cut.filter((p) => p.endsWith("cqi")).map((p) => Number(/ ([\d.]+)cqi$/.exec(p)[1]));
    const [rest, strip] = cuts.map(ys);
    expect(rest).toHaveLength(41);
    expect(strip).toHaveLength(41);
    strip.slice().reverse().forEach((y, i) => { expect(y - rest[i]).toBeGreaterThan(0); expect(y - rest[i]).toBeLessThan(0.6); });
  });

  it("says it is tearing, then torn, and never claims the office opened it", () => {
    expect(renderTearing(env, TEARS)).toContain("torn open");
    expect(renderTearing(env, TEARS)).not.toMatch(/>opened|\bopened\b(?! for)/);
    const html = renderTearing(env, 1);
    expect(html).toContain("tearing open");
    expect(html).toMatch(/class="bh-env envelope envelope-sealed envelope-tearing"/);
    expect(html).not.toContain("sealed, not opened yet");
  });

  it("is pure: same envelope, same tear, same picture", () => {
    expect(renderTearing(env, 2)).toBe(renderTearing(env, 2));
  });

  it("every letter tears its own way", () => {
    const a = /<path class="tear" d="[^"]*"/.exec(renderTearing(env, 3))?.[0];
    const b = /<path class="tear" d="[^"]*"/.exec(renderTearing({ ...env, to: "Michelle" }, 3))?.[0];
    expect(a).not.toBe(b);
  });
});

describe("renderBack: the other side of the same envelope (2026-11-15)", () => {
  const env = { to: "Whitney <3", from: "Leon", date_created: "2026-09-17", date_postmarked: "2026-09-20", timing: "no-rush", intention: "a thought" };

  it("is its own back, a picture only: flap, seams, a seal, the office's line; nothing of the writer's", () => {
    const back = renderBack(env);
    expect(back).toMatch(/<figure class="bh-env bh-env--back" data-state="sealed"[^>]*aria-hidden="true"/);
    expect(back).not.toMatch(/class="[^"]*\benvelope\b/);   // the letter is named once, by its front
    for (const piece of ["flap-paper", `class="seam"`, "bh-env__seal", "bh-env__office"]) expect(back).toContain(piece);
    expect(back).toContain("bloob haus \u00b7 encrypted post office");
    expect(back).not.toContain("\u2014");   // no em dash in product copy
    expect(back).not.toContain("bh-env__status");   // the front has the words for the ear
    for (const theirs of ["Whitney", "Leon", "a thought", "bh-env__stamp", "bh-env__postmark", " id="]) expect(back).not.toContain(theirs);
  });

  it("is in the same state as the front: sealed, torn so far, opened", () => {
    expect(renderBack(env)).not.toContain("clip-path");
    expect(renderBack(env)).not.toContain("bh-env__peek");
    expect(renderBack(env, 2)).toContain(`data-tears="2"`);
    expect(renderBack(env, 2)).toContain(`data-state="tearing"`);
    expect(renderBack(env, 2)).toContain("bh-env__rip--back");
    expect(renderBack(env, 2)).not.toContain("clip-path");
    const opened = renderBack({ ...env, opened: "2026-10-02" });
    expect(opened).toContain(`data-state="opened"`);
    expect(opened).toContain("bh-env__peek");
    expect(opened).toContain("clip-path");
    expect(renderBack(env, TEARS)).toContain("clip-path");
  });

  it("is torn along the same edge, seen from behind: the clip is the front's, mirrored", () => {
    const pts = (html) => /clip-path:polygon\(([^)]*\)?[^"]*)"/.exec(html)[1].split(", ").map((p) => p.split(" "));
    const f = pts(renderClosed({ ...env, opened: "2026-10-02" })), b = pts(renderBack({ ...env, opened: "2026-10-02" }));
    expect(b.length).toBe(f.length);
    const tearPts = f.length - 2;
    expect(b[4][1]).toBe(f[tearPts - 1 - 4][1]);
    expect(parseFloat(b[4][0])).toBeCloseTo(100 - parseFloat(f[tearPts - 1 - 4][0]), 1);
  });

  it("is pure", () => {
    expect(renderBack(env, 1)).toBe(renderBack(env, 1));
  });
});

describe("renderEnvelopeSvg: the page's face, standalone for a printer (Leon, 2026-11-15)", () => {
  it("is one SVG with its look and words written in, never opened", () => {
    const svg = renderEnvelopeSvg({ to: "Steph", from: "Leon", timing: "no-rush", date_postmarked: "2026-11-15", opened: "2026-11-15" });
    expect(svg).toMatch(/^<svg class="bh-env__drawing" xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 320 200.0"/);
    expect(svg).toContain("<style>");
    expect(text(svg)).toContain("to: Steph from: Leon");
    expect(svg).toContain("BLOOB HAUS POST");
  });
  it("grows taller for long words instead of cutting them, at every size the same lines", () => {
    const long = renderEnvelopeSvg({ to: "Steph", intention: "word ".repeat(80).trim() });
    const h = Number(/viewBox="0 0 320 ([\d.]+)"/.exec(long)[1]);
    expect(h).toBeGreaterThan(200);
    expect(text(long)).not.toContain("…");
  });
});


describe("renderPaperBody: what may be written on the paper", () => {
  it("renders basic markdown", () => {
    expect(renderPaperBody("Hi **bb**")).toBe("<p>Hi <strong>bb</strong></p>\n");
  });
  it("shows raw HTML as text, never as tags", () => {
    const out = renderPaperBody('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>');
    expect(out).not.toContain("<script>");
    expect(out).toContain("&lt;script&gt;");
    expect(out).not.toMatch(/<img/);
  });
  it("renders images as their alt text and never emits an <img>", () => {
    const out = renderPaperBody("![a stamp](https://tracker.example/pixel.png)");
    expect(out).not.toContain("<img");
    expect(out).not.toContain("tracker.example");
    expect(out).toContain('<span class="img-alt">a stamp</span>');
  });
  it("keeps single line breaks — a letter's line endings are meant", () => {
    expect(renderPaperBody("one line\nand the next")).toBe("<p>one line<br>\nand the next</p>\n");
    // a blank line is still a new paragraph
    expect(renderPaperBody("a\n\nb")).toBe("<p>a</p>\n<p>b</p>\n");
  });
  it("turns a pasted URL into a link, with rel=noopener, and leaves dangerous schemes alone", () => {
    const out = renderPaperBody("see https://bloob.haus for more");
    expect(out).toContain('href="https://bloob.haus"');
    expect(out).toMatch(/rel="noopener[^"]*"/);
    expect(renderPaperBody("javascript:alert(1)")).not.toContain("<a");
  });
  it("adds rel=noopener to links and drops javascript: urls", () => {
    expect(renderPaperBody("[x](https://example.com)")).toContain("noopener");
    // markdown-it's validateLink rejects the javascript: scheme outright, so the
    // whole construct falls back to literal text rather than an <a href=...> —
    // there is no clickable link. Assert on the real security property (no
    // javascript: href is ever emitted) rather than substring absence, since the
    // literal source text "javascript:alert(1)" legitimately survives as prose.
    expect(renderPaperBody("[x](javascript:alert(1))")).not.toContain('href="javascript:');
  });
});

describe("a link's tab is decided by where it goes (ui-principles #15, Leon 2026-11-15)", () => {
  const HOST = "post-office.bloob.haus";
  it("another host, even another bloob.haus subdomain, opens a new tab and is told nothing", () => {
    for (const url of ["https://example.com/x", "https://leons.bloob.haus/", "http://bloob.haus"]) {
      const out = renderPaperBody(`[x](${url})`, HOST);
      expect(out).toContain('target="_blank"');
      expect(out).toContain('rel="noopener noreferrer"');
    }
  });
  it("this host, a relative link, mail and phone stay in the tab", () => {
    for (const url of ["https://post-office.bloob.haus/counter", "/lockers/abc", "mailto:a@b.c", "tel:+491234"]) {
      expect(renderPaperBody(`[x](${url})`, HOST)).not.toContain("target=");
    }
  });
  it("without knowing where it is drawn, any web address counts as elsewhere", () => {
    expect(renderPaperBody("see https://post-office.bloob.haus")).toContain('target="_blank"');
  });
});

describe("renderPaper: the open sheet is plain", () => {
  it("holds the day it was written and the words, and nothing else from the envelope", () => {
    const html = renderPaper({ to: "Whitney", from: "Leon", date_created: "2026-11-16" }, "Thank you.");
    expect(html).toBe('<article class="bh-paper"><p class="bh-paper__date">2026-11-16</p><div class="note-body bh-paper__body"><p>Thank you.</p>\n</div></article>');
    expect(html).not.toMatch(/Dear|Whitney|Leon/);   // no greeting, no signature made from the envelope
  });
  it("has no date line when the envelope has none", () => {
    expect(renderPaper({}, "hi")).not.toContain("bh-paper__date");
  });
});

describe("the paper in the envelope (Leon's feedback, 2026-11-16)", () => {
  const env = { to: "Whitney", from: "Leon", date_created: "2026-11-15" };
  const opened = { ...env, opened: "2026-11-16" };
  const inside = { html: renderPaperBody("The lake was **still**.\nI keep thinking of it.") };
  const peek = (html) => /<div class="bh-env__peek[^>]*>[\s\S]*?(?=<div class="bh-env__body)/.exec(html)?.[0] ?? "";

  it("with nothing known of the inside, it is the blank short paper it always was", () => {
    expect(peek(renderClosed(opened))).toBe('<div class="bh-env__peek" aria-hidden="true"></div>');
    expect(renderClosed(opened, {})).toBe(renderClosed(opened));
    expect(renderClosed(opened, undefined)).toBe(renderClosed(opened));
  });

  it("with the words, the paper carries the letter's beginning, set like the top of the sheet", () => {
    const p = peek(renderClosed(opened, inside));
    expect(p).toContain('<div class="bh-env__peek bh-env__peek--paper"><div class="bh-env__sheet">');
    expect(p).toContain('<p class="bh-paper__date">2026-11-15</p>');
    expect(p).toContain('<div class="note-body bh-paper__body"><p>The lake was <strong>still</strong>.<br>');
    expect(p).not.toContain("aria-hidden");   // real words, for the ear too
    expect(text(p)).not.toMatch(/Dear|Whitney|Leon/);   // the paper stays plain
  });

  it("a host that writes its own date line on the sheet passes it, so the paper's top is the sheet's top", () => {
    const p = peek(renderClosed(opened, { ...inside, date: "written 15 Nov 2025 <b>" }));
    expect(p).toContain('<p class="bh-paper__date">written 15 Nov 2025 &lt;b&gt;</p>');
    expect(p).not.toContain("2026-11-15");
  });

  it("the last tear shows it too, so the paper taken out is the one that was seen", () => {
    expect(peek(renderTearing(env, TEARS, inside))).toContain("I keep thinking of it.");
  });

  it("a sealed envelope never shows the inside, even when a host passes it", () => {
    expect(renderClosed(env, inside)).toBe(renderClosed(env));
    for (const t of [0, 1, 2]) expect(renderTearing(env, t, inside)).toBe(renderTearing(env, t));
    expect(renderBack(env, 0, inside)).toBe(renderBack(env));
    expect(renderClosed(env, inside)).not.toContain("lake");
  });

  it("the picture for a link preview takes no inside at all", () => {
    expect(renderEnvelopeSvg.length).toBe(1);
    expect(renderEnvelopeSvg(opened, inside)).toBe(renderEnvelopeSvg(opened));
    expect(renderEnvelopeSvg(opened, inside)).not.toContain("lake");
  });

  it("without words, a host may say how long the letter is: the blank paper is that long", () => {
    expect(peek(renderClosed(opened, { lines: 3 }))).toBe('<div class="bh-env__peek" style="--bh-peek-h:22.2cqi" aria-hidden="true"></div>');
    expect(peek(renderClosed(opened, { lines: 1 }))).toContain("--bh-peek-h:16.0cqi");   // a short letter, a short paper
    expect(peek(renderClosed(opened, { lines: 400 }))).toContain("--bh-peek-h:1530.8cqi");   // the look folds it to the envelope
  });

  it("the look folds the paper to fit, and keeps the words to the part that sticks out", () => {
    const css = readFileSync(path.join(HERE, "styles.css"), "utf-8");
    expect(css).toMatch(/\.bh-env__peek--paper \{ top: -18cqi;[^}]*max-height: calc\(100% - 12\.5cqi \+ 18cqi\)[^}]*overflow: hidden/);
    expect(css).toMatch(/\.bh-env__peek\[style\*="--bh-peek-h"\] \{[^}]*max-height: calc\(100% - 12\.5cqi \+ 5\.6cqi\)/);
    // at its longest it ends above the to and from line (Leon, 2026-11-17)
    // the words are gone by 22.2cqi down the paper; 18cqi of it stick out, so that is 4.2cqi into the
    // envelope, above the highest the torn edge can be (19 - 2.2 - 1.1 - 1.3 of 320, minus the clip's 0.25cqi)
    expect(css).toMatch(/\.bh-env__sheet \{[^}]*[^-]mask-image: linear-gradient\(#000 18\.6cqi, transparent 22\.2cqi\)/);
    expect(22.2 - 18).toBeLessThan(((19 - 2.2 - 1.1 - 1.3) * 0.3125) - 0.25);
  });

  it("the back has the same paper, as long as the front's, its words not shown", () => {
    const back = renderBack(opened, undefined, inside);
    expect(back).toContain("bh-env__peek--paper");
    expect(back).toMatch(/^<figure class="bh-env bh-env--back"[^>]*aria-hidden="true"/);
    expect(readFileSync(path.join(HERE, "styles.css"), "utf-8")).toContain(".bh-env--back .bh-env__sheet { visibility: hidden; }");
  });
});

describe("line breaks and a free note on the envelope (2026-11-16)", () => {
  const said = (html) => [...html.matchAll(/<text class="words-said"[^>]*>(.*?)<\/text>/g)].map((m) => text(m[1]));

  it("a line break the writer typed starts a new line, in the page's face and in the printed one", () => {
    const env = { to: "A", intention: "one\ntwo three", need: "x\ny", envelope_note: "water the plants\nthe key is under the pot" };
    const lines = ["one", "two three", "need: x", "y", "water the plants", "the key is under the pot"];
    expect(said(renderClosed(env))).toEqual(lines);
    expect(said(renderEnvelopeSvg(env))).toEqual(lines);
    expect(text(renderClosed(env))).toContain("one two three need: x y water the plants the key is under the pot");   // lines stay apart for the ear
  });

  it("a long typed line still wraps by counting characters; empty lines are left out", () => {
    const lines = said(renderClosed({ envelope_note: "first\n\n" + "word ".repeat(30).trim() }));
    expect(lines[0]).toBe("first");
    expect(lines.length).toBeGreaterThan(3);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(42);
  });

  it("the free note is typed as it is, with no label, and escaped", () => {
    const html = renderClosed({ envelope_note: "5 < 6 & \"so\"" });
    expect(html).toContain("5 &lt; 6 &amp; &quot;so&quot;");
    expect(html).not.toContain("envelope note");
    expect(html).not.toContain("envelope_note");
  });

  it("an envelope with no line breaks is drawn exactly as before", () => {
    expect(said(renderClosed({ intention: "a thank you", need: "nothing" }))).toEqual(["a thank you", "need: nothing"]);
  });
});

describe("the paper's date line", () => {
  it("with nothing passed it is the envelope's date_created as it stands (the post office today)", () => {
    expect(renderPaper({ date_created: "2026-11-16" }, "hi")).toContain('<p class="bh-paper__date">2026-11-16</p>');
  });
  it("a host may pass the days: written, and updated when it is another day", () => {
    expect(paperDateLine({ written: "2025-10-05", updated: "2026-09-20" })).toBe("written 5 Oct 2025 · updated 20 Sep 2026");
    expect(paperDateLine({ written: "2025-10-05", updated: "2025-10-05T18:00:00Z" })).toBe("written 5 Oct 2025");
    expect(paperDateLine({ updated: "2026-09-20" })).toBe("updated 20 Sep 2026");
    expect(paperDateLine({})).toBe("");
    expect(paperDateLine({ written: "last spring" })).toBe("written last spring");
    expect(paperDateLine({ written: "2025-10-05", updated: "2026-09-20" })).not.toContain("—");
  });
  it("the passed days replace the envelope's date; no days, no line", () => {
    const html = renderPaper({ date_created: "2020-01-01" }, "hi", { dates: { written: "2025-10-05" } });
    expect(html).toContain('<p class="bh-paper__date">written 5 Oct 2025</p>');
    expect(html).not.toContain("2020");
    expect(renderPaper({ date_created: "2020-01-01" }, "hi", { dates: {} })).not.toContain("bh-paper__date");
  });
});

describe("a letter on a haus (index.js)", () => {
  // a note as Leon's vaults write them: page metadata beside the envelope's own keys
  const data = {
    "bloob-shape": "letter", title: "A letter", subtitle: "never-here", tags: ["a"], aliases: ["x"], visibility: "unlisted", layout: "default",
    "bloob-object": "letter", author: "L", description: "d", servings: 4, date_postmarked: "2026-11-16", opened: "yes", mood: "sunny",
    date_created: "2025-10-05", date_updated: [new Date("2026-01-02"), "2026-09-20"],
    to: "Whitney", from: "Leon", timing: "no-rush", intention: "a thank you", need: "a short answer",
    envelope_note: "water the plants\nthe key is under the pot\n",
  };
  const note = { data, body: "Thank you.\n\n<b>raw</b>" };

  it("only the fixed keys are written on the envelope", () => {
    expect(ENVELOPE_KEYS).toEqual(["to", "from", "intention", "need", "timing", "envelope_note"]);
    expect(hausEnvelope(data)).toEqual({ to: "Whitney", from: "Leon", intention: "a thank you", need: "a short answer", timing: "no-rush", envelope_note: "water the plants\nthe key is under the pot" });
    const outside = renderNote(note).split('<article class="bh-paper">')[0];
    for (const never of ["A letter<", "never-here", "unlisted", "default", "sunny", "servings", "mood", "2025", "2026", "bh-postmark", "BLOOB HAUS POST"]) expect(outside).not.toContain(never);
  });

  it("the free note may be a list: each item on its own line", () => {
    expect(hausEnvelope({ envelope_note: ["one", " two ", "", null, { a: 1 }] })).toEqual({ envelope_note: "one\ntwo" });
    expect(hausEnvelope({ to: ["Whitney", "Steph"], timing: 3 })).toEqual({ to: "Whitney, Steph", timing: "3" });
    expect(hausEnvelope({ title: "x" })).toEqual({});
    expect(hausEnvelope()).toEqual({});
  });

  it("draws the envelope above and the open paper below, at once: no office postmark, never torn", () => {
    const html = renderNote(note);
    expect(html).toMatch(/^<div class="bh-letter"><div class="bh-letter__outside"><figure class="bh-env envelope envelope-sealed"/);
    expect(text(html)).toContain("to: Whitney from: Leon");
    expect(html).toContain('aria-label="A stamp: no rush, open whenever"');
    expect(html).not.toContain("bh-env__peek");
    expect(html).not.toContain("envelope-opened");
    expect(html).toContain("&lt;b&gt;raw&lt;/b&gt;");   // the letter's own markdown rules
    expect(html.match(/Thank you\./g)).toHaveLength(1);
    expect(html).not.toMatch(/Dear/);
  });

  it("the dates are on the paper: written, and the latest update, from strings, YAML dates or lists", () => {
    expect(renderNote(note)).toContain('<p class="bh-paper__date">written 5 Oct 2025 · updated 20 Sep 2026</p>');
    expect(dayOf("'2025-10-05'")).toBe("2025-10-05");
    expect(dayOf(new Date("2025-10-05"))).toBe("2025-10-05");
    expect(dayOf(["2026-09-20", "2026-01-02"])).toBe("2026-09-20");
    expect(dayOf(undefined)).toBeUndefined();
    expect(renderNote({ data: { to: "A" }, body: "hi" })).not.toContain("bh-paper__date");
  });

  it("says for the ear what is there: the envelope, and the paper open below it", () => {
    const html = renderNote(note);
    expect(html).toContain('<p class="bh-env__status">A letter. Its envelope, and below it the paper inside.</p>');
    expect(html).not.toContain("not opened yet");
    // if this fails the renderer's wording moved: update SEALED_WORDS in index.js
    expect(renderClosed({ to: "A" })).toContain('<p class="bh-env__status">A letter, sealed, not opened yet.</p>');
  });

  it("the site builder's hook draws the letter from the frontmatter it is handed, with no empty line in it", () => {
    const html = renderFilescope({}, "one\n\n```\na\n\nb\n```\n", { frontmatter: data });
    expect(html).toContain('class="bh-letter"');
    expect(html).not.toMatch(/\n\n/);   // markdown-it would end the HTML block there
    expect(html).toContain("a&#10;\nb");   // the code block keeps its empty line
    expect(renderFilescope({}, "the body")).toBe("the body");   // a caller that hands no frontmatter
  });
});

describe("state: how a letter first shows on a haus (Leon, 2026-11-16)", () => {
  const note = (state) => ({ data: { to: "Whitney", from: "Leon", state }, body: "Thank you." });

  it("sealed, opened or unfolded; missing or unknown is unfolded", () => {
    expect(["sealed", " Opened ", "unfolded", undefined, "arrives", 3, ["sealed"]].map((state) => stateOf({ state }))).toEqual(["sealed", "opened", "unfolded", "unfolded", "unfolded", "unfolded", "unfolded"]);
  });

  it("is never written on the envelope", () => {
    expect(hausEnvelope({ state: "sealed", to: "A" })).toEqual({ to: "A" });
    const typed = [...renderNote(note("sealed")).matchAll(/<text class="words-(?:said|who)"[^>]*>(.*?)<\/text>/g)].map((m) => text(m[1]));
    expect(typed).toEqual(["to: Whitney from: Leon"]);
  });

  it("unfolded is the plain letter: nothing for a script to do", () => {
    const html = renderNote(note("unfolded"));
    expect(html).toBe(renderNote(note(undefined)));
    for (const none of ["data-letter-state", "<script", "<button", "bh-letter__act"]) expect(html).not.toContain(none);
  });

  it("whatever the state, the page's HTML is the whole letter, unfolded: the words are there without script", () => {
    for (const state of ["sealed", "opened"]) {
      const html = renderNote(note(state));
      expect(html).toContain('<article class="bh-paper"><div class="note-body bh-paper__body"><p>Thank you.</p>');
      expect(html).not.toMatch(/<article class="bh-paper"[^>]*hidden/);
      expect(html).toContain('class="bh-env envelope envelope-sealed"');
      expect(html).toContain("A letter. Its envelope, and below it the paper inside.");
      expect(html).toContain(`<div class="bh-letter" data-letter-state="${state}" data-letter-envelope="{&quot;to&quot;:&quot;Whitney&quot;,&quot;from&quot;:&quot;Leon&quot;}">`);
      // the one real button waits hidden until the script has folded the letter
      expect(html).toMatch(/<p class="bh-letter__act" hidden><button type="button" class="bh-letter__open"/);
    }
    expect(renderNote(note("sealed"))).toContain('aria-label="Tear open, 0 of 3">Tear open<span class="bh-letter__pips" aria-hidden="true">○○○</span></button>');
    expect(renderNote(note("opened"))).toContain('class="bh-letter__open">Open</button>');
  });

  it("the envelope rides along escaped, so its words cannot break out of the attribute", () => {
    const html = renderNote({ data: { state: "sealed", to: `"><img src=x onerror=alert(1)>` }, body: "hi" });
    expect(html).not.toContain("<img");
    expect(html).toContain("&quot;&gt;&lt;img");
  });

  it("the letter's script draws its frames with the pure renderer and nothing from this repo", () => {
    const code = readFileSync(path.join(HERE, "browser.js"), "utf-8");
    expect([...code.matchAll(/^\s*import\s[^'"]*["']([^"']+)["']/gm)].map((m) => m[1])).toEqual(["./renderer.js"]);
    expect(code).not.toMatch(/createElement|insertAdjacentHTML/);   // behavior only: the button is in the page's HTML
  });
});

describe("made to be copied into the post office as they are", () => {
  it("renderer.js imports nothing; paper.js imports only markdown-it", () => {
    const imports = (file) => [...readFileSync(path.join(HERE, file), "utf-8").matchAll(/^\s*import\s[^'"]*["']([^"']+)["']/gm)].map((m) => m[1]);
    expect(imports("renderer.js")).toEqual([]);
    expect(imports("paper.js")).toEqual(["markdown-it"]);
  });
  it("neither touches a document, a window or a file", () => {
    for (const file of ["renderer.js", "paper.js"]) {
      const code = readFileSync(path.join(HERE, file), "utf-8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      expect(code).not.toMatch(/\b(document|window|localStorage|require|process)\b/);
    }
  });
  it("the words people read use no em dash", () => {
    for (const file of ["schema.md", "manifest.json"]) expect(readFileSync(path.join(HERE, file), "utf-8")).not.toContain("—");
    expect(renderNote({ data: { to: "A", timing: "no-rush", date_postmarked: "2026-11-16", opened: "x" }, body: "hi" })).not.toContain("—");
  });
});

describe("the dials of a look in plain lines (e-ink, 2027-01-01)", () => {
  const css = readFileSync(path.join(HERE, "styles.css"), "utf-8");
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const top = css.slice(0, css.indexOf("*/"));
  // The fallback is today's look: a host that sets none of these sees no change.
  const DIALS = { "--bh-edge-width": "1px", "--bh-fold-width": "1", "--bh-mark-width": "0.8", "--bh-fibers": "1", "--bh-behind": "transparent" };
  // A transparent stroke still changes how a browser draws the edges of letters (measured); no stroke does not.
  const ALSO = { "--bh-behind": ["none"] };
  for (const [dial, fallback] of Object.entries(DIALS)) {
    it(`${dial} is used with the fallback ${fallback} everywhere, and named at the top`, () => {
      const uses = [...rules.matchAll(new RegExp(`var\\(${dial}(?:, ([^)]*))?\\)`, "g"))].map((m) => m[1]);
      expect(uses.length).toBeGreaterThan(0);
      expect(new Set(uses)).toEqual(new Set([fallback, ...(ALSO[dial] ?? [])]));
      expect(top).toMatch(new RegExp(`${dial}\\b(?!-)`));
    });
  }
  /** The declarations of the first rule whose selector is exactly this. */
  const rule = (selector) => rules.split("}").map((r) => r.split("{")).find(([s]) => s.trim() === selector)?.[1] ?? "";
  it("each dial turns the thing it is named for", () => {
    for (const s of [".bh-env__body", ".bh-env__peek", ".bh-paper"]) expect(rule(s)).toContain("0 0 0 var(--bh-edge-width, 1px)");
    for (const s of [".bh-env__lines .flap, .bh-env__drawing .flap", ".bh-env__rip .tear", ".bh-env__lines--back .seam"]) expect(rule(s)).toContain("stroke-width: var(--bh-fold-width, 1)");
    for (const s of [".bh-stamp .hair, .bh-stamp .pic", ".bh-postmark circle, .bh-postmark .wave"]) expect(rule(s)).toContain("stroke-width: var(--bh-mark-width, 0.8)");
    for (const s of [".bh-env__lines .fiber-soft, .bh-env__drawing .fiber-soft", ".bh-env__rip .fiber"]) expect(rule(s)).toContain("var(--bh-fibers, 1)");
    const words = rule(".bh-env__drawing .words-said, .bh-env__drawing .words-who");
    expect(words).toContain("paint-order: stroke");
    expect(words).toContain("stroke: var(--bh-behind, none)");
    expect(words).toContain("stroke-width: 5px");
  });
});

describe("the pouch: a letter in its other wrapping (2027-01-01)", () => {
  const env = { to: "Maya <3", from: "Sam", wrapping: "pouch" };
  const LAKE = "[The lake at six](https://leons.bloob.haus/the-lake-at-six)\nshape: marble\ncolor: #d9a46c\npicture: media/lake-192x192.jpg";
  const CAKE = "[How to bake a plum cake](https://www.example.org/plum-cake)";
  const held = (many) => Array.from({ length: many }, (_, i) => ({ name: `Thing ${i}`, href: `https://example.org/${i}`, html: "<i></i>", round: true }));
  const random = () => { let a = 7; return () => ((a = (a * 16807) % 2147483647) / 2147483647); };

  it("without the word, or with one nobody knows, it is the envelope it always was; the word is never typed", () => {
    const plain = { to: "Maya", from: "Sam" };
    expect(wrappingOf(plain)).toBe("envelope");
    for (const wrapping of ["envelope", "box", ""]) expect(renderClosed({ ...plain, wrapping })).toBe(renderClosed(plain));
    for (const html of [renderClosed(env), renderClosed(env, { holds: held(1) }), renderBack(env), renderEnvelopeSvg(env)]) expect(text(html)).not.toMatch(/wrapping|pouch:/);
    expect(hausEnvelope({ to: "Maya", wrapping: "box" })).toEqual({ to: "Maya" });
  });
  it("has one state: no tear and no opening changes it", () => {
    const shut = renderClosed(env);
    expect(renderClosed({ ...env, opened: "yes" })).toBe(shut);
    for (let t = 1; t <= TEARS; t++) expect(renderTearing(env, t)).toBe(shut);
    const html = renderNote({ data: { ...env, state: "sealed" }, body: "Hi" });
    expect(html).not.toContain("data-letter-state");
    expect(text(html)).toContain("Hi");
  });
  it("to a host that doesn't know what lies in it, it is closed and says nothing of it", () => {
    const shut = renderClosed(env);
    expect(shut).toContain("cloth--shut");
    expect(shut).not.toContain("bh-pouch__held");
    expect(renderEnvelopeSvg(env)).toContain("cloth--shut");
    // an empty pouch, known to be empty, is not the closed one
    expect(renderClosed(env, { holds: [] })).not.toContain("cloth--shut");
  });
  it("shows to and from and every other line typed on an envelope, escaped, none cut", () => {
    const note = "the key is under the pot, and the pot is behind the door that sticks when it rains";
    const html = renderClosed({ ...env, intention: "a thank you", envelope_note: note });
    expect(html).not.toContain("<3");
    for (const words of ["to: Maya <3", "from: Sam", "a thank you"]) expect(text(html)).toContain(words);
    for (const word of note.split(" ")) expect(text(html)).toContain(word);
  });
  it("a long tag makes the pouch longer, so it never hides what lies in it", () => {
    const tall = (html) => Number(html.match(/viewBox="0 0 320 ([\d.]+)"/)[1]);
    const long = { ...env, envelope_note: "one\ntwo\nthree\nfour\nfive\nsix" }, html = renderClosed(long, { holds: held(1) }), h = tall(html);
    expect(h).toBeGreaterThan(tall(renderClosed(env, { holds: held(1) })) + 50);
    const tag = html.match(/class="tag" x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"/), top = (Number(html.match(/;top:([\d.]+)%/)[1]) / 100) * h;
    expect(top).toBeGreaterThan(Number(tag[1]) + Number(tag[2]) - 8);
    expect(tall(renderClosed(long))).toBe(h); // closed, it is as long: nothing is told by its size
  });
  it("is pure: same letter, same pouch", () => {
    expect(renderClosed(env, { holds: held(3) })).toBe(renderClosed(env, { holds: held(3) }));
  });
  it("what lies in it rests inside the cloth, and not in one another, for one, three and seven", () => {
    for (const many of [1, 3, 7]) {
      const all = heapOf(many, random());
      expect(all).toHaveLength(many);
      for (const a of all) {
        expect(Math.abs(a.x - 160) + a.r).toBeLessThanOrEqual(POUCH.wide + 1);
        expect(a.y + a.r).toBeLessThanOrEqual(24 + POUCH.frill + POUCH.sag + POUCH.deep + 1);
        expect(a.y - a.r).toBeGreaterThan(24 + POUCH.frill);
      }
      for (const a of all) for (const b of all) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.r + b.r) * 0.93);
    }
  });
  it("a link alone on its line is a thing, with the facts under it; one in a sentence stays a link", () => {
    expect(thingsIn(`Look.\n\n${LAKE}\n\n${CAKE}\nhttps://example.net`)).toEqual([
      { name: "The lake at six", href: "https://leons.bloob.haus/the-lake-at-six", shape: "marble", color: "#d9a46c", picture: "media/lake-192x192.jpg" },
      { name: "How to bake a plum cake", href: "https://www.example.org/plum-cake" },
      { name: "example.net", href: "https://example.net" },
    ]);
    expect(thingsIn(`Read ${CAKE} soon.`)).toEqual([]);
    expect(thingsIn("```\nhttps://example.net\n```")).toEqual([]);
    expect(thingsIn("[x](javascript:alert(1))")).toEqual([]);
  });
  it("a host that never heard of things gets the words it always got", () => {
    const html = renderPaperBody(`Look.\n\n${CAKE}`);
    expect(html).toContain('href="https://www.example.org/plum-cake"');
    expect(html).not.toContain("bh-thing");
  });
  it("draws the whole letter at once: the things, their names as links, the words without them", () => {
    const html = renderNote({ data: env, body: `For Saturday.\n\n${LAKE}\n\n${CAKE}` });
    const paper = html.slice(html.indexOf('<article class="bh-paper"'));
    expect(html.match(/class="bh-pouch__held/g)).toHaveLength(2);
    expect(html).toContain("marble-ball--kept");
    expect(html).toContain("bh-site--tag");
    expect(text(paper)).toBe("For Saturday.");
    // a keyboard and a screen reader meet each thing once, by its name
    expect(html.match(/<li><a data-held=/g)).toHaveLength(2);
    expect(html).toMatch(/class="bh-pouch__in" aria-hidden="true"/);
    for (const a of html.match(/<a [^>]*data-held[^>]*>/g)) expect(a).toContain('target="_blank" rel="noopener noreferrer"');
  });
  it("without words there is no paper", () => {
    const html = renderNote({ data: env, body: LAKE });
    expect(html).toContain("bh-letter--wordless");
    expect(html).not.toContain("<article");
  });
  it("what is in a pouch is a list of its own; only a web address is a way out of it", () => {
    const [one] = holdsOf([{ name: "<b>", href: "javascript:alert(1)" }], () => "");
    expect(one).toMatchObject({ name: "<b>", html: "", round: false });
    for (const html of [renderHeld([one]), renderClosed(env, { holds: [one] })]) { expect(html).not.toContain("javascript:"); expect(html).not.toContain("<b>"); }
  });
  it("the same things lie on the paper of a letter in an envelope, when they say their shape", () => {
    const html = renderNote({ data: { to: "Maya" }, body: `Look.\n\n${LAKE}\n\n${CAKE}` });
    expect(html.match(/class="bh-thing"/g)).toHaveLength(1);
    expect(html).toContain('<a href="https://www.example.org/plum-cake"');
  });
});

describe("drawn without asking anybody (ui-principles #12)", () => {
  it("a marble somebody kept takes only a picture the host already holds", () => {
    expect(renderOutside({ title: "The lake", color: "#d9a46c", image: "https://leons.bloob.haus/lake.png" })).not.toContain("https:");
    expect(renderOutside({ title: "The lake", image: "data:image/jpeg;base64,AAAA" })).toContain("data:image/jpeg;base64,AAAA");
    expect(renderOutside({ title: "The lake", color: '"><script>' })).not.toContain("<script");
  });
  it("a website is drawn from its address and the link's words, in each of the three looks", () => {
    expect(siteName("https://www.example.org/plum-cake?x=1")).toBe("example.org");
    for (const look of SITE_LOOKS) {
      const html = renderSite({ name: "Plum <cake>", href: "https://www.example.org/plum-cake" }, look);
      expect(html).toContain(`bh-site--${look}`);
      expect(text(html)).toContain(look === "stamp" ? "E example.org" : "example.org");
      expect(html).not.toMatch(/<(image|img|use)|href=|url\(|<cake>/);
      expect(renderSite({ name: "Plum <cake>", href: "https://www.example.org/plum-cake" }, look)).toBe(html);
    }
    expect(drawThing({ name: "A walk", href: "https://example.org", shape: "compass" })).toContain("bh-site");
  });
});
