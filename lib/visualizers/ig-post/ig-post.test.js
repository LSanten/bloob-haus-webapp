import { describe, it, expect } from "vitest";
import { parsePostBlocks, matchKind } from "./parser.js";
import { editBlock, addPage, removePage, notePage, photosPage, placeFiles, starter } from "./writer.js";
import { awayAt, drawPage, zoomAt, fadeLength, layRows, linesOf, roundPath } from "./renderer.js";
import { filmLength } from "./film.js";
import { withWritten } from "../_panel/panel.js";
import { PRESETS, CATS0, TYPES, clone, dialPath, getP, lookForPost, lookLines, applyLookText } from "./looks.js";

const NOTE = `---
bloob-shape: note
---
Journal before. %% a note
over two lines %%

::: ig-post
## Art from my friends
[[7FD2.png]]
credit: @made_up_name
caption: a project we worked on

---

## A page
Hello **there**
:::

More writing: not a fact.

::: ig-post
## my photography
![](dolores%20at%20dusk.jpg)
background: sky
type: side
`;

describe("ig-post parser", () => {
  const posts = parsePostBlocks(NOTE);
  it("finds every block, with line numbers that match the note", () => {
    expect(posts.length).toBe(2);
    const lines = NOTE.split("\n");
    expect(lines[posts[0].start]).toBe("::: ig-post");
    expect(lines[posts[0].end]).toBe(":::");
    expect(posts[0].closed).toBe(true);
    expect(posts[1].closed).toBe(false);
  });
  it("reads facts, pages and both kinds of image link", () => {
    expect(posts[0].pages.length).toBe(2);
    expect(posts[0].pages[0]).toMatchObject({ type: "below", images: ["7FD2.png"], credit: "@made_up_name" });
    expect(posts[0].pages[1]).toMatchObject({ type: "note", text: "## A page\nHello **there**" });
    expect(posts[1]).toMatchObject({ kind: "my photography", background: "sky" });
    expect(posts[1].pages[0]).toMatchObject({ type: "side", images: ["dolores at dusk.jpg"] });
    expect(matchKind(posts[1].kind, CATS0)).toBe("photo");
  });
});

describe("ig-post page types", () => {
  const read = (md) => parsePostBlocks(`::: ig-post\n${md}\n:::`)[0];
  it("reads the type line Leon sketched, and guesses when it is missing", () => {
    expect(read("type: main\n## X\n[[a.png]]\n\n---\ntype: note\n\nhi\n\n---\ntype: photos\n[[b.png]]\n[[c.png]]").pages.map((p) => p.type)).toEqual(["main", "note", "photos"]);
    expect(read("## X\n[[a.png]]\n---\nwords\n---\n[[b.png]]\n[[c.png]]\n---\nwords\n\n[[d.png]]").pages.map((p) => p.type)).toEqual(["below", "note", "photos", "note"]);
    expect(read("## My thoughts\nSome words.").pages[0]).toMatchObject({ type: "note", kind: "My thoughts", text: "Some words." });
    expect(read("## My thoughts\n\ncredit: \ncaption: ").pages[0].type).toBe("below");
  });
  it("an unknown type falls back to the guess and keeps what was typed", () => {
    expect(read("## X\n[[a.png]]\n---\ntype: video\nwords").pages[1]).toMatchObject({ type: "note", typed: "video", text: "words" });
  });
  it("a sentence that looks like a fact stays a sentence", () => {
    expect(read("## X\n[[a.png]]\n---\nFirst line\ncaption: this is prose").pages[1]).toMatchObject({ caption: "", text: "First line\ncaption: this is prose" });
  });
  it("type and background count anywhere on a page, credit and caption only above the words", () => {
    const post = read("## My thoughts\nSome words.\n\n> a quote\nbackground: plum\n---\n[[a.png]]\nbackground: sky\ntype: side\n---\nmore\nbackground: is a word I like");
    expect(post).toMatchObject({ background: "plum" }); expect(post.pages[0].text).toBe("Some words.\n\n> a quote");
    expect(post.pages[1]).toMatchObject({ type: "side", background: "sky" }); expect(post.pages[2]).toMatchObject({ background: "", text: "more\nbackground: is a word I like" });
  });
  it("draws every type, without ghosts, and never leaks typed HTML", () => {
    const photo = { img: "x.png", w: 3, h: 4 }, photos = { "a.png": photo, "b.png": photo };
    for (const type of Object.keys(TYPES)) {
      const post = read(`type: ${type}\n## <i>odd</i>\n[[a.png]]\n[[b.png]]\ncaption: <b>hi</b>`), r = drawPage(post, 0, PRESETS.h.s, CATS0, photos);
      expect(r.html).not.toMatch(/<b>hi|<i>odd|@credit|undefined|NaN/); expect(r.missing).toEqual([]);
      expect(drawPage(post, 0, PRESETS.h.s, CATS0, photos).html).toBe(r.html);
    }
    expect(drawPage(read("[[a.png]]"), 0, PRESETS.h.s, CATS0, {}).missing).toEqual(["a.png"]);
  });
  it("a look file only lets colors and plain words into the page's styles", () => {
    const S = clone(PRESETS.h.s); applyLookText('mat.custom: "#a9c6de"\ncard.borderColor: "red;}</style><img src=x onerror=alert(1)>"\nhandle.style: pill', S, clone(CATS0));
    expect(S.mat.custom).toBe("#a9c6de"); expect(S.card.borderColor).toBe(PRESETS.h.s.card.borderColor); expect(S.handle.style).toBe("pill");
  });
  it("a later page never repeats the first page's title large (Leon 2026-12-12)", () => {
    const post = read("type: below\n## First title\n[[a.png]]\n\n---\ntype: below\n[[a.png]]\nWords of my own.\n\n---\ntype: below\n## Own title\n[[a.png]]"), ph = { "a.png": { img: "x.png", w: 4, h: 3 } };
    expect(drawPage(post, 0, PRESETS.h.s, CATS0, ph).html).toContain("First title");
    expect(drawPage(post, 1, PRESETS.h.s, CATS0, ph).html).not.toContain("First title");
    expect(drawPage(post, 2, PRESETS.h.s, CATS0, ph).html).toContain("Own title");
  });
  it("under the photo the words stay big and the card grows: at most one size smaller (Leon 2026-12-12)", () => {
    const size = (md) => Number(drawPage(read(md), 0, PRESETS.h.s, CATS0, { "a.png": { img: "x.png", w: 3, h: 4 } }).html.match(/class="md" style="font:400 (\d+)px/)[1]);
    const story = "I went to the market this morning and found a little clay lamp. ".repeat(5);
    expect(size(`type: below\n## X\n[[a.png]]\nA calm environment.`)).toBe(PRESETS.h.s.caption.size);
    expect(size(`type: below\n## X\n[[a.png]]\n${story}`)).toBeGreaterThanOrEqual(PRESETS.h.s.caption.size - 2);
  });
  it("the front page says everything: long captions and the words below the facts", () => {
    const long = "word ".repeat(90).trim(), at = (md) => drawPage(read(md), 0, PRESETS.h.s, CATS0, { "a.png": { img: "x.png", w: 3, h: 4 } });
    const r = at(`## X\n[[a.png]]\ncaption: ${long}\n\nAnd **more** below.\n\n- one`);
    expect(r.cut).toBe(false); expect(r.html).toContain(long); expect(r.html).toContain("<strong>more</strong>"); expect(r.html).toContain("<li>one</li>");
    expect(at(`## X\n[[a.png]]\ncaption: ${"word ".repeat(900)}`).cut).toBe(true);
    expect(linesOf("one two three", 1000, 28, "sans")).toBe(1); expect(linesOf(long, 500, 28, "sans")).toBeGreaterThan(6);
  });
  it("the label fades only when asked, and the film ends where it starts", () => {
    const at = (md) => drawPage(read(md), 0, PRESETS.h.s, CATS0, { "a.png": { img: "x.png", w: 3, h: 4 } }), f = PRESETS.h.s.fade, total = fadeLength(f);
    expect(at("## X\n[[a.png]]").moves).toBe(false); expect(at("## X\n[[a.png]]").html).not.toContain("fades"); expect(at("## X\n[[a.png]]\nfade: label").moves).toBe(true);
    expect([0, f.show, total].map((t) => awayAt(t, f))).toEqual([0, 0, 0]); expect(awayAt(f.show + f.take + 1, f)).toBe(1);
    expect(awayAt(20, f, 30)).toBe(1); expect(awayAt(30, f, 30)).toBe(0); expect(awayAt(1.2, f, 2)).toBeGreaterThan(0);
  });
  it("a page knows whether it moves, and where its photos sit", () => {
    const P = { "a.png": { img: "x.png", w: 3, h: 4 }, "c.mp4": { img: "p.jpg", w: 4, h: 3, video: "c.mp4" } }, at = (md) => drawPage(read(md), 0, PRESETS.h.s, CATS0, P);
    expect(at("## X\n[[a.png]]").moves).toBe(false); expect(at("## X\n[[c.mp4]]").moves).toBe(true); expect(at("## X\n[[a.png]]\nsound: s.mp3").moves).toBe(true); expect(at("type: photos\n[[a.png]]\n[[c.mp4]]")).toMatchObject({ moves: true });
    for (const t of ["main", "side", "below", "full"]) { const [s] = at(`type: ${t}\n## X\n[[c.mp4]]`).slots; expect(s.at.x).toBeGreaterThan(0); expect(s.clip).toMatch(/^M.*Z$/); }
    expect(at("## X\n[[c.mp4]]").html).toContain("<video");
  });
  it("a photo can zoom slowly, a film can't, and in and out ends where it starts", () => {
    const P = { "a.png": { img: "x.png", w: 3, h: 4 }, "c.mp4": { img: "p.jpg", w: 4, h: 3, video: "c.mp4" } }, at = (md) => drawPage(read(md), 0, PRESETS.h.s, CATS0, P);
    const z = at("## X\n[[a.png]]\nzoom: in"); expect(z).toMatchObject({ moves: true }); expect(z.html).toContain('class="zoom"'); expect(at("## X\n[[c.mp4]]\nzoom: in").html).not.toContain('class="zoom"'); expect(at("## X\n[[a.png]]\nzoom: sideways").moves).toBe(false);
    expect(at("type: photos\n[[a.png]]\n[[c.mp4]]\nzoom: out").slots.map((s) => s.zoom)).toEqual(["out", ""]);
    expect([0, 3, 6].map((t) => +zoomAt(t, "in", 20, 6).toFixed(2))).toEqual([1, 1.1, 1.2]); expect([0, 3, 6].map((t) => +zoomAt(t, "in and out", 20, 6).toFixed(2))).toEqual([1, 1.2, 1]);
  });
  it("keeps the ! when a photo is swapped or more are added", () => {
    const md = "::: ig-post\n## X\n![[a.png]]\n:::", l = md.split("\n"), p = parsePostBlocks(md)[0]; expect(p.pages[0].images).toEqual(["a.png"]);
    expect(editBlock(l, p, { image: "b.png" })[2]).toBe("![[b.png]]"); expect(placeFiles(l, p, 0, ["b.png", "c.png"]).join("\n")).toContain("type: photos\n![[c.png]]");
    const q = "::: ig-post\n## X\n[[a.png]]\n:::"; expect(editBlock(q.split("\n"), parsePostBlocks(q)[0], { image: "b.png" })[2]).toBe("[[b.png]]");
  });
  it("a fade fits a short clip: there at both ends, away in the middle", () => {
    const f = { show: 2, take: .8, away: 3 }; for (const total of [2, 3, 6.6, 20]) { expect(awayAt(0, f, total)).toBe(0); expect(awayAt(total, f, total)).toBe(0); expect(awayAt(total * .6, f, total)).toBe(1); }
  });
  it("feedback adds what you wrote only when asked, and fits the inbox", () => {
    expect(withWritten(" slow ", "")).toBe("slow"); expect(withWritten("slow", "::: ig-post\n:::")).toBe("slow\n\nWhat I wrote:\n::: ig-post\n:::");
    const long = withWritten("slow", "x".repeat(9000)); expect(long.length).toBe(4000); expect(long).toMatch(/\(shortened\)$/);
  });
  it("a film is as long as what plays in it, at most a minute", () => {
    expect(filmLength({ reels: [{ seconds: 12 }], sound: 90, fade: 6 }).seconds).toBe(12); expect(filmLength({ sound: 20, fade: 6.6 }).seconds).toBe(20); expect(filmLength({ fade: 6.6 }).seconds).toBe(6.6);
    expect(filmLength({ reels: [{ seconds: 1.5, gif: true }] }).seconds).toBe(4.5); expect(filmLength({ reels: [{ seconds: 200 }] })).toEqual({ seconds: 60, cut: true });
  });
  it("knows sound and film files by name", () => {
    expect(read("## X\n[[clip.mp4]]\nsound: [[Night drive.mp3]]").pages[0]).toMatchObject({ type: "below", images: ["clip.mp4"], sound: "Night drive.mp3" });
    expect(read("## X\n[[a.png]]\nsound: song.m4a").pages[0].sound).toBe("song.m4a");
  });
  it("lays photos out whole, inside the room there is", () => {
    for (let n = 1; n <= 8; n++) {
      const sizes = Array.from({ length: n }, (_, i) => ({ w: 3 + (i % 3) * 2, h: 4 })), r = layRows(sizes, 900, 1100, 30);
      expect(r.w).toBeLessThanOrEqual(900.01); expect(r.h).toBeLessThanOrEqual(1100.01);
      r.boxes.forEach((b, i) => expect(b.w / b.h).toBeCloseTo(sizes[i].w / sizes[i].h, 5));
    }
    expect(roundPath([[0, 0], [10, 0], [10, 10], [0, 10]], 0)).not.toMatch(/NaN/);
  });
});

describe("ig-post writer", () => {
  const edit = (c, n = 0, page = 0) => editBlock(NOTE.split("\n"), parsePostBlocks(NOTE)[n], c, page).join("\n");
  it("changes one line and leaves the rest of the note alone", () => {
    expect(edit({ key: "credit", value: "@ida" })).toBe(NOTE.replace("@made_up_name", "@ida"));
    expect(edit({ label: "My thoughts" })).toBe(NOTE.replace("## Art from my friends", "## My thoughts"));
    expect(edit({ image: "new one.jpg" }, 1)).toBe(NOTE.replace("![](dolores%20at%20dusk.jpg)", "![[new one.jpg]]"));
  });
  it("adds a missing fact after the last one, and an empty value removes it", () => {
    expect(edit({ key: "background", value: "lilac" })).toBe(NOTE.replace("caption: a project we worked on", "caption: a project we worked on\nbackground: lilac"));
    expect(edit({ key: "type", value: "" }, 1)).toBe(NOTE.replace("type: side\n", ""));
  });
  it("puts a type line right under the opener of its page", () => {
    expect(edit({ key: "type", value: "full" })).toBe(NOTE.replace("::: ig-post\n## Art", "::: ig-post\ntype: full\n## Art"));
    expect(edit({ key: "type", value: "note" }, 0, 1)).toBe(NOTE.replace("---\n\n## A page", "---\ntype: note\n\n## A page"));
  });
  it("adds pages at the end of the block, closed or not", () => {
    for (const n of [0, 1]) {
      let lines = addPage(NOTE.split("\n"), parsePostBlocks(NOTE)[n], notePage);
      lines = addPage(lines, parsePostBlocks(lines.join("\n"))[n], photosPage(["a.png", "b c.png"]));
      const posts = parsePostBlocks(lines.join("\n")), last = posts[n].pages.slice(-2);
      expect(posts.length).toBe(2); expect(last.map((p) => p.type)).toEqual(["note", "photos"]); expect(last[1].images).toEqual(["a.png", "b c.png"]);
      expect(posts[1 - n]).toMatchObject({ kind: parsePostBlocks(NOTE)[1 - n].kind });
    }
  });
  it("adds photos next to the others, and a note's below its words", () => {
    const md = "::: ig-post\n[[a.png]]\n---\ntype: photos\n[[b.png]]\ncaption: x\n---\ntype: photos\n---\nwords\n\n:::", go = (page) => parsePostBlocks(editBlock(md.split("\n"), parsePostBlocks(md)[0], { addImage: "z.png" }, page).join("\n"))[0].pages[page];
    expect(go(1)).toMatchObject({ type: "photos", images: ["b.png", "z.png"], caption: "x" }); expect(go(2)).toMatchObject({ type: "photos", images: ["z.png"] }); expect(go(3)).toMatchObject({ type: "note", text: "words\n\n[[z.png]]" });
  });
  it("takes a page away and leaves the others", () => {
    const md = "::: ig-post\n## X\n[[a.png]]\n\n---\none\n---\ntwo\n:::\nafter", go = (page) => removePage(md.split("\n"), parsePostBlocks(md)[0], page).join("\n");
    expect(go(1)).toBe("::: ig-post\n## X\n[[a.png]]\n\n---\ntwo\n:::\nafter"); expect(go(2)).toBe("::: ig-post\n## X\n[[a.png]]\n\n---\none\n:::\nafter"); const two = "::: ig-post\n[[a.png]]\n\n---\nx\n:::"; expect(removePage(two.split("\n"), parsePostBlocks(two)[0], 1).join("\n")).toBe("::: ig-post\n[[a.png]]\n:::"); expect(go(0)).toBe("::: ig-post\none\n---\ntwo\n:::\nafter");
  });
  it("never edits inside a %% comment %%", () => {
    const md = "::: ig-post\n%%\ncaption: old idea\n%%\n## X\n[[a.png]]\n:::";
    expect(editBlock(md.split("\n"), parsePostBlocks(md)[0], { key: "caption", value: "new" }).join("\n")).toBe(md.replace("[[a.png]]\n", "[[a.png]]\ncaption: new\n"));
  });
  it("fills in the starter", () => {
    let lines = starter("My photography").split("\n");
    lines = editBlock(lines, parsePostBlocks(lines.join("\n"))[0], { image: "a.jpg" });
    expect(lines.join("\n")).toBe("::: ig-post\ntype: below\n## My photography\n[[a.jpg]]\ncredit: \ncaption: \n:::\n");
    expect(parsePostBlocks(lines.join("\n"))[0]).toMatchObject({ kind: "My photography", closed: true, pages: [{ type: "below", images: ["a.jpg"], credit: "", caption: "" }] });
  });
});

describe("ig-post looks", () => {
  it("a post's own lines change only where things sit, and the background", () => {
    const side = lookForPost(PRESETS.h.s, { type: "side" });
    expect(side.sheet).toMatchObject({ words: "side", bar: 168 }); expect(side.card).toEqual(PRESETS.h.s.card);
    expect(lookForPost(PRESETS.o.s, { type: "side" }).sheet.on).toBe(true);
    expect(lookForPost(PRESETS.h.s, { background: "Sky" }).mat).toMatchObject({ color: "custom", custom: "#a9c6de" });
    expect(lookForPost(PRESETS.h.s, { background: "nonsense", type: "?" })).toEqual(PRESETS.h.s);
  });
  it("a size dial turns the page type that is open", () => {
    expect(dialPath("sheet.width", "side")).toBe("side.width"); expect(dialPath("sheet.width", "main")).toBe("sheet.width"); expect(dialPath("card.grain", "side")).toBe("card.grain");
    for (const t of ["side", "below", "full"]) expect(typeof getP(PRESETS.h.s, dialPath("sheet.bar", t))).toBe("number");
  });
  it("a look survives the trip through plain text", () => {
    const s = lookForPost(PRESETS.h.s, { type: "full", background: "#112233" }), cats = clone(CATS0); cats.friends.label = "Friends: art";
    const back = clone(PRESETS.d.s), cats2 = clone(CATS0);
    const r = applyLookText(["---", ...lookLines(s, cats, "h"), "---"].join("\n"), back, cats2);
    expect(back).toEqual(s); expect(cats2).toEqual(cats); expect(r.start).toBe("h");
  });
});

describe("ig-post export", () => {
  it("never writes to the note it reads", async () => {
    const { execFileSync } = await import("node:child_process"), fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ig-post-")), note = path.join(dir, "a note.md");
    fs.writeFileSync(note, NOTE);
    try { execFileSync("node", [new URL("./export.mjs", import.meta.url).pathname, note, "--out", path.join(dir, "out")], { stdio: "pipe" }); } catch (e) { /* the photos aren't there; that is fine here */ }
    expect(fs.readFileSync(note, "utf8")).toBe(NOTE);
    fs.rmSync(dir, { recursive: true });
  }, 30000);
});
