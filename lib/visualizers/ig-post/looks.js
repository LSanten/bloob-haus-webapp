/* ig-post: every look and dial, and a look as plain text. No DOM. */

/* ---------- settings: presets from the five directions ---------- */
export const BASE = {
  space: "white",
  mat: { margin: 64, color: "white", grain: 7, custom: "#a9c6de", wash: 0 },
  sheet: { on: false, width: 34, words: "bottom", bar: 34, overlap: 0, span: 100, radius: 0 },
  /* the other picture pages keep their own sizes, so a dial turned on one leaves the rest alone */
  side: { width: 30, bar: 168, overlap: 0, span: 100 },
  below: { width: 34, bar: 270, overlap: 0, span: 100 },
  full: { width: 66, bar: 66, overlap: 290, span: 100 },
  photo: { radius: 0, outline: 0, outlineColor: "#17151c", halo: 0, haloColor: "warm", smear: 0, smearBlur: 6 },
  corners: 0,
  card: { anchor: "float", overhang: 36, drop: 36, width: 680, padding: 34, fill: "white", opacity: 56, blur: 22, grain: 14,
          border: 0, borderColor: "#17151c", line: 7, lineColor: "category", radius: 0, shadow: 0 },
  label: { font: "sans", size: 86, caps: true, align: "left" },
  handle: { style: "plain", font: "sans", size: 32, color: "ink" },
  caption: { font: "sans", size: 26 },
  page2: { font: "serif" },
  tint: 80,
  accent: { source: "photo", strength: 60, fallback: "#7b6fd6" },
  /* seconds: the label stays, fades, is away, and fades back in, so the film loops without a jump */
  fade: { show: 2, take: .8, away: 3 },
  /* a photo that slowly zooms: how long one zoom takes (seconds), and how much larger it gets */
  zoom: { take: 6, far: 18 },
};
export const clone = (o) => JSON.parse(JSON.stringify(o));
export function merge(base, over) { const out = clone(base); for (const [k, v] of Object.entries(over)) out[k] = (v && typeof v === "object" && !Array.isArray(v)) ? { ...out[k], ...v } : v; return out; }
export const PRESETS = {
  a: { name: "Mat", s: merge(BASE, { mat: { grain: 0 }, card: { fill: "white", opacity: 100, blur: 0, grain: 0, border: 5, line: 0 } }) },
  b: { name: "Soft corners", s: merge(BASE, { mat: { grain: 0 }, photo: { radius: 46 }, corners: 120, card: { fill: "white", opacity: 100, blur: 0, grain: 0, line: 0, radius: 34, shadow: 40 }, handle: { color: "category" } }) },
  c: { name: "Post office", s: merge(BASE, { mat: { margin: 72, color: "paper", grain: 17 }, photo: { outline: 3, outlineColor: "#b08d3a", halo: 70 },
       card: { fill: "paper", opacity: 100, blur: 0, grain: 0, border: 3, borderColor: "#b08d3a", line: 0, radius: 16 },
       label: { font: "italic", size: 98, caps: false }, handle: { style: "spaced", font: "mono", size: 27 }, caption: { font: "serif", size: 30 } }) },
  d: { name: "Glassine", s: merge(BASE, { card: { anchor: "right" } }) },
  e: { name: "Color mat", s: merge(BASE, { mat: { color: "category", grain: 20 }, card: { fill: "category", opacity: 100, blur: 0, grain: 0, line: 0, padding: 26 },
       label: { size: 90, align: "right" }, handle: { style: "pill", size: 28 } }) },
  f: { name: "Ethereal", s: merge(BASE, { tint: 80, mat: { margin: 72, grain: 7 }, photo: { halo: 30, haloColor: "category" },
       card: { anchor: "right", opacity: 46, blur: 26, grain: 12, line: 3 }, label: { font: "martian", size: 72, caps: false },
       handle: { style: "spaced", font: "mono", size: 22 }, caption: { font: "serif", size: 26 } }) },
  g: { name: "Night", s: merge(BASE, { mat: { color: "black", grain: 10, margin: 96 }, photo: { halo: 55, haloColor: "photo" },
       card: { anchor: "right", fill: "black", opacity: 42, blur: 24, grain: 10, line: 3, lineColor: "photo" }, label: { font: "martian", size: 72, caps: false },
       handle: { style: "spaced", font: "mono", size: 22 }, caption: { font: "serif", size: 26 } }) },
};
/* What a page can be: the word after `type:` in the note. New kinds of page go here.
   framed = a photo with its words on the sheet; below is the usual page (the first, when a page has no type:), the others move the words somewhere else. */
export const TYPES = {
  below:  { name: "Below", framed: true, space: "white", words: "bottom" },
  main:   { name: "Main", framed: true },
  side:   { name: "Side", framed: true, space: "white", words: "side" },
  full:   { name: "Full photo", framed: true, space: "bleed", words: "bottom" },
  note:   { name: "Note" },
  photos: { name: "Photos" },
};
export const TYPE_WORDS = { photo: "photos", image: "photos", images: "photos", text: "note", notes: "note" };
export function typeWord(v) { const t = String(v || "").trim().toLowerCase(), k = TYPE_WORDS[t] || t; return Object.hasOwn(TYPES, k) ? k : ""; }
PRESETS.h = { name: "One sheet", s: merge(BASE, { mat: { margin: 56, color: "category", grain: 16, wash: 45 }, sheet: { on: true, width: 34, words: "bottom", bar: 34, overlap: 304, span: 76 },
  card: { fill: "paper", opacity: 58, blur: 26, grain: 30, line: 0, lineColor: "photo" }, label: { font: "major", size: 92 }, handle: { size: 34 }, caption: { size: 28 }, accent: { strength: 25 } }) };
PRESETS.o = { name: "Yours, Nov 28", s: merge(BASE, { mat: { margin: 118, color: "black" }, photo: { halo: 42, haloColor: "warm" },
  card: { anchor: "right", blur: 18, drop: 200, fill: "paper", grain: 40, overhang: 244, padding: 35, width: 776 }, label: { font: "major", size: 75 } }) };
export const BACKS = [["#ffffff", "White"], ["#f3ecda", "Bone"], ["#a9c6de", "Sky"], ["#c9b8ee", "Lilac"], ["#f2b5c6", "Pink"], ["#f4cf58", "Butter"], ["#e5502f", "Tomato"], ["#7c8650", "Moss"], ["#2a46bd", "Cobalt"], ["#4a1f2e", "Plum"], ["#121014", "Black"]];
export const CATS0 = {
  friends:  { label: "Art from my friends", color: "#7b3fe4" },
  photo:    { label: "My photography",      color: "#5a5df0" },
  myself:   { label: "About myself",        color: "#ff4f9a" },
  thoughts: { label: "My thoughts",         color: "#3d97ee" },
  made:     { label: "My recent creations", color: "#f4c430" },
};
/* label fonts: the easy ones first, then the playful ones (play: true) */
export const FONTS = {
  sans:   { name: "Instrument Sans", fam: "var(--sans)", w: 700, it: false, k: .7 },
  brico:  { name: "Bricolage Grotesque", fam: "'Bricolage Grotesque', var(--sans)", w: 800, it: false, k: .56 },
  famil:  { name: "Familjen Grotesk", fam: "'Familjen Grotesk', var(--sans)", w: 700, it: false, k: .56, kc: .66 },
  gaba:   { name: "Gabarito", fam: "'Gabarito', var(--sans)", w: 700, it: false, k: .56, kc: .66 },
  space:  { name: "Space Mono", fam: "'Space Mono', var(--mono)", w: 700, it: false, k: .62, kc: .62 },
  mono:   { name: "IBM Plex Mono", fam: "var(--mono)", w: 500, it: false, k: .62 },
  serif:  { name: "Newsreader", fam: "var(--serif)", w: 600, it: false, k: .52 },
  iserif: { name: "Instrument Serif", fam: "'Instrument Serif', var(--serif)", w: 400, it: false, k: .46, kc: .6 },
  italic: { name: "Newsreader italic", fam: "var(--serif)", w: 500, it: true, k: .48 },
  major:  { name: "Major Mono Display", fam: "'Major Mono Display', var(--mono)", w: 400, it: false, k: .66, kc: .66, play: true },
  martian:{ name: "Martian Mono", fam: "'Martian Mono', var(--mono)", w: 400, it: false, k: .72, kc: .74, fv: "'wdth' 112.5", play: true },
  doto:   { name: "Doto", fam: "'Doto', var(--mono)", w: 700, it: false, k: .62, kc: .64, play: true },
  bagel:  { name: "Bagel Fat One", fam: "'Bagel Fat One', var(--sans)", w: 400, it: false, k: .66, kc: .76, play: true },
  shrik:  { name: "Shrikhand", fam: "'Shrikhand', var(--serif)", w: 400, it: false, k: .6, kc: .7, play: true },
  fraun:  { name: "Fraunces soft", fam: "'Fraunces', var(--serif)", w: 700, it: false, k: .56, kc: .66, fv: "'SOFT' 100, 'WONK' 1, 'opsz' 144", play: true },
  unbound:{ name: "Unbounded", fam: "'Unbounded', var(--sans)", w: 800, it: false, k: .82, kc: .92, play: true },
  syne:   { name: "Syne", fam: "'Syne', var(--sans)", w: 800, it: false, k: .62, kc: .72, play: true },
  puddle: { name: "Rubik Puddles", fam: "'Rubik Puddles', var(--sans)", w: 400, it: false, k: .7, kc: .8, play: true },
  sync:   { name: "Syncopate", fam: "'Syncopate', var(--sans)", w: 700, it: false, k: .9, kc: .9, play: true },
  michroma:{ name: "Michroma", fam: "'Michroma', var(--sans)", w: 400, it: false, k: .86, kc: .9, play: true },
};
export const SMALL = { sans: "var(--sans)", serif: "var(--serif)", mono: "var(--mono)" };

/* control schema: [path, type, label, options] */
export const SCHEMA = [
  { title: "The look", open: true, only: "sheet", items: [
    ["mat.color", "swatch", "Background"],
    ["mat.wash", "range", "Photo’s colors drifting into the background", [0, 100, 1, "%"]],
    ["mat.margin", "range", "Background around the card", [0, 220, 2]],
    ["card.fill", "seg", "Border and card color", [["white", "White"], ["paper", "Paper"], ["category", "From the photo"], ["black", "Black"]]],
    ["card.opacity", "range", "See-through (0) to solid (100)", [0, 100, 1, "%"]],
    ["card.grain", "range", "Grain on the border and card", [0, 60, 1, "%"]],
    ["mat.grain", "range", "Grain on the background", [0, 60, 1, "%"]],
    ["sheet.width", "range", "Border width", [0, 120, 1]],
    ["sheet.overlap", "range", "Card reaches over the photo", [0, 480, 2]],
  ] },
  { title: "The label", open: true, items: [
    ["label.font", "fonts", "Font"],
    ["label.size", "range", "Size (shrinks to fit long words)", [40, 160, 1]],
    ["label.caps", "seg", "Case", [[true, "CAPS"], [false, "As written"]]],
    ["label.align", "seg", "Align", [["left", "Left"], ["right", "Right"]]],
  ] },
  { title: "Fine tuning", open: false, only: "sheet", items: [
    ["sheet.bar", "range", "Card room outside the photo", [0, 360, 2]],
    ["sheet.span", "range", "Card width", [40, 100, 1, "%"]],
    ["sheet.radius", "range", "Outer corners", [0, 120, 1]],
    ["photo.radius", "range", "Photo corners", [0, 120, 1]],
    ["card.blur", "range", "Frost (blur behind the card)", [0, 40, 1]],
    ["card.shadow", "range", "Shadow", [0, 100, 1, "%"]],
    ["accent.strength", "range", "Strength of the color taken from the photo", [0, 100, 1, "%"]],
    ["accent.fallback", "color", "Color when a photo is too neutral"],
  ] },
  { title: "Small words and timing", open: false, items: [
    ["handle.style", "seg", "Credit style", [["plain", "Plain"], ["pill", "Pill"], ["spaced", "Spaced caps"]]],
    ["handle.font", "seg", "Credit font", [["sans", "Sans"], ["mono", "Mono"], ["serif", "Serif"]]],
    ["handle.size", "range", "Credit size", [18, 60, 1]],
    ["handle.color", "seg", "Credit color", [["ink", "Text color"], ["category", "Label color"]]],
    ["caption.font", "seg", "Caption font", [["sans", "Sans"], ["serif", "Serif"], ["mono", "Mono"]]],
    ["caption.size", "range", "Caption size", [16, 48, 1]],
    ["page2.font", "seg", "Font on note pages", [["serif", "Newsreader"], ["sans", "Instrument Sans"]]],
    ["fade.show", "range", "Fading label: stays for", [.5, 8, .5, " s"]],
    ["fade.away", "range", "Fading label: is away for", [.5, 12, .5, " s"]],
    ["fade.take", "range", "Fading label: takes to fade", [.2, 3, .1, " s"]],
    ["zoom.take", "range", "Slow zoom: takes", [2, 20, .5, " s"]],
    ["zoom.far", "range", "Slow zoom: how far", [4, 60, 1, "%"]],
  ] },
  { title: "Saved looks and older starts", open: false, start: true, items: [ ["preset", "preset", "A starting look; then change anything below"] ] },
  { title: "First version: frame", open: false, only: "float", items: [
    ["space", "seg", "Photo", [["white", "White space"], ["bleed", "Full bleed"]]],
    ["accent.source", "seg", "Accent color", [["photo", "From each photo"], ["label", "Per label"]]],
    ["accent.strength", "range", "Photo color strength", [0, 100, 1, "%"]],
    ["accent.fallback", "color", "Color when a photo is too neutral"],
    ["mat.margin", "range", "Mat width", [0, 220, 2]],
    ["mat.color", "seg", "Mat color", [["white", "White"], ["paper", "Paper"], ["category", "Label color"], ["black", "Black"], ["custom", "Swatch"]]],
    ["mat.grain", "range", "Grain on the mat", [0, 40, 1, "%"]],
    ["photo.radius", "range", "Photo corners", [0, 120, 1]],
    ["photo.outline", "range", "Line around the photo", [0, 12, 1]],
    ["photo.halo", "range", "Glow around the photo (follows the shape of a cut-out PNG)", [0, 100, 1, "%"]],
    ["photo.haloColor", "seg", "Glow color", [["photo", "From the photo"], ["warm", "Warm"], ["white", "White"], ["category", "Label color"]]],
    ["photo.smear", "range", "Smear the photo’s edges outward", [0, 320, 2]],
    ["photo.smearBlur", "range", "Smear softness", [0, 30, 1]],
    ["corners", "range", "Label color in the outer corners", [0, 220, 2]],
    ["tint", "range", "Soften the label colors toward white (per-label colors only)", [0, 95, 1, "%"]],
  ] },
  { title: "First version: card", open: false, only: "float", items: [
    ["card.anchor", "seg", "Position", [["float", "Floats"], ["right", "To the right edge"], ["bottom", "To the bottom"], ["both", "Both"]]],
    ["card.overhang", "range", "Hangs past the photo", [-300, 300, 2]],
    ["card.drop", "range", "Drops below the photo", [-500, 200, 2]],
    ["card.width", "range", "Widest", [360, 1000, 4]],
    ["card.padding", "range", "Padding", [10, 80, 1]],
    ["card.fill", "seg", "Fill", [["white", "White"], ["paper", "Paper"], ["category", "Label color"], ["black", "Black"]]],
    ["card.opacity", "range", "Opacity", [0, 100, 1, "%"]],
    ["card.blur", "range", "Blur behind the card", [0, 40, 1]],
    ["card.grain", "range", "Grain on the card", [0, 40, 1, "%"]],
    ["card.border", "range", "Outline", [0, 12, 1]],
    ["card.line", "range", "Top line", [0, 24, 1]],
    ["card.lineColor", "seg", "Top line color", [["category", "Label color"], ["photo", "From the photo"], ["ink", "Text color"]]],
    ["card.radius", "range", "Card corners", [0, 80, 1]],
    ["card.shadow", "range", "Shadow", [0, 100, 1, "%"]],
  ] },
];

export const getP = (o, p) => p.split(".").reduce((a, k) => a?.[k], o);
export function setP(o, p, v) { const ks = p.split("."), last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; }

export const PRESET_SLUG = { a: "mat", b: "soft-corners", c: "post-office", d: "glassine", e: "color-mat", f: "ethereal", g: "night", h: "one-sheet", o: "nov-28" };
export function flat(o, pre, out) { for (const [k, v] of Object.entries(o)) { const p = pre ? pre + "." + k : k; if (v && typeof v === "object") flat(v, p, out); else out.push([p, v]); } return out; }
export function yval(v) { return typeof v === "string" && (v === "" || /[:#'"]|^\s|\s$|^(true|false|-?[\d.]+)$/.test(v)) ? JSON.stringify(v) : String(v); }
export function parseVal(raw) {
  let v = raw.trim();
  if (v.startsWith('"')) { const end = v.indexOf('"', 1); try { return JSON.parse(v.slice(0, end + 1)); } catch (e) { return v.slice(1, end); } }
  if (v.startsWith("'")) return v.slice(1, v.indexOf("'", 1));
  v = v.replace(/\s+#.*$/, "");
  if (v === "true") return true; if (v === "false") return false;
  if (v !== "" && !isNaN(Number(v))) return Number(v);
  return v;
}
/* a look as flat text lines, and back: one line per setting, so a person can edit it in Obsidian's properties */
export function lookLines(S, CATS, start) {
  const lines = [`start: ${PRESET_SLUG[start] || start}`];
  for (const [p, v] of flat(S, "", [])) lines.push(`${p}: ${yval(v)}`);
  for (const [k, c] of Object.entries(CATS)) { lines.push(`labels.${k}: ${yval(c.label)}`); lines.push(`colors.${k}: ${yval(c.color)}`); }
  return lines;
}
/* changes S and CATS in place; unknown or mistyped lines are skipped */
export function applyLookText(text, S, CATS) {
  let n = 0, start = null; const slugs = Object.fromEntries(Object.entries(PRESET_SLUG).map(([k, s]) => [s, k]));
  for (const line of String(text).split(/\r?\n/)) {
    const t = line.trim(); if (!t || t === "---" || t.startsWith("#")) continue;
    const i = t.indexOf(":"); if (i < 1) continue;
    const key = t.slice(0, i).trim(), val = parseVal(t.slice(i + 1));
    if (key === "start") { if (slugs[val]) { start = slugs[val]; n++; } continue; }
    const m = key.match(/^(labels|colors)\.(\w+)$/);
    if (m) { if (CATS[m[2]]) { if (m[1] === "labels") { CATS[m[2]].label = String(val); n++; } else if (/^#[0-9a-f]{6}$/i.test(val)) { CATS[m[2]].color = val; n++; } } continue; }
    const cur = getP(BASE, key);
    if (cur === undefined || (cur && typeof cur === "object") || typeof cur !== typeof val) continue;
    /* a look file can come from anyone: a word goes into the page's styles, so only a color or a plain word gets in */
    if (typeof val === "string" && !/^#[0-9a-f]{6}$/i.test(val) && !/^[a-z][a-z0-9 -]{0,30}$/i.test(val)) continue;
    setP(S, key, val); n++;
  }
  return { n, start };
}
/* the usual look, bent for one kind of page */
export function frameLook(look, type) {
  const t = TYPES[type];
  if (!t || !t.framed || !t.words) return clone(look);
  const s = clone(look.sheet.on ? look : PRESETS.h.s);
  s.space = t.space; s.sheet.words = t.words; Object.assign(s.sheet, look[type] || BASE[type]);
  return s;
}
/* which setting a size dial turns while a page of this type is open */
export function dialPath(path, type) { const m = path.match(/^sheet\.(width|bar|overlap|span)$/); return m && TYPES[type]?.words ? `${type}.${m[1]}` : path; }
export function backgroundWord(s) { if (s.mat.color === "category") return "photo"; const hex = s.mat.color === "custom" ? s.mat.custom : s.mat.color === "black" ? "#121014" : s.mat.color === "paper" ? "#f3ecda" : "#ffffff"; const b = BACKS.find(([h]) => h === hex); return b ? b[1].toLowerCase() : hex; }
/* a background word or #hex -> its color; "" when it is neither */
export function backgroundHex(v) { const b = String(v || "").trim().toLowerCase(), named = BACKS.find(([, n]) => n.toLowerCase() === b); return b === "photo" ? b : named ? named[0] : /^#[0-9a-f]{6}$/.test(b) ? b : ""; }
/* one post may differ from the usual look with a `background:` line, one page with a `type:` line */
export function lookForPost(look, { type = "main", background = "" } = {}) {
  const s = frameLook(look, type), hex = backgroundHex(background);
  if (hex === "photo") s.mat.color = "category";
  else if (hex) { s.mat.color = "custom"; s.mat.custom = hex; }
  return s;
}
export function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
