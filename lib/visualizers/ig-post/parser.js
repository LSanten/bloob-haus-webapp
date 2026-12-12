/* ig-post parser: markdown in, posts out. Pure, no DOM. */

import { backgroundHex, esc, typeWord } from "./looks.js";

/* ---------- the note: ::: ig-post blocks, several per note (pure) ---------- */
export function stripComments(s) { return String(s ?? "").replace(/%%[\s\S]*?(?:%%|$)/g, (m) => m.replace(/[^\n]/g, "")); }
export function parsePostBlocks(text) {
  const posts = []; let cur = null;
  /* start and end are line numbers in the note (the opener and the closer), closed says whether the closer is there */
  const close = (end, closed) => { if (cur) posts.push({ ...readPostBlock(cur.lines, cur.start + 1), start: cur.start, end, closed }); cur = null; };
  const all = stripComments(text).split(/\r?\n/);
  for (let i = 0; i < all.length; i++) {
    const line = all[i];
    const t = line.trim(), open = t.match(/^:::\s*ig-(?:post|image)\b\s*(.*)$/i);
    if (open) { close(i - 1, false); cur = { start: i, lines: [] }; continue; }        /* a new opener also ends a block whose ::: was forgotten */
    if (!cur) continue;
    if (/^:::$/.test(t)) { close(i, true); continue; }
    cur.lines.push(line);
  }
  close(all.length - 1, false);
  return posts;
}
const FACT_LINE = /^(type|credit|caption|background|fade|zoom|sound)\s*:(?!\/\/)\s*(.*)$/i;
/* [[file]], ![[file]], [text](file) or ![text](file), alone on a line -> the file's name */
export function imageName(line) {
  const m = line.trim().match(/^!?\[\[([^\]|#]+)[^\]]*\]\]$/) || line.trim().match(/^!?\[[^\]]*\]\(<?([^)>]+)>?\)$/);
  if (!m) return "";
  let f = m[1].trim(); try { f = decodeURIComponent(f); } catch (e) { /* a lone % is just a % */ }
  return /\.(png|jpe?g|webp|gif|avif|heic|heif|tiff?|bmp|svg|mp4|mov|m4v|webm)$/i.test(f) || /^!?\[\[/.test(line.trim()) ? f.split("/").pop() : "";
}
/* sound: [[song.mp3]], or just song.mp3 */
export function soundName(v) { return String(v).trim().replace(/^!?\[\[([^\]|#]+).*$/, "$1").replace(/^!?\[[^\]]*\]\(<?([^)>]+)>?\)$/, "$1").trim().split("/").pop(); }
/* `type:`, `background:`, `fade:` and `zoom:` only take known words, so those lines count anywhere on a page. Free text (credit, caption) counts only above the words. */
export function wordFact(line) {
  const m = line.trim().match(/^(type|background|fade|zoom)\s*:\s*(.+)$/i); if (!m) return null;
  const key = m[1].toLowerCase(), value = m[2].trim();
  return (key === "type" ? typeWord(value) : key === "fade" ? /^(label|none)$/i.test(value) : key === "zoom" ? /^(in|out|in and out|none)$/i.test(value) : backgroundHex(value)) ? { key, value } : null;
}
/* One page: its facts, its photos, its words. `type:` says what it is; without it, the page's own content does. */
export function readPage(lines, first = false) {
  const page = { type: "", typed: "", kind: "", images: [], credit: "", caption: "", background: "", fade: "", zoom: "", sound: "", text: "" };
  lines = lines.filter((l) => { const f = wordFact(l), k = f && (f.key === "type" ? "typed" : f.key); if (f && !page[k]) page[k] = f.key === "fade" || f.key === "zoom" ? f.value.toLowerCase() : f.value; return !f; });
  const facts = (t) => { const m = t.match(FACT_LINE); if (!m) return false; const k = m[1].toLowerCase(); const key = k === "type" ? "typed" : k; page[key] = page[key] || (key === "sound" ? soundName(m[2]) : m[2].trim()); return true; };
  /* facts sit at the top of a page, so a sentence like "caption: ..." further down a note stays a sentence */
  let i = 0; while (i < lines.length && (!lines[i].trim() || facts(lines[i].trim()))) i++;
  const rest = lines.slice(i), known = typeWord(page.typed), links = rest.filter((l) => imageName(l));
  const onlyPhotos = links.length > 0 && rest.every((l) => !l.trim() || imageName(l) || FACT_LINE.test(l.trim()));
  page.type = known || (first ? (links.length || !rest.some((l) => l.trim() && !/^#{1,6}(\s|$)/.test(l.trim()) && !FACT_LINE.test(l.trim())) ? "below" : "note") : onlyPhotos ? "photos" : "note");
  if (page.type === "note" && !first) { page.images = links.map(imageName); page.text = rest.join("\n").trim(); return page; }
  const words = [];
  for (const l of rest) {
    const t = l.trim(), h = t.match(/^#{1,6}\s+(.+)$/), img = imageName(l);
    if (!page.kind && h && !(page.type === "note" && words.some((w) => w.trim()))) page.kind = h[1].trim();
    else if (img) { page.images.push(img); words.push(l); }
    else if (!words.some((w) => w.trim() && !imageName(w)) && facts(t)) continue;
    else words.push(l);
  }
  page.text = words.join("\n").trim();
  return page;
}
export function splitPages(lines) {
  const parts = [{ from: 0, lines: [] }];
  lines.forEach((l, i) => { if (/^\s*-{3,}\s*$/.test(l)) parts.push({ from: i + 1, lines: [] }); else parts[parts.length - 1].lines.push(l); });
  return parts;
}
/* `at` is the note line the block's inside starts on, so each page knows its own lines: from (its first) to (one past its last) */
export function readPostBlock(lines, at = 0) {
  const parts = splitPages(lines).filter((p, i) => !i || p.lines.some((l) => l.trim()));
  const pages = parts.map((p, i) => ({ ...readPage(p.lines, !i), from: at + p.from, to: at + p.from + p.lines.length }));
  return { kind: pages[0].kind, background: pages[0].background, pages };
}
export function matchKind(kind, cats) {
  const k = String(kind || "").trim().toLowerCase();
  if (!k) return "";
  for (const [key, c] of Object.entries(cats)) if (k === key || k === String(c.label).trim().toLowerCase()) return key;
  if (k.length >= 4) for (const [key, c] of Object.entries(cats)) { const l = String(c.label).toLowerCase(); if (l.includes(k) || k.includes(l)) return key; }
  return "";
}

/* a small Markdown reader for the text pages: headings, paragraphs, lists, quotes, bold, italic, highlight, links */
export function mdInline(s) {
  const codes = [];
  let h = esc(s).replace(/`([^`]+)`/g, (m, a) => { codes.push(a); return `\u0000${codes.length - 1}\u0000`; });
  h = h.replace(/!\[\[[^\]]*\]\]/g, "").replace(/!\[[^\]]*\]\([^)]*\)/g, "");
  h = h.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "<u>$2</u>").replace(/\[\[([^\]]+)\]\]/g, (m, a) => `<u>${a.replace(/#.*$/, "")}</u>`);
  h = h.replace(/\[([^\]]+)\]\([^)]*\)/g, "<u>$1</u>");
  h = h.replace(/\*\*(.+?)\*\*|__(.+?)__/g, (m, a, b) => `<strong>${a ?? b}</strong>`);
  h = h.replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\*)/g, "$1<em>$2</em>").replace(/(^|[^\w])_(?!\s)(.+?)_(?!\w)/g, "$1<em>$2</em>");
  h = h.replace(/==(.+?)==/g, "<mark>$1</mark>").replace(/~~(.+?)~~/g, "<s>$1</s>");
  return h.replace(/\u0000(\d+)\u0000/g, (m, i) => `<code>${codes[i]}</code>`);
}
export function mdBlocks(md) {
  const out = []; let para = [], pk = "p", list = null;
  const flushP = () => { if (para.length) out.push({ t: pk, h: para.map(mdInline).join("<br>"), len: para.join(" ").length, lines: para.length }); para = []; };
  const flushL = () => { if (list) out.push(list); list = null; };
  for (const raw of String(md).split(/\r?\n/)) {
    const l = raw.replace(/\s+$/, ""); let m;
    if (!l.trim()) { flushP(); flushL(); continue; }
    if ((m = imageName(l))) { flushP(); flushL(); out.push({ t: "img", name: m }); continue; }
    if ((m = l.match(/^\s*(#{1,6})\s+(.*)$/))) { flushP(); flushL(); out.push({ t: "h", n: m[1].length, h: mdInline(m[2]), len: m[2].length, lines: 1 }); continue; }
    if ((m = l.match(/^\s*>\s?(.*)$/))) { flushL(); if (pk !== "q") flushP(); pk = "q"; para.push(m[1].replace(/^\[![\w-]+\][+-]?\s*/, "")); continue; }
    if ((m = l.match(/^(\s*)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/))) {
      flushP(); const ord = /\d/.test(m[2]);
      if (!list || list.ord !== ord) { flushL(); list = { t: "list", ord, items: [] }; }
      list.items.push({ sub: m[1].replace(/\t/g, "  ").length >= 2, check: m[3], h: mdInline(m[4]), len: m[4].length }); continue;
    }
    flushL(); if (pk !== "p") flushP(); pk = "p"; para.push(l.trim());
  }
  flushP(); flushL();
  return out;
}
