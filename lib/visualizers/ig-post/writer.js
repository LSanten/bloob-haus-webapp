/* ig-post writer: one change to a block, written the way a person would type it. Pure: note lines in, note lines out. */

import { imageName, parsePostBlocks, stripComments, wordFact } from "./parser.js";
import { TYPES } from "./looks.js";

const FACT = /^\s*(type|credit|caption|background|fade|zoom|sound)\s*:(?!\/\/)\s*(.*)$/i;
/* change = { label } | { image } | { addImage } | { key, value }, on one page (0 is the first). `post` comes from parsePostBlocks on these same lines. An empty value takes the line away. */
export function editBlock(lines, post, change, page = 0) {
  const out = lines.slice(), h = post.pages[page];
  if (!h) return out;
  /* look through the note with its %% comments %% blanked, so nothing inside one is ever changed */
  const seen = stripComments(lines.join("\n")).split("\n");
  const find = (test, to = h.to) => { for (let i = h.from; i < to; i++) if (test(seen[i])) return i; return -1; };
  const title = find((l) => /^\s*#{1,6}(\s|$)/.test(l)), image = find((l) => !!imageName(l));
  if (change.label !== undefined) {
    if (title >= 0) out[title] = `## ${change.label}`;
    else { const type = find((l) => /^\s*type\s*:/i.test(l)); out.splice(type >= 0 ? type + 1 : h.from, 0, `## ${change.label}`); }
    return out;
  }
  /* pictures are written the way this post already writes them: [[name]] or ![[name]] */
  const link = (name) => { const all = seen.slice(post.start, post.end + 1).filter((l) => imageName(l)), like = image >= 0 ? seen[image] : all[0] || ""; return `${/^\s*!/.test(like) ? "!" : ""}[[${name}]]`; };
  if (change.image !== undefined) {
    const line = link(change.image);
    if (image >= 0) { out[image] = line; return out; }
    const type = find((l) => /^\s*type\s*:/i.test(l)), at = Math.max(title, type, h.from - 1) + 1;
    /* the starter keeps one empty line for the photo: use it up instead of pushing it down */
    out.splice(at, at + 1 < h.to && !out[at].trim() && FACT.test(seen[at + 1]) ? 1 : 0, line);
    return out;
  }
  if (change.addImage !== undefined) {
    const line = link(change.addImage); let at = h.from - 1;
    for (let i = h.from; i < h.to; i++) if (imageName(seen[i])) at = i;
    /* in a note a new picture goes below the words, elsewhere next to the other photos */
    if (h.type === "note") { at = h.to - 1; while (at >= h.from && !out[at].trim()) at--; out.splice(at + 1, 0, "", line); return out; }
    if (at < h.from) at = Math.max(title, find((l) => /^\s*type\s*:/i.test(l)), h.from - 1);
    out.splice(at + 1, 0, line);
    return out;
  }
  /* facts end where the words begin: a sentence further down that looks like a fact is left alone */
  const words = find((l) => l.trim() && !FACT.test(l) && !imageName(l) && !/^\s*#{1,6}(\s|$)/.test(l)), top = words >= 0 ? words : h.to;
  const said = find((l) => wordFact(l)?.key === change.key), at = said >= 0 ? said : find((l) => { const m = l.match(FACT); return !!m && m[1].toLowerCase() === change.key; }, top);
  if (at >= 0) { if (change.value) out[at] = `${change.key}: ${change.value}`; else out.splice(at, 1); return out; }
  if (!change.value) return out;
  const line = `${change.key}: ${change.value}`;
  if (change.key === "type") { out.splice(h.from, 0, line); return out; }
  let after = -1;
  for (let i = h.from; i < top; i++) if (FACT.test(seen[i]) && !/^\s*type\s*:/i.test(seen[i])) after = i;
  if (after < 0) after = Math.max(image < top ? image : -1, title < top ? title : -1, find((l) => /^\s*type\s*:/i.test(l), top), h.from - 1);
  out.splice(after + 1, 0, line);
  return out;
}

/* a new page at the end of the block */
export function addPage(lines, post, text) {
  const out = lines.slice(); let end = post.closed ? post.end : post.end + 1;
  while (end > post.start + 1 && !out[end - 1].trim()) { out.splice(end - 1, 1); end--; }
  out.splice(end, 0, "", "---", ...text.split("\n"));
  return out;
}
/* Puts chosen photos where they belong: a framed page takes the first and the rest go to a photos page, any other page takes them all. */
export function placeFiles(lines, post, page, names) {
  const again = (l) => parsePostBlocks(l.join("\n")).find((p) => p.start === post.start), add = (l, at, list) => list.reduce((a, n) => editBlock(a, again(a), { addImage: n }, at), l);
  if (!names.length) return lines.slice();
  if (!TYPES[post.pages[page].type].framed) return add(lines, page, names);
  const out = editBlock(lines, post, { image: names[0] }, page), rest = names.slice(1); if (!rest.length) return out;
  const free = again(out).pages.findIndex((p) => p.type === "photos" && !p.images.length);
  return free >= 0 ? add(out, free, rest) : addPage(out, again(out), photosPage(rest, out.slice(post.start, post.end + 1).some((l) => /^\s*!/.test(l) && imageName(l)) ? "!" : ""));
}
/* takes a page away, with the --- that set it apart. The only page stays. */
export function removePage(lines, post, page) {
  const out = lines.slice(), h = post.pages[page];
  if (!h || post.pages.length < 2) return out;
  if (page) { let from = h.from - 1; if (page === post.pages.length - 1) while (from > post.pages[page - 1].from && !out[from - 1].trim()) from--; out.splice(from, h.to - from); } else out.splice(h.from, h.to - h.from + 1);
  return out;
}
export const notePage = "type: note\n\n## A title (optional)\nWrite here.";
export const photosPage = (names, mark = "") => ["type: photos", ...names.map((n) => `${mark}[[${n}]]`)].join("\n");

/* the starter a person writes over */
export const starter = (label) => `::: ig-post\ntype: below\n## ${label}\n\ncredit: \ncaption: \n:::\n`;
