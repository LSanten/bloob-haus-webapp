/* ig-post in the shared sidebar (_panel/panel.js): what can be done with a post, in data and small functions. The host knows nothing of posts, and this file knows nothing of the host. */

import { BACKS, FONTS, SCHEMA, TYPES, backgroundHex, dialPath, getP, lookForPost, setP } from "./looks.js";
import { matchKind, parsePostBlocks } from "./parser.js";
import { W, H, accentFor, drawPage, fitText, matHex } from "./renderer.js";
import { loadMedia } from "./photo.js";
import { addPage, editBlock, notePage, placeFiles, removePage, starter } from "./writer.js";

export const PICTURES = ["jpg", "jpeg", "png", "webp", "gif", "mp4", "mov", "m4v", "webm"], SOUNDS = ["mp3", "m4a", "wav", "aac", "ogg"];
const WHAT = { main: "The photo in its frame, the words in the corner", side: "The words run up the side", below: "The words sit under the photo", full: "The photo fills everything, with a frosted edge", note: "A page of words", photos: "Several photos, none of them cropped" };

/* the note line for a font's sample: the label itself, as it will be written */
const sampleOf = (block, cats) => cats[matchKind(block.kind || "", cats)]?.label || block.kind || "Your label";

/* every type of page, drawn with this page's own photos and words; a page without any is lent some, for the small picture only */
function typeCards(ctx, page) {
  const { block, part, look, light } = ctx, have = [...new Set([...page.images, ...block.pages.flatMap((p) => p.images)])].filter((n) => light[n]);
  return Object.entries(TYPES).map(([type, t]) => ({ value: type, name: t.name, what: WHAT[type], draw() {
    const p = { ...page, type };
    if (type !== page.type) { if (t.framed && !page.images.length) p.images = have.slice(0, 1); if (type === "photos" && page.images.length < 2) p.images = [...have.slice(0, 3), "", "", ""].slice(0, 3); if (type !== "note") p.kind = TYPES[page.type].framed ? page.kind : ""; }
    const r = drawPage({ ...block, pages: block.pages.map((q, i) => (i === part ? p : q)) }, part, look.S, look.cats, light, true);
    return { html: r.html, fit: r.fit ? fitText : null };
  } }));
}

/* the look's dials, from the same list every editor uses. `fonts` limits the label fonts to the ones the host ships. */
function lookGroups(ctx, page, fonts) {
  const { block, look } = ctx, S = look.S, sample = sampleOf(block, look.cats);
  return SCHEMA.filter((g) => !g.start && (!g.only || (g.only === "sheet") === S.sheet.on)).map((g) => ({
    id: "look-" + g.title, title: `${g.title}, for every post`, open: false,
    items: g.items.map(([path, kind, label, opt]) => {
      const p = dialPath(path, page.type), value = getP(S, p), id = path, set = (v) => ({ look: (l) => setP(l.S, p, v) });
      if (kind === "range") return { id, kind: "dial", label, value, min: opt[0], max: opt[1], step: opt[2], unit: opt[3], set };
      if (kind === "color") return { id, kind: "color", label, value, set };
      if (kind === "swatch") { const hex = matHex(S, accentFor(lead(ctx), S, null)); return { id, kind: "swatches", label, options: swatches, value: S.mat.color === "category" ? "photo" : wordOf(hex), shown: hex, set: (v) => ({ look: (l) => { const h = backgroundHex(v); if (h === "photo") l.S.mat.color = "category"; else { l.S.mat.color = "custom"; l.S.mat.custom = h; } } }) }; }
      if (kind === "fonts") return { id, kind: "samples", label, value, set, options: Object.entries(FONTS).filter(([k]) => !fonts || fonts.includes(k)).map(([k, f]) => ({ value: k, name: f.name, text: sample, group: f.play ? "More playful" : "Easy to read", style: `font-family:${f.fam};font-weight:${f.w};${f.it ? "font-style:italic;" : ""}${S.label.caps ? "text-transform:uppercase;" : ""}` })) };
      /* chips carry words, the look may hold true or false */
      return { id, kind: "chips", label, value: String(value), options: opt.map(([v, t]) => [String(v), t]), set: (v) => set(opt.find(([x]) => String(x) === v)[0]) };
    }),
  }));
}
const swatches = [["photo", "", "From the photo"], ...BACKS.map(([hex, name]) => [name.toLowerCase(), hex, name])];
const wordOf = (hex) => { const b = BACKS.find(([h]) => h === hex); return b ? b[1].toLowerCase() : hex; };
const lead = (ctx) => ctx.block.pages.flatMap((p) => p.images).map((n) => ctx.files[n]).find(Boolean) || { w: 4, h: 5 };

const GUIDE = [
  ["type: below", "What this page is: below, main, side, full, note or photos. Left out, a page with a photo is below."],
  ["## My photography", "The label. One of yours, or any words."],
  ["[[photo.jpg]]", "A photo, GIF or film, found by its name. A photos page takes several."],
  ["credit: @friend", "Whose work it is."],
  ["caption: a few words", "The small words. They can be long."],
  ["Any other words", "Show on the page too, with **bold**, lists and > quotes."],
  ["background: sky", `For this post only: photo, ${BACKS.map(([, n]) => n.toLowerCase()).join(", ")}, or a color like #a9c6de.`],
  ["fade: label", "The label fades away and comes back."],
  ["zoom: in", "The photo slowly zooms in. Also out, or in and out, which loops cleanly."],
  ["sound: [[song.mp3]]", "Plays with this page."],
  ["---", "Starts the next page. Leave an empty line above it, or Obsidian turns the line above into a heading."],
  ["%% a thought %%", "Stays in your note, never in the picture."],
];

export const makePanel = ({ fonts } = {}) => ({
  name: "ig-post", title: "Instagram post", what: "A photo in your frame, with your words and as many pages as you like.", size: [W, H],
  read: (md) => parsePostBlocks(md).map((p) => ({ ...p, title: p.kind || "no label yet", parts: p.pages.map((q) => ({ from: q.from, to: q.to, title: TYPES[q.type].name })) })),
  files: (block) => [...new Set(block.pages.flatMap((p) => p.images))],
  load: loadMedia,
  draw: (ctx, i, files) => drawPage(ctx.block, i, ctx.look.S, ctx.look.cats, files, true),
  fit: fitText,
  start: (look) => starter(look.cats.photo.label),
  more: [{ id: "note", label: "Note", what: "A page of words", text: notePage }, { id: "photos", label: "Photos", what: "A page with several photos", text: "type: photos" }],
  addPart: addPage,
  message(ctx, r, fit) {
    const page = ctx.block.pages[ctx.part], broken = r.missing.filter((n) => ctx.files["?" + n]), gone = r.missing.filter((n) => n && !broken.includes(n));
    if (page.typed && !TYPES[page.typed.toLowerCase()] && page.type !== page.typed.toLowerCase()) return `“type: ${page.typed}” isn’t a kind of page yet. There is ${Object.keys(TYPES).join(", ")}.`;
    if (broken.length) return `${broken.join(", ")} can’t be shown here. Save it as JPG, or MP4 for a film.`;
    if (gone.length) return `Can’t find ${gone.join(", ")}.`;
    if (r.cut) return "More words than this page can hold. Move some to a note page.";
    if (fit && !fit.fits) return "Too much text for one page. Add a line with only --- to split it.";
    if (!ctx.block.closed) return "Close the post with a line that says only :::.";
    return "";
  },
  groups(ctx) {
    const { block, part, look } = ctx, page = block.pages[part], framed = !!TYPES[page.type].framed, note = page.type === "note", cat = matchKind(page.kind && framed ? page.kind : block.kind, look.cats);
    const line = (key) => (value) => ({ note: (l, b) => editBlock(l, b, { key, value }, part) }), odd = (framed && page.kind) || block.kind;
    const media = page.images.map((n) => ctx.files[n]).filter(Boolean), colored = part && page.background ? part : 0, own = page.background || block.background, S = lookForPost(look.S, { type: page.type, background: own });
    const items = [
      { id: "type", kind: "cards", label: "This page is", value: page.type, options: typeCards(ctx, page), set: line("type") },
      { id: "files", kind: "files", label: "", button: note ? "Add a photo" : page.type === "photos" ? "Add photos" : page.images.length ? "Another photo or film" : "Choose a photo or film", kinds: PICTURES, many: !note, names: page.images, said: page.images.join(", "), set: (names) => ({ note: (l, b) => placeFiles(l, b, part, names) }) },
    ];
    if (framed || !part) items.push({ id: "label", kind: "choice", label: "Label", value: cat || (odd ? "=" : ""), options: [["", "Choose a label"], ...Object.entries(look.cats).map(([k, c]) => [k, c.label]), ...(odd && !cat ? [["=", odd]] : [])], set: (k) => (k === "=" ? null : { note: (l, b) => editBlock(l, b, { label: look.cats[k]?.label || "" }, framed ? part : 0) }) });
    if (!note) items.push({ id: "credit", kind: "words", label: "Credit or handle", hint: "@friend.handle", value: page.credit, set: line("credit") }, { id: "caption", kind: "words", label: "Small words", hint: "a few words, or many", value: page.caption, set: line("caption") });
    items.push({ id: "write", kind: "tip", text: note ? "Write its words in the note, under the type line. Markdown works." : "Anything you write under these lines in the note shows on the page too." });
    const adds = [];
    if (framed) adds.push({ id: "fade", kind: "add", label: "Fade the label away", what: "It melts off, the whole photo shows, then it comes back. Saves as a film that loops cleanly.", line: "fade: label", on: page.fade === "label", set: (on) => line("fade")(on ? "label" : ""), items: [["show", "Label stays", .5, 8], ["away", "Label is away", .5, 12]].map(([k, t, min, max]) => ({ id: "fade-" + k, kind: "dial", label: t, value: look.S.fade[k], min, max, step: .5, unit: " s", set: (v) => ({ look: (l) => { l.S.fade[k] = v; } }) })) });
    if (!note && !(media.length && media.every((m) => m.video || m.gif))) adds.push({ id: "zoom", kind: "add", label: "Zoom the photo slowly", what: "The frame and the words stay still. Saves as a film.", line: `zoom: ${page.zoom && page.zoom !== "none" ? page.zoom : "in"}`, on: !!page.zoom && page.zoom !== "none", set: (on) => line("zoom")(on ? "in" : ""), items: [
      { id: "zoom-how", kind: "chips", label: "", options: [["in", "In"], ["out", "Out"], ["in and out", "In and out, loops"]], value: page.zoom, set: line("zoom") },
      { id: "zoom-take", kind: "dial", label: "Takes", value: look.S.zoom.take, min: 2, max: 20, step: .5, unit: " s", set: (v) => ({ look: (l) => { l.S.zoom.take = v; } }) },
      { id: "zoom-far", kind: "dial", label: "How far", value: look.S.zoom.far, min: 4, max: 60, step: 1, unit: "%", set: (v) => ({ look: (l) => { l.S.zoom.far = v; } }) }] });
    adds.push({ id: "own", kind: "add", label: "A background just for this post", what: "The other posts keep the usual one. The photo’s colors still drift in.", line: `background: ${own || "sky"}`, on: !!own, set: (on) => ({ note: (l, b) => editBlock(l, b, { key: "background", value: on ? "sky" : "" }, colored) }), items: [{ id: "own-color", kind: "swatches", label: "", options: swatches, value: backgroundHex(own) === "photo" ? "photo" : wordOf(backgroundHex(own)), shown: matHex(S, accentFor(lead(ctx), S, null)), set: (value) => ({ note: (l, b) => editBlock(l, b, { key: "background", value: wordOf(value) }, colored) }) }] });
    adds.push({ id: "sound", kind: "files", label: "Sound: plays with this page, and saves as a film", button: page.sound ? "Another sound" : "Add a sound", kinds: SOUNDS, play: true, names: page.sound ? [page.sound] : [], said: page.sound || "", set: ([name]) => line("sound")(`[[${name}]]`), clear: () => line("sound")("") });
    adds.push({ id: "film", kind: "tip", text: media.some((m) => m.video) ? (page.sound ? "Saves as a film. Your sound plays instead of the clip’s own." : "Saves as a film, with the clip’s own sound. (The preview here is silent.)") : media.some((m) => m.gif) ? "This page moves, so it saves as a film." : "A film or a GIF works wherever a photo does." });
    return [
      { id: "page", title: `Page ${part + 1} of ${block.pages.length}`, open: true, items: [...items, ...(block.pages.length > 1 ? [{ id: "drop", kind: "button", quiet: true, label: "Take this page away", set: () => ({ note: (l, b) => removePage(l, b, part), part: Math.max(0, part - 1) }) }] : [])] },
      { id: "adds", title: "Things you can add", open: true, items: adds },
      ...lookGroups(ctx, page, fonts),
      { id: "guide", title: "How it’s written", open: false, items: [{ id: "lines", kind: "lines", rows: GUIDE }] },
    ];
  },
});
