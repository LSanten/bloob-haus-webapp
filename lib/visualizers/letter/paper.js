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

/**
 * The words on the paper. `here` is the host the page is drawn on (location.host), so links to it
 * stay in the tab. The pictures that go with the letter are not words: they lie beside the sheet.
 * @param {string} markdown
 * @param {string} [here]
 * @returns {string}
 */
export function renderPaperBody(markdown, here) {
  return md.render(splitPictures(markdown).words, { here });
}

// ---- pictures that go with a letter (Leon, 6e9fd1e8, 2026-12-10) -------------------------------
//
// The note's last section, as any markdown editor reads it: a heading "Attachments" and nothing but
// pictures under it, each with its description:
//
//   ## Attachments
//
//   ![the lamp at night](media/k3J…-1080x720.jpg)
//
// They lie under the sheet as polaroids. A section with anything else in it is the writer's own
// words and stays on the paper. The size at the end of a name is optional; it keeps a picture's place
// before it is there. Only what the host hands over as a picture (blob:, data:) is ever shown, so a
// letter still never makes a request: elsewhere the polaroid says what was on it.

/** @typedef {{ name: string, says: string, w?: number, h?: number }} LetterPicture */

const PICTURE = /^!\[((?:[^\]\\]|\\.)*)\]\((media\/[^\s()<>"]+)\)$/;

/**
 * A letter's note, apart: the words, and the pictures of its last section.
 * @param {string} markdown
 * @returns {{ words: string, pictures: LetterPicture[] }}
 */
export function splitPictures(markdown) {
  const text = String(markdown ?? "");
  const heads = [...text.matchAll(/^#{1,3}[ \t]+attachments[ \t]*\r?$/gim)];
  const last = heads[heads.length - 1];
  if (!last) return { words: text, pictures: [] };
  const rows = text.slice(last.index + last[0].length).split("\n").map((r) => r.trim()).filter(Boolean);
  const pictures = [];
  for (const row of rows) {
    const m = PICTURE.exec(row);
    if (!m) return { words: text, pictures: [] };
    const size = /-(\d{1,5})x(\d{1,5})\.\w+$/.exec(m[2]);
    pictures.push({ name: m[2], says: m[1].replace(/\\(.)/g, "$1"), ...(size && +size[1] && +size[2] ? { w: +size[1], h: +size[2] } : {}) });
  }
  return pictures.length ? { words: text.slice(0, last.index).replace(/\s+$/, "\n"), pictures } : { words: text, pictures: [] };
}

/**
 * The words and their pictures, as one note: what splitPictures takes apart.
 * @param {string} words @param {LetterPicture[]} pictures
 * @returns {string}
 */
export function joinPictures(words, pictures) {
  if (!pictures.length) return words;
  const says = (/** @type {string} */ s) => s.replace(/\s+/g, " ").trim().replace(/([\\[\]])/g, "\\$1");
  const text = words.trimEnd();
  return `${text}${text ? "\n\n" : ""}## Attachments\n\n${pictures.map((p) => `![${says(p.says)}](${p.name})`).join("\n")}\n`;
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
    return `<figure class="bh-polaroid" data-picture="${esc(p.name)}"${look}><span class="bh-polaroid__photo"><img alt="${esc(p.says)}"${own ? ` src="${esc(own)}"` : ""}></span><figcaption>${esc(p.says)}</figcaption></figure>`;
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
 * @param {{ here?: string, dates?: { written?: string, updated?: string }, pictures?: Record<string, string> | false }} [where]
 *   pictures: each picture's address by its name (renderPolaroids); false when the host lays them down itself
 * @returns {string}
 */
export function renderPaper(envelope, markdown, { here, dates, pictures } = {}) {
  const line = dates ? paperDateLine(dates) : envelope.date_created;
  const date = line ? `<p class="bh-paper__date">${md.utils.escapeHtml(line)}</p>` : "";
  return `<article class="bh-paper">${date}<div class="note-body bh-paper__body">${renderPaperBody(markdown, here)}</div></article>${pictures === false ? "" : renderPolaroids(splitPictures(markdown).pictures, pictures)}`;
}
