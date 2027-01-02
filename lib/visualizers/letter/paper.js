// @ts-check
/**
 * paper.js — the letter's open state: the sheet inside, and the rules for what may be written on
 * it. Pure: markdown in, HTML string out, so it runs the same on a server, in a browser and in the
 * visualizer editor. Its look is .bh-paper in styles.css beside this file.
 *
 * HOME: bloob-haus-webapp/lib/visualizers/letter/ (one home for drawing code, 2026-11-16). Born in
 * the post office as app/src/shapes/note/render.ts and NoteShape.tsx.
 *
 * The paper is plain: it holds only what the writer typed. Nothing is added from the envelope, no
 * greeting and no signature (Leon, 2026-09-21: the page must not claim the author signed off).
 *
 * What a letter refuses, for the reader's privacy: raw HTML is shown as text (one tag is not HTML here
 * but a mark: <u>words</u> underlines them, the way Obsidian writes it, 2026-12-10); an image becomes its
 * alt text, never a request (a remote image is a read receipt); javascript:, vbscript: and file:
 * links are not links (markdown-it's validateLink). Every link gets rel=noopener.
 */
import MarkdownIt from "markdown-it";

// breaks:true: a letter is not a document. People press Enter where they mean a new line, and a
// single newline must show as one. linkify:true: a pasted URL becomes a link.
const md = new MarkdownIt({ html: false, linkify: true, breaks: true });

// <u>words</u> → underlined: markdown has no mark of its own for it. Only a whole pair counts, it can
// carry nothing (no attributes), and what stands inside is markdown like everywhere else.
md.inline.ruler.before("emphasis", "underline", (state, silent) => {
  if (!state.src.startsWith("<u>", state.pos)) return false;
  const from = state.pos + 3, to = state.src.indexOf("</u>", from);
  if (to <= from || to + 4 > state.posMax) return false;
  if (!silent) {
    const max = state.posMax;
    state.push("underline_open", "u", 1);
    state.pos = from; state.posMax = to;
    state.md.inline.tokenize(state);
    state.posMax = max;
    state.push("underline_close", "u", -1);
  }
  state.pos = to + 4;
  return true;
});

// images → <span class="img-alt">alt</span>
md.renderer.rules.image = (tokens, idx, opts, env, self) => {
  const alt = self.renderInlineAsText(tokens[idx].children ?? [], opts, env);
  return `<span class="img-alt">${md.utils.escapeHtml(alt)}</span>`;
};

// links → rel="noopener"; a link to another host also opens a new tab and sends no referrer
// (ui-principles #15: a link that leaves this subdomain opens a new tab). Where the page is drawn
// is injected (`here`, a host), so the renderer stays pure (shapes.md, authoring convention #7).
const defaultLinkOpen =
  md.renderer.rules.link_open ?? ((tokens, idx, opts, _env, self) => self.renderToken(tokens, idx, opts));
md.renderer.rules.link_open = (tokens, idx, opts, env, self) => {
  const href = tokens[idx].attrGet("href") ?? "";
  if (leavesHost(href, env?.here)) {
    tokens[idx].attrSet("target", "_blank");
    tokens[idx].attrSet("rel", "noopener noreferrer");
  } else tokens[idx].attrSet("rel", "noopener");
  return defaultLinkOpen(tokens, idx, opts, env, self);
};

/**
 * A web address on another host than `here`; without `here`, every web address counts as elsewhere.
 * @param {string} href
 * @param {string | undefined} here
 * @returns {boolean}
 */
function leavesHost(href, here) {
  let url;
  try { url = new URL(href); } catch { return false; }   // relative: this site
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;   // mailto:, tel: hand over in place
  return !here || url.host !== here;
}

// ---- things that come with a letter (2027-01-01, a draft) ------------------------------------
//
// A link that stands alone on its line is a thing that lies there, not a sentence. What is kept of it, from
// the moment it was put in, are facts right under it, the way a picture has them (below):
//
//   [The lake at six](https://leons.bloob.haus/the-lake-at-six)
//   shape: marble
//   color: #d9a46c
//   picture: media/lake-96x96.jpg
//
// So it is drawn without asking its page: also when that page is gone, and nobody learns that it was looked
// at. A click goes there. The letter gives each thing a place and its name; the drawing is the thing's own,
// handed in by the host (shapes.md, "preserve"). One it can't draw is a slip with its name.
//
// Only for a host that asks for it (`things`): anywhere else such a line is the link it always was.

/**
 * @typedef {{ name: string, href: string, shape?: string, color?: string, picture?: string }} LetterThing
 * @typedef {{ draw?: (thing: LetterThing) => string, all?: boolean }} Things
 *   draw: a thing's own outside as safe HTML, or "" when this host can't draw it.
 *   all: in a pouch. Every link alone on its line is a thing, and it lies in the pouch, not on the paper.
 *     Else only one that says its shape is, and it lies on the paper where it was written.
 */
const ALONE = /^\[((?:[^\]\\]|\\.)+)\]\(<?(https?:\/\/[^\s<>]+?)>?(?:\s+"[^"]*")?\)$/i, BARE = /^<?(https?:\/\/[^\s<>]+)>?$/i;
/** @param {string} row @returns {LetterThing | null} */
function thingOf(row) {
  const m = ALONE.exec(row), bare = m ? null : BARE.exec(row), href = m ? m[2] : bare?.[1];
  if (!href || !md.validateLink(href)) return null;
  let host = href;
  try { const u = new URL(href); host = u.host + (u.pathname === "/" ? "" : u.pathname); } catch { return null; }
  return { name: m ? m[1].replace(/\\(.)/g, "$1") : host, href };
}
/** @param {{ src: string, bMarks: number[], eMarks: number[], tShift: number[], sCount: number[], blkIndent: number, isEmpty: (line: number) => boolean }} state @param {number} from @param {number} to @param {boolean} all @returns {{ found: LetterThing[], last: number }} */
function readThings(state, from, to, all) {
  /** @type {LetterThing[]} */ const found = [];
  const row = (/** @type {number} */ n) => state.src.slice(state.bMarks[n] + state.tShift[n], state.eMarks[n]).trim();
  let last = from;
  for (let n = from; n < to; n++) {
    if (state.isEmpty(n)) continue;
    if (state.sCount[n] !== state.blkIndent) break;
    const one = thingOf(row(n));
    if (!one) break;
    let after = n + 1;
    for (let f; after < to && (f = /^([a-z][a-z-]*):\s+(.+)$/.exec(row(after))); after++) {
      if (f[1] === "shape" && /^[a-z][a-z0-9-]*$/.test(f[2])) one.shape = f[2];
      if (f[1] === "color" && /^"?#[0-9a-f]{3,6}"?$/i.test(f[2])) one.color = f[2].replace(/"/g, "");
      if (f[1] === "picture" && /^media\/[^\s()<>"]+$/.test(f[2])) one.picture = f[2];
    }
    if (!all && !one.shape) break;
    found.push(one); last = after; n = after - 1;
  }
  return { found, last };
}
// A rule of the paper's markdown, so a link in a code block or a sentence stays what it is.
md.block.ruler.before("paragraph", "things", (state, from, to, silent) => {
  const ask = state.env?.things;
  if (!ask) return false;
  const { found, last } = readThings(state, from, to, Boolean(ask.all));
  if (!found.length) return false;
  if (silent) return true;
  const token = state.push("things", "", 0);
  token.meta = found; token.map = [from, last]; token.block = true;
  state.line = last;
  return true;
}, { alt: ["paragraph"] });
md.renderer.rules.things = (tokens, idx, _opts, env) => env.things.all ? "" : `<div class="bh-things">${tokens[idx].meta.map((/** @type {LetterThing} */ t) => {
  const e = md.utils.escapeHtml, look = env.things.draw?.(t) ?? "", name = `<span class="bh-thing__name">${e(t.name)}</span>`;
  const goes = `href="${e(md.normalizeLink(t.href))}" target="_blank" rel="noopener noreferrer"`;
  return `<a class="bh-thing${look ? "" : " bh-thing--slip"}" ${goes}${t.shape ? ` data-shape="${e(t.shape)}"` : ""}>${look ? `<span class="bh-thing__look">${look}</span>${name}` : `<span class="bh-thing__look">${name}</span>`}</a>`;
}).join("")}</div>\n`;
/**
 * The things in a letter, in order, with what is kept of each: what a pouch shows through its cloth.
 * @param {string} markdown @param {{ all?: boolean }} [how] @returns {LetterThing[]}
 */
export function thingsIn(markdown, { all = true } = {}) {
  return md.parse(splitPictures(markdown).words, { things: { all } }).filter((t) => t.type === "things").flatMap((t) => t.meta);
}

/**
 * The words on the paper. `here` is the host the page is drawn on (location.host), so links to it
 * stay in the tab. The pictures that go with the letter are not words: they lie beside the sheet.
 * @param {string} markdown
 * @param {string} [here]
 * @param {Things} [things] how things that lie on the paper are drawn; left out, there are none
 * @returns {string}
 */
export function renderPaperBody(markdown, here, things) {
  return md.render(splitPictures(markdown).words, { here, things });
}

// ---- pictures that go with a letter (Leon, 6e9fd1e8, 2026-12-10; the format, 2026-12-11) --------
//
// A picture is one line of plain markdown, and short facts about it are `key: value` lines right
// under it, the way every block here writes them (writing-notes-for-shapes.md):
//
//   ![the lamp at night](media/k3J…-1080x720.jpg)
//   date: 2026-12-10
//   place: the barn (52.51630, 13.37770)
//
// Only what differs from the default is written, so a plain polaroid has no facts. A new way to show
// a picture is a new fact (`look: plain`), never a new format: a fact this reader doesn't know is
// passed over, and the picture is shown as a polaroid. The size at the end of a name is optional; it
// keeps a picture's place before it is there.
//
// The pictures a note ENDS with lie under the sheet. An "Attachments" heading above them is a label
// for whoever reads the file; nothing depends on it. A picture line in the middle of the words stays
// there (today as its description; one day glued in). Only what the host hands over as a picture
// (blob:, data:) is ever shown, so a letter still never makes a request: elsewhere the polaroid says
// what was on it.

/**
 * @typedef {{ name?: string, lat?: number, lon?: number }} PicturePlace
 * @typedef {{ name: string, says: string, w?: number, h?: number, look?: string, date?: string, place?: PicturePlace }} LetterPicture
 */

const PICTURE = /^!\[((?:[^\]\\]|\\.)*)\]\((media\/[^\s()<>"]+)\)$/;
const FACT = /^([a-z][a-z-]*):(?!\/\/)\s*(.*)$/;
const LABEL = /^#{1,3}[ \t]+attachments$/i;

/** "the barn (52.5, 13.4)", "(52.5, 13.4)" or "the barn". @param {string} s @returns {PicturePlace | undefined} */
function readPlace(s) {
  const m = /^(.*?)\s*\((-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)\)$/.exec(s);
  if (!m || Math.abs(+m[2]) > 90 || Math.abs(+m[3]) > 180) return s ? { name: s } : undefined;
  return { ...(m[1] ? { name: m[1] } : {}), lat: +m[2], lon: +m[3] };
}

/**
 * A letter's note, apart: the words, and the pictures it ends with.
 * @param {string} markdown
 * @returns {{ words: string, pictures: LetterPicture[] }}
 */
export function splitPictures(markdown) {
  const text = String(markdown ?? ""), rows = text.split("\n").map((r) => r.trim());
  // From the end: pictures, each with the facts right under it. Anything else is the writer's words.
  let start = -1, facts = false, i = rows.length - 1;
  for (; i >= 0; i--) {
    if (PICTURE.test(rows[i])) { start = i; facts = false; }
    else if (!rows[i]) { if (facts) break; }
    else if (FACT.test(rows[i])) facts = true;
    else break;
  }
  if (start < 0) return { words: text, pictures: [] };
  /** @type {LetterPicture[]} */ const pictures = [];
  for (const row of rows.slice(start)) {
    const m = PICTURE.exec(row);
    if (m) {
      const size = /-(\d{1,5})x(\d{1,5})\.\w+$/.exec(m[2]);
      pictures.push({ name: m[2], says: m[1].replace(/\\(.)/g, "$1"), ...(size && +size[1] && +size[2] ? { w: +size[1], h: +size[2] } : {}) });
      continue;
    }
    const f = FACT.exec(row), p = pictures[pictures.length - 1];
    if (!f || !f[2]) continue;
    if (f[1] === "look") p.look = f[2];
    if (f[1] === "date") p.date = f[2];
    if (f[1] === "place") p.place = readPlace(f[2]);
  }
  let end = start;
  while (end > 0 && !rows[end - 1]) end--;
  if (end > 0 && LABEL.test(rows[end - 1])) end--;
  const words = text.split("\n").slice(0, end).join("\n").trimEnd();
  return { words: words ? `${words}\n` : "", pictures };
}

/**
 * The words and their pictures, as one note: what splitPictures takes apart.
 * @param {string} words @param {LetterPicture[]} pictures
 * @returns {string}
 */
export function joinPictures(words, pictures) {
  if (!pictures.length) return words;
  const line = (/** @type {string} */ s) => s.replace(/\s+/g, " ").trim();
  const one = (/** @type {LetterPicture} */ p) => {
    const rows = [`![${line(p.says).replace(/([\\[\]])/g, "\\$1")}](${p.name})`], at = p.place;
    if (p.look) rows.push(`look: ${line(p.look)}`);
    if (p.date) rows.push(`date: ${line(p.date)}`);
    if (at) {
      const spot = at.lat !== undefined && at.lon !== undefined ? `(${at.lat.toFixed(5)}, ${at.lon.toFixed(5)})` : "";
      const said = [line(at.name ?? ""), spot].filter(Boolean).join(" ");
      if (said) rows.push(`place: ${said}`);
    }
    return rows.join("\n");
  };
  const text = words.trimEnd();
  return `${text}${text ? "\n\n" : ""}## Attachments\n\n${pictures.map(one).join("\n\n")}\n`;
}

/** The spot on an open map: no account, and nothing is asked of it until someone goes there. @param {number} lat @param {number} lon */
export const mapLink = (lat, lon) => `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=16/${lat.toFixed(5)}/${lon.toFixed(5)}`;

/** What a place is called: its name, else where it lies. @param {PicturePlace} p */
export function placeWords(p) {
  if (p.name) return p.name;
  if (p.lat === undefined || p.lon === undefined) return "";
  return `${Math.abs(p.lat).toFixed(4)}° ${p.lat < 0 ? "S" : "N"}, ${Math.abs(p.lon).toFixed(4)}° ${p.lon < 0 ? "W" : "E"}`;
}

/**
 * The polaroids under a letter. `src` gives each picture's own bytes as a blob: or data: address, by
 * its name; one it doesn't have yet keeps its place, empty (the host may set the <img> later).
 * @param {LetterPicture[]} pictures
 * @param {Record<string, string>} [src]
 * @returns {string}
 */
export function renderPolaroids(pictures, src = {}) {
  if (!pictures.length) return "";
  const esc = md.utils.escapeHtml;
  const one = (/** @type {LetterPicture} */ p) => {
    const own = /^(blob:|data:image\/(png|jpeg|gif|webp);base64,)/.test(src[p.name] ?? "") ? src[p.name] : "";
    const look = p.w && p.h ? ` style="--w:${p.w};--ratio:${Math.min(2.4, Math.max(0.5, p.w / p.h)).toFixed(3)}"` : "";
    const stamp = p.date ? `<span class="bh-polaroid__date">${esc(paperDay(p.date))}</span>` : "";
    const at = p.place, called = at ? esc(placeWords(at)) : "";
    const place = !at || !called ? "" : `<p class="bh-polaroid__place">${at.lat !== undefined && at.lon !== undefined
      ? `<a href="${esc(mapLink(at.lat, at.lon))}" target="_blank" rel="noopener noreferrer" title="See it on a map">${called}</a>` : called}</p>`;
    return `<figure class="bh-polaroid" data-picture="${esc(p.name)}"${look}><span class="bh-polaroid__photo"><img alt="${esc(p.says)}"${own ? ` src="${esc(own)}"` : ""}>${stamp}</span><figcaption>${esc(p.says)}</figcaption>${place}</figure>`;
  };
  return `<div class="bh-polaroids" role="group" aria-label="Pictures with this letter">${pictures.map(one).join("")}</div>`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/**
 * A day as it is written on the paper: "2025-10-05" (a time after it is fine) reads "5 Oct 2025".
 * Anything else is shown as it was given.
 * @param {string} value
 * @returns {string}
 */
export function paperDay(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?!\d)/.exec(String(value).trim());
  return m && MONTHS[+m[2] - 1] ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : String(value).trim();
}

/**
 * The paper's date line from the days a host knows: "written 5 Oct 2025 · updated 20 Sep 2026".
 * The update is left out when it is the day it was written. Empty when neither is known.
 * @param {{ written?: string, updated?: string }} dates
 * @returns {string}
 */
export function paperDateLine({ written, updated } = {}) {
  const w = written ? paperDay(written) : "", u = updated ? paperDay(updated) : "";
  return [w && `written ${w}`, u && u !== w && `updated ${u}`].filter(Boolean).join(" \u00b7 ");
}

/**
 * The open sheet: a small date line at its top, and the words. Nothing else from the envelope goes
 * on the paper. The date line is the envelope's date_created as it stands, unless the host passes
 * `dates` (a haus does: there is no postmark there, so the paper says when it was written and
 * last updated).
 * @param {Record<string, string>} envelope
 * @param {string} markdown
 * @param {{ here?: string, dates?: { written?: string, updated?: string }, pictures?: Record<string, string> | false, things?: Things }} [where]
 *   pictures: each picture's address by its name (renderPolaroids); false when the host lays them down itself
 * @returns {string}
 */
export function renderPaper(envelope, markdown, { here, dates, pictures, things } = {}) {
  const line = dates ? paperDateLine(dates) : envelope.date_created;
  const date = line ? `<p class="bh-paper__date">${md.utils.escapeHtml(line)}</p>` : "";
  return `<article class="bh-paper">${date}<div class="note-body bh-paper__body">${renderPaperBody(markdown, here, things)}</div></article>${pictures === false ? "" : renderPolaroids(splitPictures(markdown).pictures, pictures)}`;
}
