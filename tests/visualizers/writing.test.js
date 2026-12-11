import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { mark, link, lines, enter, keyFor, formatted, placeOf, isAddress } from "../../lib/visualizers/_engine/writing.js";
import { renderPaperBody } from "../../lib/visualizers/letter/paper.js";

// The one way to write markdown (Leon, 588bed06, 2026-12-10). Pure parts here; the browser part is
// measured in the post office's local e2e, where the letter's paper uses it.
/** "the [[chosen]] words": what is chosen stands between the brackets; a lone | is the cursor. */
const at = (s) => { const a = s.indexOf("⟦"), b = s.indexOf("⟧"); if (a < 0) { const c = s.indexOf("|"); return [s.replace("|", ""), c, c]; } return [s.replace(/[⟦⟧]/g, ""), a, b - 1]; };
const show = (e) => (e.start === e.end ? `${e.text.slice(0, e.start)}|${e.text.slice(e.start)}` : `${e.text.slice(0, e.start)}⟦${e.text.slice(e.start, e.end)}⟧${e.text.slice(e.end)}`);

describe("bold, italic, underlined", () => {
  it("puts the marks around what is chosen, touching the words", () => {
    expect(show(mark(...at("a ⟦word⟧ here"), "bold"))).toBe("a **⟦word⟧** here");
    expect(show(mark(...at("a⟦ word ⟧here"), "italic"))).toBe("a *⟦word⟧* here");
    expect(show(mark(...at("⟦word⟧"), "under"))).toBe("<u>⟦word⟧</u>");
  });
  it("the same key takes them away, chosen with or without the marks", () => {
    expect(show(mark(...at("a **⟦word⟧** here"), "bold"))).toBe("a ⟦word⟧ here");
    expect(show(mark(...at("a ⟦**word**⟧ here"), "bold"))).toBe("a ⟦word⟧ here");
    expect(show(mark(...at("<u>⟦word⟧</u>"), "under"))).toBe("⟦word⟧");
  });
  it("italic inside bold is both; taking one away leaves the other", () => {
    expect(show(mark(...at("**⟦word⟧**"), "italic"))).toBe("***⟦word⟧***");
    expect(show(mark(...at("***⟦word⟧***"), "italic"))).toBe("**⟦word⟧**");
  });
  it("nothing chosen: the cursor stands between the marks", () => {
    expect(show(mark(...at("hi |"), "bold"))).toBe("hi **|**");
  });
});

describe("links", () => {
  it("words chosen: the cursor goes where the address belongs; an address chosen: where the words belong", () => {
    expect(show(link(...at("see ⟦this song⟧ now")))).toBe("see [this song](|) now");
    expect(show(link(...at("⟦https://a.org/x⟧")))).toBe("[|](https://a.org/x)");
  });
  it("an address pasted over words links them", () => {
    const [t, a, b] = at("see ⟦this song⟧ now");
    expect(show(link(t, a, b, "https://a.org/x_(y)"))).toBe("see [this song](https://a.org/x_%28y%29)| now");
    expect(isAddress(" https://a.org/x ")).toBe(true);
    expect(isAddress("see https://a.org")).toBe(false);
    expect(isAddress("javascript:alert(1)")).toBe(false);
  });
});

describe("lines", () => {
  it("a list on and off, over several lines", () => {
    expect(show(lines(...at("⟦one\ntwo⟧\nthree"), "list"))).toBe("⟦- one\n- two⟧\nthree");
    expect(lines(...at("⟦- one\n- two⟧"), "list").text).toBe("one\ntwo");
    expect(show(lines(...at("on|e"), "list"))).toBe("- on|e");
  });
  it("a heading or a quote for the line the cursor is on", () => {
    expect(lines(...at("hey\nyo|u"), "heading").text).toBe("hey\n## you");
    expect(lines(...at("> yo|u"), "quote").text).toBe("you");
  });
  it("Enter carries a list on, numbers count up, and an empty item ends it; elsewhere it is the browser's", () => {
    expect(show(enter("- milk", 6))).toBe("- milk\n- |");
    expect(show(enter("2. milk", 7))).toBe("2. milk\n3. |");
    expect(show(enter("- milk\n- ", 9))).toBe("- milk\n|");
    expect(enter("milk", 4)).toBeNull();
  });
});

describe("what opens the bar, and which key is which", () => {
  it("only these keys, with Cmd or Ctrl alone", () => {
    expect(keyFor({ key: "b", metaKey: true })).toBe("bold");
    expect(keyFor({ key: "K", ctrlKey: true })).toBe("link");
    expect(keyFor({ key: "b" })).toBeNull();
    expect(keyFor({ key: "i", metaKey: true, altKey: true })).toBeNull();
    expect(keyFor({ key: "s", metaKey: true })).toBeNull();
  });
  it("text that uses any of it; plain sentences never do", () => {
    for (const t of ["**bold**", "an *italic* word", "<u>under</u>", "[a](https://b.org)", "- one", "1. one", "## hey", "> so", "look https://a.org"]) expect(formatted(t), t).toBe(true);
    for (const t of ["", "Dear you,\n\nthe lamp is on.", "2 * 3 * 4", "a - b", "snake_case_name", "5 > 3", "1.5 litres", "**"]) expect(formatted(t), t).toBe(false);
  });
});

describe("a click on the shown words finds its place in the text", () => {
  // what is shown, counted in letters and digits, as the browser part counts it
  const letters = (html) => (html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").match(/[\p{L}\p{N}]/gu) ?? []).length;
  it("marks, addresses and list numbers are not counted", () => {
    const t = "Dear **you**, see [this song](https://a.org/b1) and\n\n1. <u>one</u>\n2. two";
    const upTo = (w) => placeOf(t, (t.slice(0, t.indexOf(w)).replace(/\]\([^)]*\)/g, "").replace(/<\/?u>/g, "").replace(/(^|\n)\d\. /g, "").match(/[\p{L}\p{N}]/gu) ?? []).length + w.length);
    for (const w of ["you", "song", "and", "one", "two"]) expect(t.slice(0, upTo(w)).endsWith(w), w).toBe(true);
    expect(letters(renderPaperBody(t))).toBe((t.replace(/\]\([^)]*\)/g, "").replace(/<\/?u>/g, "").replace(/(^|\n)\d\. /g, "").match(/[\p{L}\p{N}]/gu) ?? []).length);
  });
  it("the very start stands after a mark, and past the end is the end", () => {
    expect(placeOf("**you**", 0)).toBe(2);
    expect(placeOf("- one", 0)).toBe(2);
    expect(placeOf("abc", 99)).toBe(3);
  });
});

describe("the paper draws an underline, and nothing else of HTML", () => {
  it("a whole pair underlines, markdown works inside it", () => {
    expect(renderPaperBody("an <u>under **bold**</u> word")).toBe("<p>an <u>under <strong>bold</strong></u> word</p>\n");
  });
  it("a tag with anything in it, half a pair, or any other tag stays text", () => {
    expect(renderPaperBody('<u onclick="x">a</u>')).not.toContain("<u");
    expect(renderPaperBody("<u>a")).not.toContain("<u>");
    expect(renderPaperBody("<u></u><b>a</b>")).not.toMatch(/<[ub]>/);
    expect(renderPaperBody("<u><img src=x onerror=alert(1)></u>")).toBe("<p><u>&lt;img src=x onerror=alert(1)&gt;</u></p>\n");
  });
});

describe("the writing helper's own rules", () => {
  const src = readFileSync(new URL("../../lib/visualizers/_engine/writing.js", import.meta.url), "utf-8");
  it("stands alone, and puts in as HTML only its own signs and what the host's renderer made", () => {
    expect(src).not.toMatch(/^\s*import\s/m);
    expect([...src.matchAll(/\.innerHTML\s*=\s*([^;]+);/g)].map((m) => m[1].trim())).toEqual(["inside", "opts.render(box.value)"]);
  });
});
