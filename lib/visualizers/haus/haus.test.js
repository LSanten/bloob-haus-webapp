import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

// The haus is two files on purpose: page.html draws and never saves; folder.html holds a folder on
// this computer and is the only one that writes. Each keeps its pure part in one inline script, so it
// can be run here as it is.
const dir = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(path.join(dir, f), "utf-8");
const page = read("page.html");
const holder = read("folder.html");
const inline = (html, id) => new RegExp(`<script id="${id}">\\n([\\s\\S]*?)\\n</script>`).exec(html)?.[1] ?? "";
const core = (html, id, name) => new Function(`${inline(html, id)}\nreturn ${name};`)();
const Haus = core(page, "haus-core", "HausCore");
const Holder = core(holder, "holder-core", "HolderCore");

describe("reading a note", () => {
  it("takes the top block's flat lines, and the rest is the body", () => {
    const n = Haus.readNote('---\ntitle: "Soup: the long way"\nholds: sticky note\nlist:\n  - a\n---\n# Hi\n\nwords\n');
    expect(n.top).toMatchObject({ title: "Soup: the long way", holds: "sticky note" });
    expect(n.body).toBe("# Hi\n\nwords\n");
  });
  it("a note without a top block is all words, even with a line of dashes in it", () => {
    expect(Haus.readNote("one\n\n---\n\ntwo\n")).toEqual({ top: {}, body: "one\n\n---\n\ntwo\n" });
  });
  it("reads Windows line ends and an empty top block", () => {
    expect(Haus.readNote("---\r\nholds: page\r\n---\r\nhi").top).toEqual({ holds: "page" });
    expect(Haus.readNote("---\n---\nhi").body).toBe("hi");
  });
});

const held = {
  name: "my place",
  folders: ["Workshop", "Kitchen", "Kitchen/Recipes", "Kitchen/Shopping", "Workshop/Plans", "Workshop/Box 10", "Workshop/Box 2", "Kitchen/Recipes/old"],
  files: [
    { path: "_index.md", md: "# A small haus\n" },
    { path: "Kitchen/_index.md", md: "# The kitchen\n" },
    { path: "Kitchen/Shopping/_index.md", md: "---\nholds: sticky note\n---\n" },
    { path: "Kitchen/Shopping/Lemons.md", md: "Lemons", at: 10 },
    { path: "Kitchen/Shopping/Rice.md", md: "Rice", at: 30 },
    { path: "Kitchen/Shopping/Apples.md", md: "Apples", at: 30 },
    { path: "Kitchen/Recipes/Soup.md", md: "---\nbloob-shape: sticky note\n---\nSoup", at: 1 },
    { path: "Kitchen/Recipes/photo.png" },
    { path: "Kitchen/Recipes/old/Bread.md", md: "Bread" },
    { path: "Kitchen/loose in the room.md", md: "x" },
  ],
};

describe("a folder is a haus", () => {
  const haus = Haus.hausOf(held);
  const box = (r, b) => haus.rooms.find((x) => x.path === r).boxes.find((x) => x.path === `${r}/${b}`);

  it("its folders are rooms, and the folders in a room are boxes, in the order a person counts", () => {
    expect(haus.rooms.map((r) => r.path)).toEqual(["Kitchen", "Workshop"]);
    expect(haus.rooms[1].boxes.map((b) => b.path)).toEqual(["Workshop/Box 2", "Workshop/Box 10", "Workshop/Plans"]);
  });
  it("a name comes from the folder's own page, else from the folder", () => {
    expect(haus.name).toBe("A small haus");
    expect(haus.rooms.map((r) => r.name)).toEqual(["The kitchen", "Workshop"]);
  });
  it("a room says what it is for in the first line under its name, as a subheading or in plain words", () => {
    const purpose = (md) => Haus.hausOf({ folders: ["Kitchen"], files: [{ path: "Kitchen/_index.md", md }] }).rooms[0].purpose;
    expect(purpose("# The kitchen\n## Where we cook, and talk\n\nMore about it.")).toBe("Where we cook, and talk");
    expect(purpose("---\nfrom: someone\n---\n# The kitchen\n\nWhere we *cook*\nand talk.\n\nMore.")).toBe("Where we cook and talk.");
    expect(purpose("# The kitchen")).toBe("");
    expect(purpose("# The kitchen\n- a list\n- of things")).toBe("");
    expect(Haus.hausOf({ folders: ["Kitchen"], files: [] }).rooms[0].purpose).toBe("");
  });
  it("an empty box is still a box, with nothing in it", () => {
    expect(box("Workshop", "Plans").notes).toEqual([]);
  });
  it("the folder's own page is not one of the things in the box", () => {
    expect(box("Kitchen", "Shopping").notes.map((n) => n.file)).not.toContain("_index.md");
  });
  it("the newest thing comes first, and things of the same age go by name", () => {
    expect(box("Kitchen", "Shopping").notes.map((n) => n.file)).toEqual(["Apples.md", "Rice.md", "Lemons.md"]);
  });
  it("the folder says once what it holds, and a note that says its own shape keeps it", () => {
    expect(box("Kitchen", "Shopping").notes.every((n) => n.look === "sticky")).toBe(true);
    expect(box("Kitchen", "Recipes").look).toBe("page");
    expect(box("Kitchen", "Recipes").notes.find((n) => n.file === "Soup.md").look).toBe("sticky");
  });
  it("a file that is not a note is a thing with its full name", () => {
    expect(box("Kitchen", "Recipes").notes.find((n) => n.file === "photo.png")).toMatchObject({ look: "file", name: "photo.png" });
  });
  it("a folder inside a box is not drawn yet, and its notes are not mixed into the box", () => {
    expect(box("Kitchen", "Recipes").notes.map((n) => n.file)).not.toContain("Bread.md");
  });
  it("nothing held is an empty haus, not an error", () => {
    expect(Haus.hausOf({ name: "x", folders: [], files: [] })).toMatchObject({ name: "x", rooms: [] });
  });
});

describe("what a box holds is read forgivingly", () => {
  it("any case, a plural or a dash is the same word; an unknown word is a page", () => {
    for (const w of ["sticky note", "Sticky Notes", "sticky-note", " STICKY "]) expect(Haus.lookOf(w)).toBe("sticky");
    for (const w of ["page", "Pages", "", undefined, "spaceship"]) expect(Haus.lookOf(w)).toBe("page");
  });
  it("the word is not settled, so it is written in one place only", () => {
    const code = inline(page, "haus-core") + page.slice(page.indexOf("</script>", page.indexOf('id="haus-core"')));
    const uses = code.split("\n").filter((l) => /['"`]holds['"`]/.test(l));
    expect(uses).toHaveLength(1);
  });
});

describe("a note's words", () => {
  const note = (md) => Haus.hausOf({ name: "h", folders: ["r/b"], files: [{ path: "r/b/My file.md", md }] }).rooms[0].boxes[0].notes[0];
  it("a heading its writer gave is its title, and is not said twice", () => {
    expect(note("# Soup\n\nBoil it.\n")).toMatchObject({ title: "Soup", name: "Soup", body: "Boil it." });
    expect(note("---\ntitle: Soup\n---\nBoil it.\n")).toMatchObject({ title: "Soup", body: "Boil it." });
  });
  it("a file name is a name, never a heading made up for the writer", () => {
    expect(note("Boil it.")).toMatchObject({ title: "", name: "My file" });
  });
  it("a note to yourself is never shown", () => {
    expect(note("Boil it. %% ask mum %%\n\n<!-- later -->Serve.").body).toBe("Boil it. \n\nServe.");
  });
  it("a hash inside code is not a heading", () => {
    expect(note("```\n# not a title\n```\n").title).toBe("");
  });
});

describe("markdown becomes blocks, and words stay words", () => {
  it("reads headings, lists, quotes, code, rules and paragraphs", () => {
    const b = Haus.blocksOf("## Part\n\none\ntwo\n\n- a\n  - b\n- [x] c\n\n1. first\n\n> said\n\n---\n\n```js\nlet x\n```\n");
    expect(b.map((x) => x.kind)).toEqual(["heading", "text", "list", "list", "quote", "rule", "code"]);
    expect(b[0]).toMatchObject({ level: 2, text: "Part" });
    expect(b[1].lines).toEqual(["one", "two"]);
    expect(b[2].items).toEqual([{ depth: 0, text: "a" }, { depth: 1, text: "b" }, { depth: 0, text: "c", done: true }]);
    expect(b[3].ordered).toBe(true);
    expect(b[6].text).toBe("let x");
  });
  it("code that never ends does not swallow an error, only the rest", () => {
    expect(Haus.blocksOf("```\nabc")).toEqual([{ kind: "code", text: "abc" }]);
  });
  it("reads bold, italic, code and links inside a line", () => {
    expect(Haus.inlineOf("a **b** *c* `d` [[My note|that]] [e](https://x.org) f")).toEqual([
      { t: "a " }, { t: "b", as: "strong" }, { t: " " }, { t: "c", as: "em" }, { t: " " }, { t: "d", as: "code" }, { t: " " },
      { t: "that", as: "ref" }, { t: " " }, { t: "e", as: "link", href: "https://x.org" }, { t: " f" },
    ]);
  });
  it("only web and mail addresses become links", () => {
    expect(Haus.inlineOf("[x](javascript:alert(1))").some((p) => p.href)).toBe(false);
    expect(Haus.inlineOf("[x](other.md)")).toEqual([{ t: "x", as: "ref" }]);
    expect(Haus.inlineOf("[x](mailto:a@b.org)")[0].href).toBe("mailto:a@b.org");
  });
  it("an address typed as it is becomes a link, without the full stop after it", () => {
    expect(Haus.inlineOf("see https://x.org/a.b. Then")).toEqual([{ t: "see " }, { t: "https://x.org/a.b", as: "link", href: "https://x.org/a.b" }, { t: ". Then" }]);
  });
  it("leaves snake_case and lone stars alone", () => {
    expect(Haus.inlineOf("snake_case_name and 2 * 3 * 4")).toEqual([{ t: "snake_case_name and 2 * 3 * 4" }]);
  });
});

describe("the plan: rooms as shapes on one plane", () => {
  const cell = { w: 148, h: 122, gap: 20, pad: 22, head: 46 };
  const counts = [1, 5, 1];
  const plan = Haus.planOf(counts, 1300, 700, cell);
  it("fills the plane without overlaps, the room with the most boxes biggest", () => {
    const area = (r) => r.w * r.h;
    expect(Math.round(plan.rects.reduce((a, r) => a + area(r), 0))).toBe(1300 * plan.height);
    expect(area(plan.rects[1])).toBeGreaterThan(2 * area(plan.rects[0]));
    for (const [i, a] of plan.rects.entries()) for (const b of plan.rects.slice(i + 1)) {
      const apart = a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01;
      expect(apart).toBe(true);
    }
  });
  it("the same haus always gives the same plan", () => {
    expect(Haus.planOf(counts, 1300, 700, cell)).toEqual(plan);
  });
  it("grows taller when the boxes would not fit, so none is ever cut off", () => {
    const many = Haus.planOf([30, 22, 3], 900, 500, cell);
    expect(many.height).toBeGreaterThan(500);
    for (const [i, r] of many.rects.entries()) expect(r.h).toBeGreaterThanOrEqual(Haus.needOf([30, 22, 3][i], r.w, cell));
  });
  it("a room that says what it is for gets the space for it, at the width it has", () => {
    const says = { ...cell, more: (i, w) => (i === 2 ? Math.ceil(60000 / w) : 0) };
    const wide = Haus.planOf([4, 3, 1], 900, 420, says), room = wide.rects[2];
    expect(room.h).toBeGreaterThanOrEqual(Haus.needOf(1, room.w, cell) + says.more(2, room.w));
    expect(Haus.planOf([4, 3, 1], 360, 640, says).height - Haus.planOf([4, 3, 1], 360, 640, cell).height).toBe(says.more(2, 360));
  });
  it("on a phone the rooms stand one under the other", () => {
    const phone = Haus.planOf(counts, 360, 640, cell);
    expect(phone.rects.every((r) => r.x === 0 && r.w === 360)).toBe(true);
    expect(phone.rects.map((r) => r.y)).toEqual([...phone.rects.map((r) => r.y)].sort((a, b) => a - b));
  });
  it("no rooms, no plan", () => {
    expect(Haus.planOf([], 900, 500, cell)).toEqual({ rects: [], height: 500 });
  });
});

describe("doors: where two rooms lie next to each other", () => {
  const sizes = { corner: 30, long: 58, least: 30, off: 56 };
  const doors = (...rects) => Haus.doorsOf(rects.map(([x, y, w, h]) => ({ x, y, w, h })), sizes);
  it("side by side, the door is in the middle of the wall they share", () => {
    expect(doors([0, 0, 400, 500], [400, 100, 300, 600])).toEqual([{ rooms: [0, 1], way: "beside", x: 400, y: 300, long: 58 }]);
  });
  it("one under the other, the door is towards the right, where no name and seldom a box is", () => {
    expect(doors([0, 0, 360, 200], [0, 200, 360, 240])).toEqual([{ rooms: [0, 1], way: "under", x: 360 - 56 - 29, y: 200, long: 58 }]);
  });
  it("a short wall gets a shorter door in its middle, clear of both corners; a shorter one gets none", () => {
    expect(doors([0, 0, 400, 100], [400, 0, 300, 300])).toEqual([{ rooms: [0, 1], way: "beside", x: 400, y: 50, long: 40 }]);
    expect(doors([0, 0, 110, 200], [0, 200, 500, 200])).toEqual([{ rooms: [0, 1], way: "under", x: 55, y: 200, long: 50 }]);
    expect(doors([0, 0, 400, 80], [400, 0, 300, 300])).toEqual([]);
  });
  it("rooms that only meet at a corner, or lie apart, have none", () => {
    expect(doors([0, 0, 300, 300], [300, 300, 300, 300])).toEqual([]);
    expect(doors([0, 0, 300, 300], [700, 0, 300, 300])).toEqual([]);
  });
  it("in a whole plan, each two neighbours have exactly one, and every room has at least one", () => {
    const cell = { w: 148, h: 122, gap: 20, pad: 28, head: 59 };
    for (const [counts, w, h] of [[[3, 1, 1], 1290, 650], [[5, 1, 1], 1290, 650], [[4, 2, 6, 1, 1, 3], 1500, 800], [[1, 1], 700, 500], [[2, 3, 1], 360, 640]]) {
      const { rects } = Haus.planOf(counts, w, h, cell), all = Haus.doorsOf(rects, sizes);
      const pairs = all.map((d) => d.rooms.join());
      expect(new Set(pairs).size).toBe(pairs.length);
      expect(new Set(all.flatMap((d) => d.rooms)).size).toBe(counts.length);
      for (const d of all) for (const i of d.rooms) {
        const r = rects[i]; // the door lies on the rim of both
        expect(d.way === "beside" ? Math.min(Math.abs(r.x - d.x), Math.abs(r.x + r.w - d.x)) : Math.min(Math.abs(r.y - d.y), Math.abs(r.y + r.h - d.y))).toBeLessThan(0.02);
      }
    }
    expect(Haus.doorsOf([{ x: 0, y: 0, w: 900, h: 500 }], sizes)).toEqual([]);
  });
});

describe("things stay where you put them", () => {
  const { markOf } = Haus, files = (r, b, places) => Haus.hausOf(held, places).rooms.find((x) => x.path === r).boxes.find((x) => x.path === `${r}/${b}`).notes.map((n) => n.file);
  const put = (parent, ...names) => ({ [markOf(parent)]: names.map((n) => markOf(`${parent}/${n}`)) });
  it("a box stays at its place in the room, and a box that came since stands after them", () => {
    const boxes = (places) => Haus.hausOf(held, places).rooms[1].boxes.map((b) => b.name);
    expect(boxes(put("Workshop", "Plans", "Box 10", "Box 2"))).toEqual(["Plans", "Box 10", "Box 2"]);
    expect(boxes(put("Workshop", "Plans", "Box 2"))).toEqual(["Plans", "Box 2", "Box 10"]);
  });
  it("a note stays at its place in the box, and one that came since stands first, beside the blank one", () => {
    expect(files("Kitchen", "Shopping", put("Kitchen/Shopping", "Lemons.md", "Rice.md", "Apples.md"))).toEqual(["Lemons.md", "Rice.md", "Apples.md"]);
    expect(files("Kitchen", "Shopping", put("Kitchen/Shopping", "Lemons.md", "Rice.md"))).toEqual(["Apples.md", "Lemons.md", "Rice.md"]);
  });
  it("what is gone, or was never there, changes nothing for the others", () => {
    expect(files("Kitchen", "Shopping", put("Kitchen/Shopping", "Gone.md", "Lemons.md", "Rice.md", "Apples.md"))).toEqual(["Lemons.md", "Rice.md", "Apples.md"]);
    for (const odd of [undefined, {}, { x: ["y"] }, { [markOf("Kitchen/Shopping")]: [] }]) expect(files("Kitchen", "Shopping", odd)).toEqual(["Apples.md", "Rice.md", "Lemons.md"]);
  });
  it("a mark is always the same for the same path, and says nothing about it", () => {
    expect(markOf("Kitchen/Shopping/Rice.md")).toBe(markOf("Kitchen/Shopping/Rice.md"));
    expect(markOf("Kitchen/Shopping/Rice.md")).not.toBe(markOf("Kitchen/Recipes/Rice.md"));
    expect(markOf("Kitchen/Shopping/Rice.md")).toMatch(/^[a-z0-9]{1,7}$/);
  });
});

describe("where a carried thing would land", () => {
  // five places, three in a row
  const places = [0, 1, 2, 3, 4].map((i) => ({ left: (i % 3) * 100, top: Math.floor(i / 3) * 100, width: 80, height: 80 }));
  it("at the place its middle is nearest to", () => {
    expect(Haus.nearestTo(places, 245, 38, 0)).toBe(2);
    expect(Haus.nearestTo(places, 30, 170, 0)).toBe(3);
    expect(Haus.nearestTo(places, 900, 900, 0)).toBe(4);
  });
  it("it is a little slow to change its mind, so a hand that trembles makes nothing flicker", () => {
    expect(Haus.nearestTo(places, 92, 40, 0)).toBe(0); // just past the middle between the first two
    expect(Haus.nearestTo(places, 92, 40, 1)).toBe(1);
    expect(Haus.nearestTo(places, 110, 40, 0)).toBe(1);
  });
  it("with the keys, one step: along the row, or to the nearest place above or below", () => {
    const step = (i, key) => Haus.stepFrom(places, i, key);
    expect([step(0, "ArrowRight"), step(2, "ArrowRight"), step(3, "ArrowLeft")]).toEqual([1, 3, 2]);
    expect([step(1, "ArrowDown"), step(4, "ArrowUp"), step(2, "ArrowDown")]).toEqual([4, 1, 4]);
    expect([step(0, "ArrowLeft"), step(0, "ArrowUp"), step(4, "ArrowRight"), step(4, "ArrowDown")]).toEqual([0, 0, 4, 4]); // at the edge it stays
  });
});

describe("a new note comes into what is held", () => {
  it("adds it without touching what was handed over", () => {
    const before = JSON.stringify(held);
    const next = Haus.withNote(held, { path: "Kitchen/Shopping/Tea.md", md: "Tea\n", at: 99 });
    expect(Haus.hausOf(next).rooms[0].boxes[1].notes[0].file).toBe("Tea.md");
    expect(JSON.stringify(held)).toBe(before);
  });
});

// ---- the holder --------------------------------------------------------------------------------

/** A folder in memory with the same doors as one on disk (the browser test uses real ones). */
function folder(tree, name = "root") {
  const entries = new Map(Object.entries(tree).map(([k, v]) => [k, typeof v === "string" ? file(k, v) : folder(v, k)]));
  function file(fname, text, lastModified = 5) {
    const f = { kind: "file", name: fname, content: text, lastModified };
    f.getFile = async () => ({ name: fname, size: new TextEncoder().encode(f.content).length, lastModified: f.lastModified, text: async () => f.content });
    f.createWritable = async () => { let next = ""; return { write: async (t) => { next += t; }, close: async () => { f.content = next; f.lastModified = 100; }, abort: async () => {} }; };
    return f;
  }
  const missing = () => Object.assign(new Error("not there"), { name: "NotFoundError" });
  return {
    kind: "directory", name, all: entries,
    async *values() { yield* entries.values(); },
    async getFileHandle(n, { create = false } = {}) {
      const real = [...entries.keys()].find((k) => k.toLowerCase() === n.toLowerCase()); // a Mac's disk does not tell case apart
      if (real) return entries.get(real);
      if (!create) throw missing();
      entries.set(n, file(n, ""));
      return entries.get(n);
    },
  };
}
const texts = (d) => Object.fromEntries([...d.all].map(([k, v]) => [k, v.content]));
const DAY = "2026-12-19";

describe("naming a new file after its words", () => {
  const name = (w, taken = []) => Holder.fileNameFor(w, taken, DAY);
  it("the first words, as a person would name it", () => {
    expect(name("Lemons, the small ones from the market")).toBe("Lemons, the small ones from the market.md");
    expect(name("A chair that folds into a wall. Ask Sam about hinges.")).toBe("A chair that folds into a wall.md");
    expect(name("first line\nsecond line")).toBe("first line.md");
  });
  it("a long line ends at a word, and is never longer than a name should be", () => {
    const n = name("This is a very long thought that keeps going without any stop at all until the paper ends");
    expect(n).toBe("This is a very long thought that keeps going.md");
  });
  it("markdown marks are not part of the name", () => {
    expect(name("# **Big** idea")).toBe("Big idea.md");
    expect(name("- [ ] call the [[Baker|baker]]")).toBe("call the baker.md");
    expect(name("> see [this](https://x.org)")).toBe("see this.md");
  });
  it("nothing in it that a Mac, Windows or Obsidian refuses", () => {
    expect(name('what/if: "a*b" <c> | d? #e ^f')).toBe("what if a b c d e f.md");
    expect(name("../../etc/passwd")).toBe("etc passwd.md");
    expect(name("_index")).toBe("index.md");
    expect(name(".hidden thing")).toBe("hidden thing.md");
  });
  it("words with nothing to name a file by get the day", () => {
    expect(name("???")).toBe(`Note ${DAY}.md`);
  });
  it("never a name that is taken, whatever its case", () => {
    expect(name("Tea", ["tea.md"])).toBe("Tea 2.md");
    expect(name("Tea", ["Tea.md", "TEA 2.md"])).toBe("Tea 3.md");
    expect(name("Caf\u00e9", ["Cafe\u0301.md"])).toBe("Caf\u00e9 2.md");
  });
  it("keeps other scripts and emoji whole", () => {
    expect(name("日本の手紙")).toBe("日本の手紙.md");
    expect(name("🌱".repeat(80))).toBe(`${"🌱".repeat(48)}.md`);
    expect(name("👨\u200d👩\u200d👧 picnic")).toBe("👨👩👧 picnic.md"); // Chrome takes no joining character in a name (asked, 2026-12-19)
  });
  it("never longer than a disk takes (255 bytes), and never half a letter", () => {
    for (const long of ["👨\u200d👩\u200d👧", "é", "日", "🇨🇭"]) {
      const n = name(long.repeat(90));
      expect(new TextEncoder().encode(n).length).toBeLessThan(230);
      expect(n.isWellFormed()).toBe(true);
    }
  });
  it("a flag, which is two halves, is never cut in two", () => {
    expect(name("🇨🇭".repeat(90)).replaceAll("🇨🇭", "")).toBe(".md");
  });
  it("a top block is not the note's first words", () => {
    expect(name("---\nholds: page\n---\nTea")).toBe("Tea.md");
    expect(name("---\nholds: page\n---\n")).toBe(`Note ${DAY}.md`);
  });
  it("a question ends a name as a full stop does, but an abbreviation does not", () => {
    expect(name("What grows in shade? Ferns, and patience.")).toBe("What grows in shade.md");
    expect(name("Ask Dr. Bloom about the roses")).toBe("Ask Dr. Bloom about the roses.md");
    expect(name("Kite. New tail.")).toBe("Kite. New tail.md");
  });
  it("nothing a browser refuses: no mark at the front, no hidden characters, no name Windows keeps for itself", () => {
    expect(name("~ about five people")).toBe("about five people.md");
    expect(name("soft\u00adhyphen \u202eturned\u0007")).toBe("softhyphen turned.md");
    expect(name("con")).toBe("Note con.md");
  });
  it("an empty first line is skipped", () => {
    expect(name("\n\n---\nTea")).toBe("Tea.md");
  });
});

describe("adding a note to a folder", () => {
  it("makes one new file that holds only the words", async () => {
    const d = folder({ "_index.md": "holds", "Rice.md": "Rice" });
    const made = await Holder.addNote(d, "  Tea, the green one\n\n", DAY);
    expect(made).toMatchObject({ file: "Tea, the green one.md", md: "  Tea, the green one\n" });
    expect(texts(d)).toEqual({ "_index.md": "holds", "Rice.md": "Rice", "Tea, the green one.md": "  Tea, the green one\n" });
  });
  it("leaves a file of the same name exactly as it was", async () => {
    const d = folder({ "tea.md": "older words" });
    expect((await Holder.addNote(d, "Tea", DAY)).file).toBe("Tea 2.md");
    expect(texts(d)["tea.md"]).toBe("older words");
  });
  it("never writes over a file that turned up a moment ago", async () => {
    const d = folder({});
    const get = d.getFileHandle;
    let late = true;
    d.getFileHandle = async (n, o) => {
      if (late && o?.create) { late = false; d.all.set("Tea.md", folder({ "Tea.md": "someone else's" }).all.get("Tea.md")); }
      return get(n, o);
    };
    const made = await Holder.addNote(d, "Tea", DAY);
    expect(made.file).toBe("Tea 2.md");
    expect(texts(d)).toEqual({ "Tea.md": "someone else's", "Tea 2.md": "Tea\n" });
  });
  it("no words, no file", async () => {
    const d = folder({});
    await expect(Holder.addNote(d, " \n ", DAY)).rejects.toThrow();
    expect(d.all.size).toBe(0);
  });
  it("takes no name from a folder that is called like a file", async () => {
    const d = folder({ "Tea.md": {} });
    expect((await Holder.addNote(d, "Tea", DAY)).file).toBe("Tea 2.md");
  });
  it("when the browser refuses a name, the note is kept by the day instead, not lost", async () => {
    const d = folder({});
    const get = d.getFileHandle;
    d.getFileHandle = async (n, o) => { if (n.startsWith("Tea")) throw new TypeError("Name is not allowed."); return get(n, o); };
    expect(await Holder.addNote(d, "Tea", DAY)).toMatchObject({ file: `Note ${DAY}.md`, md: "Tea\n" });
    d.getFileHandle = async () => { throw new TypeError("Name is not allowed."); };
    await expect(Holder.addNote(d, "Tea", DAY)).rejects.toThrow();
  });
  it("when writing fails it says which empty file may be left, since it may not take it away", async () => {
    const d = folder({});
    const get = d.getFileHandle;
    d.getFileHandle = async (n, o) => { const f = await get(n, o); f.createWritable = async () => { throw Object.assign(new Error("no"), { name: "NotAllowedError" }); }; return f; };
    await expect(Holder.addNote(d, "Tea", DAY)).rejects.toMatchObject({ name: "NotAllowedError", left: "Tea.md" });
  });
  it("says so when the disk did not keep the words", async () => {
    const d = folder({});
    const get = d.getFileHandle;
    d.getFileHandle = async (n, o) => { const f = await get(n, o); f.createWritable = async () => ({ write: async () => {}, close: async () => {}, abort: async () => {} }); return f; };
    await expect(Holder.addNote(d, "Tea", DAY)).rejects.toThrow(/did not/);
  });
});

describe("reading a folder from disk", () => {
  const disk = () => folder({
    ".git": { config: "secret" }, ".DS_Store": "x", _media: { "a.md": "system" }, node_modules: { pkg: { "readme.md": "x" } },
    "_index.md": "# Mine", "diary.md": "not in a room",
    Kitchen: { "_index.md": "# Kitchen", "loose.md": "not in a box", Empty: {}, Shopping: { "_index.md": "holds: sticky note", "Tea.md": "Tea", "pic.png": "bytes", ".DS_Store": "x", deeper: { "x.md": "x" } } },
  });
  it("hands over the folders, the notes in boxes and the folders' own pages, and nothing else", async () => {
    const got = await Holder.readFolder(disk());
    expect(got.folders).toEqual(["Kitchen", "Kitchen/Empty", "Kitchen/Shopping"]);
    expect(got.files.map((f) => f.path).sort()).toEqual(["Kitchen/Shopping/Tea.md", "Kitchen/Shopping/_index.md", "Kitchen/Shopping/pic.png", "Kitchen/_index.md", "_index.md"]);
    expect(got.files.find((f) => f.path.endsWith("pic.png"))).toEqual({ path: "Kitchen/Shopping/pic.png", at: 5 });
    expect(JSON.stringify(got.files)).not.toMatch(/secret|not in a/);
  });
  it("remembers which folders are boxes, since only those may be written in", async () => {
    const got = await Holder.readFolder(disk());
    expect([...got.boxes.keys()]).toEqual(["Kitchen/Empty", "Kitchen/Shopping"]);
  });
  it("a very long file is a thing with a name, and the browser's own half-written files are not things", async () => {
    const got = await Holder.readFolder(folder({ Room: { Box: { "book.md": "x".repeat(1_100_000), "Tea.md.crswap": "half" } } }));
    expect(got.files).toEqual([{ path: "Room/Box/book.md", at: 5 }]);
  });
  it("a folder with more notes than it can draw is turned down in words, not half shown", async () => {
    const many = folder({ Room: { Box: { "a.md": "a", "b.md": "b", "c.md": "c" } } });
    await expect(Holder.readFolder(many, undefined, 2)).rejects.toThrow(/more than 2 notes/);
  });
  it("says what it is reading, with a real number", async () => {
    const said = [];
    await Holder.readFolder(disk(), (s) => said.push(s));
    expect(said).toContainEqual({ name: "Shopping", notes: 1 });
  });
});

describe("the holder only ever adds", () => {
  const boxes = new Map([["Kitchen/Shopping", {}]]);
  it("takes an add into a box it has read", () => {
    expect(Holder.refusal({ kind: "add", folder: "Kitchen/Shopping", md: "Tea" }, boxes)).toBe(null);
  });
  it("refuses anything else, in words", () => {
    for (const c of [
      { kind: "delete", folder: "Kitchen/Shopping" }, { kind: "edit", folder: "Kitchen/Shopping", md: "x" },
      { kind: "add", folder: "Kitchen", md: "x" }, { kind: "add", folder: "Kitchen/Shopping/../..", md: "x" },
      { kind: "add", folder: "Kitchen/Shopping", md: 7 }, { kind: "add", folder: "Kitchen/Shopping", md: " " }, null, "add",
    ]) expect(Holder.refusal(c, boxes)).toMatch(/\w+ \w+/);
  });
  it("has no way to delete, move or rename in its code", () => {
    expect(holder).not.toMatch(/removeEntry|\.remove\(\s*\{|\.move\(/);
    expect(holder.match(/createWritable/g)).toHaveLength(1);
  });
});

// ---- the two pages ------------------------------------------------------------------------------

describe("the page draws, and never saves", () => {
  it("touches no disk, and the only thing it keeps in the browser is where you put things (the browser test reads it)", () => {
    expect(page).not.toMatch(/showDirectoryPicker|createWritable|getFileHandle|indexedDB|sessionStorage/);
    expect(page.match(/localStorage\.setItem\([^;]*;/g)).toEqual(["localStorage.setItem(placesKey(), JSON.stringify(places));"]);
  });
  it("answers only the one that handed it the folder", () => {
    expect(page).toContain("e.source !== parent");
    const posts = page.match(/parent\.postMessage\([^;]*;/g);
    expect(posts.filter((p) => p.includes("'*'"))).toEqual(["parent.postMessage({ type: 'bloob-ready' }, '*');"]);
  });
  it("puts people's words on the page as text, never as markup", () => {
    expect(page).not.toMatch(/innerHTML|insertAdjacentHTML|outerHTML|document\.write/);
    expect(holder).not.toMatch(/innerHTML|insertAdjacentHTML|outerHTML|document\.write/);
  });
  it("asks nothing of anyone else's server for its look", () => {
    for (const html of [page, holder]) expect(html).not.toMatch(/fonts\.googleapis|<link[^>]+https?:|@import|url\(\s*["']?https?:/);
  });
  it("a note to us never carries a folder's name: the address goes without its path in the haus", () => {
    expect(page).toContain("route: () => location.origin + location.pathname");
    expect(page).toContain('hide: "body"');
  });
  it("is a page with an example that works on its own", () => {
    expect(JSON.parse(read("manifest.json")).format).toBe("page");
    expect((page.match(/<script type="text\/markdown" data-path="/g) || []).length).toBeGreaterThan(8);
    expect(page).toContain("<title>Haus");
  });
  it("has a way back to the shelf", () => {
    expect(page).toMatch(/<a[^>]*class="shelf-link"[^>]*href="\.\.\/"/);
  });
});

describe("the holder", () => {
  it("knows when the folder it read again is the same one, whatever the order", () => {
    const a = { folders: ["R", "R/B"], files: [{ path: "R/B/a.md", md: "a", at: 1 }, { path: "R/B/b.md", md: "b", at: 2 }] };
    const turned = { folders: ["R/B", "R"], files: [...a.files].reverse() };
    expect(Holder.sameAs(a, turned)).toBe(true);
    expect(Holder.sameAs(a, { ...a, files: [a.files[0], { ...a.files[1], md: "c" }] })).toBe(false);
    expect(Holder.sameAs(a, { ...a, folders: ["R"] })).toBe(false);
  });
  it("says what went wrong in words a person can use, and that nothing is lost", () => {
    expect(Holder.inWords({ name: "NotAllowedError" })).toBe("The browser did not allow writing in this folder. Your words are still here.");
    expect(Holder.inWords({ name: "NotFoundError" })).toMatch(/no longer in the folder/);
    expect(Holder.inWords({ name: "Error", message: "The disk did not keep the words.", left: "Tea.md" })).toBe("The disk did not keep the words. Your words are still here. An empty file called \u201cTea.md\u201d may be in the folder now.");
  });
  it("listens only to the haus it holds", () => {
    expect(holder).toContain("e.source !== frame.contentWindow");
  });
  it("says before it asks: what it reads, that it only adds, that nothing leaves", () => {
    expect(holder).toMatch(/only ever adds/i);
    expect(holder).toMatch(/nothing leaves this computer/i);
  });
  it("uses no em dash in what people read", () => {
    for (const html of [page, holder]) expect(html.replace(/<style>[\s\S]*?<\/style>|<script(?! type="text\/markdown")[\s\S]*?<\/script>/g, "")).not.toContain("—");
  });
});
