import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "fs";
import { initialsOf, skyChoice, shownSky, sidesOf, describeSpot, noteBody, sendNote, TOOLS, SKIES, placeFor, layoutOf, toolsFor, CORNER_WIDTH, dotted, xmlSafe, PICTURES_MAX } from "../../lib/visualizers/_engine/belt.js";

// The one tool belt (D5; Leon's 9b3b9224, 2026-12-02 evening). Pure parts here; the browser part is
// measured in the post office's local e2e, which mounts this same file.
const src = readFileSync(new URL("../../lib/visualizers/_engine/belt.js", import.meta.url), "utf-8");
const css = readFileSync(new URL("../../lib/visualizers/_engine/belt.css", import.meta.url), "utf-8");

describe("the belt's button shows who you are", () => {
  it("two letters from a name: first and last word", () => {
    expect(initialsOf("Leon Santen")).toBe("LS");
    expect(initialsOf("ada lovelace byron")).toBe("AB");
    expect(initialsOf("  Leon  ")).toBe("L");
    expect(initialsOf("Émile Zola")).toBe("ÉZ");
  });
  it("without a name, from the email's own name", () => {
    expect(initialsOf("", "leon.santen@googlemail.com")).toBe("LS");
    expect(initialsOf(null, "align-user@dev.local")).toBe("AU");
    expect(initialsOf(undefined, "ada@x.org")).toBe("A");
    expect(initialsOf("", "")).toBe("");
  });
});

describe("the sky", () => {
  it("a stored choice counts only if the page offers it", () => {
    expect(skyChoice("dawn", ["day", "night", "auto"], "day")).toBe("day");
    expect(skyChoice("dawn", SKIES, "auto")).toBe("dawn");
    expect(skyChoice(null, SKIES, "auto")).toBe("auto");
    expect(skyChoice("purple", ["day", "night", "auto"], "day")).toBe("day");
  });
  it("auto follows the system", () => {
    expect(shownSky("auto", true)).toBe("night");
    expect(shownSky("auto", false)).toBe("day");
    expect(shownSky("dawn", true)).toBe("dawn");
  });
});

describe("the tools take turns left and right", () => {
  it("first left, next right, then outward", () => {
    expect(sidesOf(3)).toEqual({ left: [0, 2], right: [1] });
    expect(sidesOf(4)).toEqual({ left: [0, 2], right: [1, 3] });
  });
  it("note, sky and account, in that order", () => {
    expect(TOOLS.map((t) => t.id)).toEqual(["note", "sky", "you"]);
  });
});

describe("a note", () => {
  it("says what kind, where it points, and from which page", () => {
    expect(noteBody({ kind: "other", kindLabel: "  a question ", text: " hi ", picked: "main > button “Send”", email: " a@b.c ", route: "/counter", log: [] }))
      .toEqual({ kind: "other", kind_label: "a question", text: "hi\n\nPointing at: main > button “Send”", email: "a@b.c", route: "/counter" });
  });
  it("an unknown kind is 'other'; a kind label only goes with 'other'; a log only when there is one", () => {
    expect(noteBody({ kind: "rant", text: "x" }).kind).toBe("other");
    expect(noteBody({ kind: "bug", kindLabel: "q", text: "x" }).kind_label).toBeUndefined();
    expect(noteBody({ kind: "idea", text: "x", log: [{ kind: "click", label: "Send" }] }).log).toHaveLength(1);
  });
  it("a picked spot is short: its place and a bit of its words", () => {
    expect(describeSpot("main > button", "Fold   and send")).toBe("main > button “Fold and send”");
    expect(describeSpot("main", "")).toBe("main");
    expect(describeSpot("a".repeat(130), "words").length).toBeLessThanOrEqual(120);
  });
});

describe("sending a note", () => {
  const answer = (status, body) => ({ ok: status < 300, status, json: async () => body });
  it("goes with the visitor's cookie and says whether it went with an account", async () => {
    const f = vi.fn(async () => answer(200, { ok: true, signed: true }));
    expect(await sendNote("/api/feedback", { kind: "bug", text: "x" }, f)).toEqual({ signed: true });
    expect(f.mock.calls[0][1]).toMatchObject({ method: "POST", credentials: "include" });
  });
  it("says how many pictures were kept, so a lost one is never called sent", async () => {
    expect(await sendNote("/u", {}, async () => answer(201, { ok: true, signed: false, pictures: 1 }))).toEqual({ signed: false, pictures: 1 });
    expect(src).toContain("A picture didn't make it, the words did.");
  });
  it("shows the server's own words, or a plain line", async () => {
    await expect(sendNote("/u", {}, async () => answer(400, { error: "Too long." }))).rejects.toThrow("Too long.");
    await expect(sendNote("/u", {}, async () => answer(429, {}))).rejects.toThrow("Too many notes for now");
    await expect(sendNote("/u", {}, async () => { throw new TypeError("offline"); })).rejects.toThrow("Couldn't reach the server");
  });
});

describe("the belt's own rules", () => {
  it("stands alone: no imports, so the post office can inline it", () => {
    expect(src).not.toMatch(/^\s*import\s/m);
  });
  it("puts only its own icons in as HTML; everything else is text", () => {
    const uses = [...src.matchAll(/\.innerHTML\s*=\s*([^;]+);/g)].map((m) => m[1].trim());
    // Its own icons, or a page's own tool's icon: an SVG string from that page's own code.
    expect(uses).toEqual(['own && typeof own.icon === "string" ? own.icon : ICON[name] || ICON.dials']);
    expect(src).not.toMatch(/insertAdjacentHTML|outerHTML\s*=|document\.write/);
  });
  it("never sets a style attribute (sealed pages forbid inline styles); only CSS variables by script", () => {
    expect(src).not.toMatch(/setAttribute\(\s*["']style/);
    expect(new Set([...src.matchAll(/\.style\.(\w+)/g)].map((m) => m[1]))).toEqual(new Set(["setProperty"]));
  });
  it("keeps the names the post office's tests and doors use", () => {
    for (const s of ['"Settings and feedback"', '"Day or night"', '"Feedback or a wish?"', '"Point at something on the page"', '"Thanks, it\'s in the post."', '"Send another"'])
      expect(src).toContain(s);
  });
  it("sits above a page's bottom bar, and can be told to keep still", () => {
    expect(css).toContain("var(--bottom-bar, 0px)");
    expect(css).toContain("prefers-reduced-motion");
  });
  it("uses no em dashes in what it says", () => {
    const strings = [...src.matchAll(/"([^"\n]*)"|`([^`\n]*)`/g)].map((m) => m[1] ?? m[2]).join("\n");
    expect(strings).not.toContain("—");
  });
});

// Leon, 2026-12-03: one look everywhere through the shared tokens; on a phone, out of the way in the
// bottom-left corner; a mouse opens it by hovering; a page can add its own tools.
describe("one belt, every page", () => {
  it("wears the page's shared tokens, with its own colours only where a page has none", () => {
    for (const [ours, token] of [["paper", "--card-bg"], ["ink", "--surface-text-color"], ["line", "--border-color"], ["accent", "--accent-color"]])
      expect(css).toContain(`--belt-${ours}: var(${token}, var(--belt-${ours}-own));`);
  });
  it("is glass: the page's paper a little see-through, with a blur behind, and plain paper where mixing is missing", () => {
    expect(css).toMatch(/--belt-glass: color-mix\(in srgb, var\(--belt-paper\) \d+%, transparent\)/);
    expect(css).toContain("backdrop-filter: blur(");
    expect(css).toContain("@supports not (color: color-mix(");
  });
  it("the send button's colours beat the frame's 'buttons take the text colour' rule (38da0c06: black on black)", () => {
    expect(css).toContain(".bh-belt button, .bh-belt input, .bh-belt textarea { font: inherit; color: inherit;");
    expect(css).toContain(".bh-belt .bh-belt__btn--primary { background: var(--belt-ink); color: var(--belt-paper);");
    expect(css).toContain(".bh-belt .bh-belt__btn--primary:disabled {");
  });
  it("sits in the corner on a phone, centred elsewhere, and opens to the right there", () => {
    expect(placeFor(390)).toBe("corner");
    expect(placeFor(CORNER_WIDTH)).toBe("corner");
    expect(placeFor(CORNER_WIDTH + 1)).toBe("centre");
    expect(placeFor(1280)).toBe("centre");
    expect(layoutOf(4, "corner")).toEqual({ left: [], right: [0, 1, 2, 3] });
    expect(layoutOf(3, "centre")).toEqual(sidesOf(3));
    expect(src).toContain("matchMedia(`(max-width: ${CORNER_WIDTH}px)`)");
    expect(css).toContain('.bh-belt[data-place="corner"] { left: calc(14px');
  });
  it("a page's own tools come after ours, each id once, and never replace ours", () => {
    const list = toolsFor([{ id: "reading", label: "Reading" }, { id: "note", label: "Mine" }, { id: "reading" }, null, { label: "no id" }]);
    expect(list.map((t) => t.id)).toEqual([...TOOLS.map((t) => t.id), "reading"]);
    expect(list.find((t) => t.id === "note").label).toBe("Feedback or a wish");
    expect(toolsFor(undefined).map((t) => t.id)).toEqual(TOOLS.map((t) => t.id));
  });
  it("a mouse opens it by hovering; it lingers, and a tap or a chosen tool keeps it open", () => {
    expect(src).toContain('matchMedia("(hover: hover) and (pointer: fine)")');
    expect(src).toMatch(/LINGER_MS = \d{4}/);
    expect(src).toContain("if (e.pointerType !== \"mouse\" || pinned || openTool || pointing) return;");
  });
});

describe("a note says how the page is set up (2026-12-03, compass and cells on the one belt)", () => {
  it("context lines go first in the log, as context entries", () => {
    const b = noteBody({ kind: "idea", text: "hi", context: ["screen: 10x10", "  ", "theme: day"], log: [{ t: "x", kind: "click", label: "a" }], now: "T" });
    expect(b.log).toEqual([{ t: "T", kind: "context", label: "screen: 10x10" }, { t: "T", kind: "context", label: "theme: day" }, { t: "x", kind: "click", label: "a" }]);
  });
  it("no context and no log: no log at all", () => {
    expect(noteBody({ kind: "idea", text: "hi", context: [] }).log).toBeUndefined();
  });
  it("a page without day and night can leave the sky tool out", () => {
    expect(src).toContain('!(t.id === "sky" && opts.sky === false)');
  });
});

// Leon, 6216fcde and 77f1d27a (2026-12-10): pictures with a note, an answer when it is done, and a form
// that behaves on a phone.
describe("a note can carry pictures and ask for an answer", () => {
  const png = "data:image/png;base64,AAAA";
  it("takes drawn pictures only, at most four; an answer is asked for only when ticked", () => {
    const b = noteBody({ kind: "bug", text: "x", pictures: [png, "https://example.org/a.png", "data:image/svg+xml,<svg/>", png, png, png, png], reply: true });
    expect(b.pictures).toEqual([png, png, png, png]);
    expect(PICTURES_MAX).toBe(4);
    expect(b.reply).toBe(true);
    const plain = noteBody({ kind: "bug", text: "x", pictures: [] });
    expect(plain).not.toHaveProperty("pictures");
    expect(plain).not.toHaveProperty("reply");
  });
  it("what someone wrote is dots in the picture: the length stays, the words don't", () => {
    expect(dotted("Dear Ada,\nI miss you")).toBe("\u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022\n\u2022 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022");
  });
  it("words can't end the picture's own markup, and letters XML refuses are left out", () => {
    expect(xmlSafe('</foreignObject><script>"&')).toBe("&lt;/foreignObject&gt;&lt;script&gt;&quot;&amp;");
    expect(xmlSafe("a\u0000b\u0008c\ud83c\udf19")).toBe("abc\ud83c\udf19");
  });
  it("fields are always dotted, and a page can name more", () => {
    expect(src).toContain("opts.hide ? `${PRIVATE}, ${opts.hide}` : PRIVATE");
  });
  it("on a touch screen the fields are 16px, so the phone doesn't zoom in; Send stays in sight", () => {
    expect(css).toMatch(/@media \(pointer: coarse\), \(max-width: 640px\) \{[^}]*font-size: 16px/);
    expect(css).toMatch(/\.bh-belt__foot \{ position: sticky;/);
    expect(css).toContain("var(--belt-lift, 0px)");
  });
  it("signing out is offered only by a page that can do it, and never goes past what a page asks first", () => {
    expect(src).toContain("opts.signOut ? signOutRow() : null");
    expect(src).toContain('"Sign out anyway"');
    expect(src).toContain('"Stay signed in"');
  });
  it("signed out, the account card says what is kept where", () => {
    expect(src).toContain("remembered by this browser only. If its data is cleared, they are lost.");
  });
});
