import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "fs";
import { initialsOf, skyChoice, shownSky, sidesOf, describeSpot, noteBody, sendNote, TOOLS, SKIES } from "../../lib/visualizers/_engine/belt.js";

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
    expect(uses).toEqual(["ICON[name]"]);
    expect(src).not.toMatch(/insertAdjacentHTML|outerHTML\s*=|document\.write/);
  });
  it("never sets a style attribute (sealed pages forbid inline styles); only CSS variables by script", () => {
    expect(src).not.toMatch(/setAttribute\(\s*["']style/);
    expect([...src.matchAll(/\.style\.(\w+)/g)].map((m) => m[1])).toEqual(["setProperty"]);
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
