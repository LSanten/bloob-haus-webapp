/**
 * belt.js: the one tool belt for every Bloob Haus page (D5, 2026-11-17). Its look is from Leon's note
 * of 2026-12-02 evening (9b3b9224): "a tool belt with an icon that then opens several other icons …
 * one tool is the feedback, other tool could be settings for day/night, and then we can add more …
 * the main icon should also show us if we are logged in and let us log in … with initials".
 *
 * One round button, centred at the bottom: your initials when you are signed in, a dials icon when
 * not. A tap opens it like a belt, the tools out to its left and right; a tool's card opens above
 * it. Tools today: a note to us, the sky, your account. More go in TOOLS.
 *
 * Edited only here. Self-contained on purpose (no imports): the post office copies this file on
 * deploy (scripts/sync-drawing-code.sh), imports it from React and inlines it into its plain pages.
 * What only a host knows comes in as options to mountBelt. Words from a visitor or a server are put
 * in as text, never as HTML (the icons below are this file's own constants).
 *
 * Pure parts first (tests/visualizers/belt.test.js), then the browser part.
 */

export const SKY_KEY = "bh-sky";
export const SKIES = ["auto", "day", "dawn", "night"];
export const KINDS = [["bug", "Bug"], ["idea", "Idea"], ["other", "Something else"]];

/** The tools, in order of importance; they take turns left and right of the button. */
export const TOOLS = [
  { id: "note", label: "Feedback or a wish" },
  { id: "sky", label: "Day or night" },
  { id: "you", label: "Your account" },
];

const squash = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const first = (w) => Array.from(w)[0] || "";

/** Two letters at most: the first and last word of a name, else the parts of an email's name. */
export function initialsOf(name, email) {
  const words = squash(name).split(" ").filter(Boolean);
  if (words.length) return (words.length > 1 ? first(words[0]) + first(words[words.length - 1]) : first(words[0])).toUpperCase();
  const parts = String(email ?? "").split("@")[0].split(/[._+-]+/).filter(Boolean);
  return parts.slice(0, 2).map(first).join("").toUpperCase();
}

/** What a stored sky means on this page: one of its choices, else the page's own default. */
export function skyChoice(stored, choices = SKIES, fallback = "auto") {
  return choices.includes(stored) ? stored : fallback;
}

/** What is shown for a choice: auto follows the system. */
export function shownSky(choice, systemDark) {
  return choice === "auto" ? (systemDark ? "night" : "day") : choice;
}

/** Which side each tool goes, in turns: the first to the left, the next to the right, then outward. */
export function sidesOf(count) {
  const left = [], right = [];
  for (let i = 0; i < count; i++) (i % 2 === 0 ? left : right).push(i);
  return { left, right };
}

/** Where the belt sits: centred at the bottom, or in the bottom-left corner on a narrow screen (a phone). */
export const CORNER_WIDTH = 640;
export function placeFor(width) {
  return Number(width) > 0 && Number(width) <= CORNER_WIDTH ? "corner" : "centre";
}

/** Which side each tool goes for a place: centred, in turns left and right; in the corner, all to the right. */
export function layoutOf(count, place) {
  if (place === "corner") return { left: [], right: Array.from({ length: count }, (_, i) => i) };
  return sidesOf(count);
}

/** The tools for one page: ours first, then the page's own (a visualizer's, a haus's); an id is used once. */
export function toolsFor(extra) {
  const list = TOOLS.slice();
  for (const t of Array.isArray(extra) ? extra : []) {
    if (!t || typeof t.id !== "string" || !t.id || list.some((x) => x.id === t.id)) continue;
    list.push({ id: t.id, label: String(t.label || t.id), own: t });
  }
  return list;
}

/** A picked spot in one line (at most 120 characters): where it is, and a bit of its words. */
export function describeSpot(path, words) {
  const w = squash(words);
  if (!w) return String(path).slice(0, 120);
  const room = 120 - String(path).length - 4;
  const bit = room > 12 ? (w.length > room ? `${w.slice(0, room - 1)}…` : w) : "";
  return bit ? `${path} “${bit}”` : String(path).slice(0, 120);
}

/** At most this many pictures go with one note. */
export const PICTURES_MAX = 4;
/** The longest side a picture is sent at: enough to read a screen, small enough to post from a phone. */
export const PICTURE_SIDE = 1600;

/** What someone wrote, shown as dots of the same length: where words are, never which (ui-principles #33). */
export function dotted(text) { return String(text ?? "").replace(/[^\s]/g, "\u2022"); }

/** Text made safe to stand inside an XML picture. */
export function xmlSafe(text) {
  return String(text ?? "").replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** What a note sends to the post office's /api/feedback. `context`: lines saying how the page is set
 * up (never its content), sent first in the log, each as a "context" entry at `now`. */
export function noteBody({ kind, kindLabel, text, picked, email, reply, pictures, route, log, context, now }) {
  const k = KINDS.some(([id]) => id === kind) ? kind : "other";
  const body = { kind: k, text: String(text ?? "").trim() };
  if (k === "other" && squash(kindLabel)) body.kind_label = squash(kindLabel).slice(0, 40);
  if (picked) body.text += `\n\nPointing at: ${picked}`;
  if (squash(email)) body.email = squash(email);
  if (reply) body.reply = true;
  const pics = (Array.isArray(pictures) ? pictures : []).filter((x) => /^data:image\/(png|jpeg);base64,/.test(String(x))).slice(0, PICTURES_MAX);
  if (pics.length) body.pictures = pics;
  if (route) body.route = String(route).slice(0, 300);
  const t = now || new Date().toISOString();
  const lines = (Array.isArray(context) ? context : []).map(squash).filter(Boolean).map((label) => ({ t, kind: "context", label: label.slice(0, 120) }));
  const all = lines.concat(Array.isArray(log) ? log : []);
  if (all.length) body.log = all;
  return body;
}

/** Sends a note. Resolves only once the post office says it has stored it: whether it went with the
 * sender's account, and how many of its pictures were kept (when it says so). */
export async function sendNote(url, body, fetcher = globalThis.fetch) {
  let r;
  try {
    r = await fetcher(url, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("Couldn't reach the server. Check your connection and try again.");
  }
  if (!r.ok) {
    let msg = r.status === 429 ? "Too many notes for now. Try again in a while." : `Something went wrong (${r.status}).`;
    try { const j = await r.json(); if (j && typeof j.error === "string" && j.error) msg = j.error; } catch { /* not JSON */ }
    throw new Error(msg);
  }
  try { const j = await r.json(); return { signed: Boolean(j && j.signed), ...(j && typeof j.pictures === "number" ? { pictures: j.pictures } : {}) }; } catch { return { signed: false }; }
}

// ---- the browser part ------------------------------------------------------------------------

const SVG = (body, w = "1.7") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICON = {
  dials: SVG('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>', "1.8"),
  note: SVG('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>'),
  sky: SVG('<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5l1.5 1.5M17 17l1.5 1.5M5.5 18.5L7 17M17 7l1.5-1.5"/>'),
  you: SVG('<circle cx="12" cy="8.6" r="3.6"/><path d="M4.8 20c1.2-3.6 4-5.4 7.2-5.4s6 1.8 7.2 5.4"/>'),
  picture: SVG('<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3 3-2.5 4.5 4"/>'),
  target: SVG('<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M12 1.5v3.5M12 19v3.5M1.5 12H5M19 12h3.5"/>'),
};

/** A small element maker: attributes, listeners (on…), and children as text or nodes. */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}
/** Appends what is there and skips the parts a page doesn't have (null, false), which append would print. */
function put(el, ...kids) { for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid); return el; }
function iconEl(name, own) {
  const s = h("span", { class: "bh-belt__icon" });
  // A page's own tool brings its icon as an SVG string from its own code, never from data.
  s.innerHTML = own && typeof own.icon === "string" ? own.icon : ICON[name] || ICON.dials;
  return s;
}

const PRIVATE = "textarea, input, select, pre, [contenteditable], [data-private]";

/** Where an element sits, short: up to four steps, each a tag with its id or first class. */
function spotOf(el) {
  const steps = [];
  for (let n = el; n && n.nodeType === 1 && n !== document.body && steps.length < 4; n = n.parentElement) {
    const id = n.id ? `#${n.id}` : "";
    const cls = !id && typeof n.className === "string" && n.className.trim() ? `.${n.className.trim().split(/\s+/)[0]}` : "";
    steps.unshift(n.tagName.toLowerCase() + (id || cls));
  }
  const words = el.closest(PRIVATE) ? "" : el.getAttribute("aria-label") || el.textContent || "";
  return describeSpot(steps.join(" > "), words);
}

// ---- pictures that go with a note ------------------------------------------------------------

const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("picture")); i.src = src; });

/** A loaded picture as a data: address of at most `side` points: PNG while that is small, else JPEG. */
function asPicture(img, w, hgt, side = PICTURE_SIDE) {
  const k = Math.min(1, side / Math.max(w, hgt));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hgt * k));
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0, c.width, c.height);
  const png = c.toDataURL("image/png");
  if (png.length < 500_000) return png;
  g.globalCompositeOperation = "destination-over"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.84);
}

/** A picture someone added (a file, or pasted), made small enough to send. Redrawing it also leaves
 * behind what a camera writes into a photo (where and when it was taken). */
async function pictureFromFile(file) {
  if (!file || !/^image\//.test(file.type)) return null;
  const src = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(file); });
  const img = await load(src);
  return asPicture(img, img.naturalWidth || 800, img.naturalHeight || 600);
}

// The looks that make up a drawing of the page. Everything else is left to the browser.
const LOOKS = ("display position top right bottom left float clear box-sizing width height min-width min-height max-width max-height margin-top margin-right margin-bottom margin-left " +
  "padding-top padding-right padding-bottom padding-left border-top-width border-right-width border-bottom-width border-left-width border-top-style border-right-style border-bottom-style border-left-style " +
  "border-top-color border-right-color border-bottom-color border-left-color border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius border-collapse " +
  "background-color background-image background-size background-position background-repeat color opacity visibility overflow-x overflow-y box-shadow transform transform-origin z-index " +
  "font-family font-size font-weight font-style line-height letter-spacing text-align text-decoration-line text-decoration-color text-transform text-indent text-shadow white-space word-break overflow-wrap vertical-align " +
  "list-style-type list-style-position flex-direction flex-wrap flex-grow flex-shrink flex-basis align-items align-self align-content justify-content justify-items justify-self order column-gap row-gap " +
  "grid-template-columns grid-template-rows grid-column-start grid-column-end grid-row-start grid-row-end grid-auto-flow object-fit object-position aspect-ratio " +
  "fill fill-opacity stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray text-anchor dominant-baseline").split(" ");
const LEFT_OUT = new Set(["script", "style", "link", "meta", "template", "noscript", "iframe", "object", "embed", "video", "audio", "source", "track"]);
const SVG_NS = "http://www.w3.org/2000/svg";

function looksOf(cs, more = "") {
  let out = "";
  for (const p of LOOKS) {
    const v = cs.getPropertyValue(p);
    if (!v || (v.includes("url(") && !/^url\("?(data:|#)/.test(v))) continue;   // nothing is fetched
    out += `${p}:${v};`;
  }
  return xmlSafe(out + more);
}

/** One element and what is in it, as markup with its looks written in. `hide`: whose words become dots. */
function markupOf(n, hide, budget, more = "") {
  if (n.nodeType === 3) return xmlSafe(n.parentElement && n.parentElement.closest(hide) ? dotted(n.nodeValue) : n.nodeValue);
  if (n.nodeType !== 1 || budget.left-- <= 0 || LEFT_OUT.has(n.localName) || n.classList.contains("bh-belt")) return "";
  const cs = getComputedStyle(n);
  if (cs.display === "none") return "";
  if (n === budget.mark) more += "outline:3px solid #c9922b;outline-offset:2px;";   // the thing itself, ringed
  const secret = Boolean(n.closest(hide));
  const tag = n.localName, inSvg = n.namespaceURI === SVG_NS;
  // Out of the picture: its box keeps its size, so what is in view stays where it was, but it stays empty.
  const at = budget.view && !inSvg && !/^(inline|contents|table)/.test(cs.display) ? n.getBoundingClientRect() : null;
  if (at && cs.overflowX !== "visible" && (at.bottom < budget.view.y || at.top > budget.view.y + budget.view.h || at.right < budget.view.x || at.left > budget.view.x + budget.view.w)) return `<div style="${looksOf(cs, more)}"></div>`;
  const kids = () => [...n.childNodes].map((k) => markupOf(k, hide, budget)).join("");
  if (inSvg) {
    const keep = [...n.attributes].filter((a) => !/^(on|style$|xmlns)/i.test(a.name) && !a.name.includes(":") && !(a.name === "href" && !/^(#|data:)/.test(a.value)) && a.name !== "aria-label")
      .map((a) => ` ${a.name}="${xmlSafe(a.value)}"`).join("");
    return `<${tag}${tag === "svg" ? ` xmlns="${SVG_NS}"` : ""}${keep} style="${looksOf(cs, more)}">${kids()}</${tag}>`;
  }
  const box = (inside) => `<div style="${looksOf(cs, more + (cs.display === "inline" ? "display:inline-block;" : ""))}">${inside}</div>`;
  if (tag === "input" || tag === "textarea" || tag === "select") {
    if (n.type === "checkbox" || n.type === "radio") return box(n.checked ? "\u2713" : "");
    return box(xmlSafe(n.value ? dotted(n.value) : n.placeholder || ""));
  }
  if (tag === "img" || tag === "canvas") {
    if (secret) return box("");
    try {
      const r = n.getBoundingClientRect();
      const src = tag === "img" ? asPicture(n, n.naturalWidth, n.naturalHeight, Math.min(900, Math.max(r.width, r.height) * 2)) : n.toDataURL("image/png");
      return `<img src="${src}" style="${looksOf(cs, more)}" />`;
    } catch { return box(""); }   // another site's picture can't be read: its place stays empty
  }
  const beside = (which) => {
    const c = getComputedStyle(n, which), m = /^"((?:[^"\\]|\\.)*)"$/.exec(c.content || "");
    return m ? `<span style="${looksOf(c)}">${xmlSafe(secret ? dotted(m[1]) : m[1])}</span>` : "";
  };
  if (tag === "br" || tag === "hr" || tag === "wbr") return `<${tag} style="${looksOf(cs)}" />`;
  return `<${tag} style="${looksOf(cs, more)}">${beside("::before")}${kids()}${beside("::after")}</${tag}>`;
}

/**
 * A picture of one part of the page, drawn from its own markup in this browser (no screen recording,
 * nothing fetched). What people wrote (`hide`, and every field) is dots in it: a note never carries
 * that (ui-principles #33). Null when it can't be drawn; the note then goes without.
 */
async function pictureOf(el, hide) {
  try {
    let n = el;
    while (n && n.namespaceURI === SVG_NS && n.parentElement && n.parentElement.namespaceURI === SVG_NS) n = n.parentElement;
    let r = n.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return null;
    // A small thing is shown with what is around it, so the picture says where on the page it is.
    const thing = n, t = r;
    const want = { w: Math.min(Math.max(t.width + 64, 420), innerWidth), h: Math.max(t.height + 64, 260) };
    while ((r.width < want.w || r.height < want.h) && n.parentElement && n.parentElement !== document.documentElement) { n = n.parentElement; r = n.getBoundingClientRect(); }
    const w = Math.min(r.width, want.w, 1600), hgt = Math.min(r.height, want.h, 1600);
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
    const x = clamp(t.left + t.width / 2 - w / 2, r.left, r.right - w), y = clamp(t.top + t.height / 2 - hgt / 2, r.top, r.bottom - hgt);
    if (w < 8 || hgt < 8 || (n.localName === "canvas" && n.closest(hide))) return null;
    let paper = "#ffffff";
    for (let up = n.parentElement; up; up = up.parentElement) {
      const c = getComputedStyle(up).backgroundColor;
      if (c && c !== "transparent" && !/,\s*0\)$|\/\s*0\)$/.test(c)) { paper = c; break; }
    }
    const inside = markupOf(n, hide, { left: 4000, mark: thing === n ? null : thing, view: { x, y, w, h: hgt } }, `position:absolute;top:${r.top - y}px;left:${r.left - x}px;right:auto;bottom:auto;margin:0;transform:none;float:none;width:${r.width}px;height:${r.height}px;box-sizing:border-box;max-width:none;max-height:none;`);
    const svg = `<svg xmlns="${SVG_NS}" width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}"><foreignObject x="0" y="0" width="${w}" height="${hgt}"><div xmlns="http://www.w3.org/1999/xhtml" style="${xmlSafe(`position:relative;width:${w}px;height:${hgt}px;overflow:hidden;background:${paper};`)}">${inside}</div></foreignObject></svg>`;
    const img = await load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    const k = Math.min(2, PICTURE_SIDE / Math.max(w, hgt));
    return asPicture(img, w * k, hgt * k);
  } catch { return null; }
}

/** Pointing, for pages that bring no picker of their own: an outline follows, a click picks, Esc stops. */
function pickOnPage(root, done) {
  const hint = h("div", { class: "bh-belt-hint", role: "status" }, "Tap or click what your note is about. ", h("button", { type: "button" }, "Stop"));
  document.body.append(hint);
  let last = null, ended = false;
  const skip = (t) => !(t instanceof Element) || root.contains(t) || hint.contains(t);
  const mark = (el) => { if (last) last.classList.remove("bh-belt-outline"); last = el; if (el) el.classList.add("bh-belt-outline"); };
  const over = (e) => mark(skip(e.target) ? null : e.target);
  // mousedown too: without it, pointing at words also selects them, and they stay marked (8fcdc83a).
  const swallow = (e) => { if (!skip(e.target)) { e.preventDefault(); e.stopPropagation(); } };
  const pick = (e) => {
    if (hint.contains(e.target)) { e.preventDefault(); finish(null); return; }
    if (skip(e.target)) return;
    e.preventDefault(); e.stopPropagation(); finish(e.target);
  };
  const key = (e) => { if (e.key === "Escape") { e.preventDefault(); finish(null); } };
  const stop = () => {
    if (ended) return; ended = true; mark(null); hint.remove();
    document.removeEventListener("pointerover", over, true); document.removeEventListener("pointerdown", swallow, true); document.removeEventListener("mousedown", swallow, true);
    document.removeEventListener("click", pick, true); document.removeEventListener("keydown", key, true);
  };
  const finish = (el) => { stop(); done(el ? spotOf(el) : null, el); };
  document.addEventListener("pointerover", over, true); document.addEventListener("pointerdown", swallow, true); document.addEventListener("mousedown", swallow, true);
  document.addEventListener("click", pick, true); document.addEventListener("keydown", key, true);
  return stop;
}

let mounted = 0;

/**
 * Puts the belt on the page. Every option is optional:
 *   who()        → Promise of { name, email } or null: who is signed in (asked once)
 *   signIn()     → where Sign in goes (null: no Sign in)
 *   links        → [{ label, href }] in the account card, when signed in
 *   signOut(anyway) → Promise (left out: no Sign out). Null: signed out, and the page sees to itself. A
 *                  sentence: what would stay behind, shown with "Sign out anyway" (asks again with
 *                  anyway = true) and "Stay signed in". Rejects with the Error to show: still signed in.
 *   send(body)   → Promise of { signed }; rejects with the Error to show (see sendNote)
 *   sky          → { choices, fallback, apply(choice, shown) }; the choice is kept as bh-sky; false: no sky tool
 *   log          → { read(), isOff(), setOff(off) }: an action log the sender may attach
 *   draft        → { load(), save(text) }: the half-written note, kept across a reload
 *   point(done)  → a stop function: the page's own picker; done(label or null, the element or null)
 *   hide         → a selector: whose words become dots in the picture of what someone points at.
 *                  Fields are always dots. A page that holds people's private words gives its own.
 *   askEvent     → a window event other doors send: { sky } or { open: "note" }
 *   route()      → which page a note is from
 *   privacyLine  → one line under the note, about what is never sent
 *   tools        → [{ id, label, icon, build(card, belt), refresh?() }]: the page's own tools (a
 *                  visualizer's, a haus's), after ours. icon is an SVG string from the page's code.
 *   hover        → false to open only on a tap (default: a mouse opens it by hovering)
 *   context      → { label, read() }: how the page is set up (never its content), sent with a note
 *                  unless the visitor unticks it; label says what it holds, read() gives the lines
 * Returns { open(toolId), close(), destroy() }; a page's own tool gets the same in build(card, belt).
 */
export function mountBelt(opts = {}) {
  const uid = `bh-belt-${++mounted}`;
  const sky = { choices: ["day", "night", "auto"], fallback: "day", apply: null, ...(opts.sky || {}) };
  const media = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
  const store = {
    get() { try { return localStorage.getItem(SKY_KEY); } catch { return null; } },
    set(v) { try { if (v === sky.fallback) localStorage.removeItem(SKY_KEY); else localStorage.setItem(SKY_KEY, v); } catch { /* this visit only */ } },
  };

  let account; // undefined: asking; null: signed out; { name, email }: signed in
  let openTool = null, pointing = null;
  let choice = skyChoice(store.get(), sky.choices, sky.fallback);

  // ---- the frame: card, the tools left and right, the button -----------------------------
  const root = h("div", { class: "bh-belt", "data-account": "asking", "data-shown": "day" });
  const face = h("span", { class: "bh-belt__face" });
  const main = h("button", { class: "bh-belt__main", type: "button", "aria-expanded": "false", onclick: () => {
    // Hovered open, a tap keeps it open; a second tap closes it.
    if (!root.classList.contains("is-open")) { pinned = true; show(); } else if (!pinned) pinned = true; else close();
  } }, face);
  const cards = {};
  const toolBtns = {};
  // A page without day and night (sky: false) has no sky tool.
  const tools = toolsFor(opts.tools).filter((t) => !(t.id === "sky" && opts.sky === false));
  for (const t of tools) {
    toolBtns[t.id] = h("button", { class: "bh-belt__tool", type: "button", "aria-label": t.label, title: t.label, "aria-pressed": "false", "aria-controls": `${uid}-${t.id}`, onclick: () => { pinned = true; openTool === t.id ? pick(null) : pick(t.id); } }, iconEl(t.id, t.own));
  }
  const leftSide = h("div", { class: "bh-belt__side bh-belt__side--left" });
  const rightSide = h("div", { class: "bh-belt__side bh-belt__side--right" });
  const cardBox = h("div", { class: "bh-belt__cards" });
  root.append(cardBox, leftSide, main, rightSide);

  // Centred at the bottom, or in the corner on a phone: the same buttons, laid out again.
  const narrow = typeof matchMedia === "function" ? matchMedia(`(max-width: ${CORNER_WIDTH}px)`) : null;
  function place() {
    const where = narrow && narrow.matches ? "corner" : "centre";
    root.dataset.place = where;
    const { left, right } = layoutOf(tools.length, where);
    const fill = (el, idx) => el.replaceChildren(...idx.map((i, k) => { const b = toolBtns[tools[i].id]; b.style.setProperty("--k", String(k)); return b; }));
    fill(leftSide, left); fill(rightSide, right);
  }

  function card(id) {
    if (!cards[id]) {
      const t = tools.find((x) => x.id === id);
      cards[id] = h("div", { class: "bh-belt__card", id: `${uid}-${id}`, role: "dialog", "aria-label": t.label, hidden: true });
      cardBox.append(cards[id]);
      if (t.own) {
        try { t.own.build?.(cards[id], api); } catch (e) { cards[id].append(h("p", { class: "bh-belt__line" }, "This tool didn't load.")); }
        if (typeof t.own.refresh === "function") REFRESH[id] = () => { try { t.own.refresh(); } catch { /* the page's own */ } };
      } else BUILD[id](cards[id]);
    }
    return cards[id];
  }

  // Opening: a tap, or (with a mouse) hovering. Hovered open, it stays a while after the mouse
  // leaves, then folds away; a tap or a chosen tool keeps it open (Leon, 44ece4e4).
  let pinned = false, linger = 0;
  const LINGER_MS = 2500;
  const hoverable = opts.hover !== false && typeof matchMedia === "function" && matchMedia("(hover: hover) and (pointer: fine)").matches;
  function show() { clearTimeout(linger); root.classList.add("is-open"); main.setAttribute("aria-expanded", "true"); }
  function close() {
    clearTimeout(linger);
    pinned = false;
    stopPointing();
    pick(null);
    root.classList.remove("is-open");
    main.setAttribute("aria-expanded", "false");
  }
  function pick(id) {
    openTool = id;
    for (const t of tools) {
      toolBtns[t.id].setAttribute("aria-pressed", String(t.id === id));
      if (cards[t.id]) cards[t.id].hidden = t.id !== id;
    }
    if (id) { card(id).hidden = false; REFRESH[id]?.(); }
    if (id === "note") requestAnimationFrame(() => note.box?.focus());
  }
  function stopPointing() { if (pointing) { const s = pointing; pointing = null; s(); } }

  // ---- the button shows who you are --------------------------------------------------------
  function drawFace() {
    const state = account === undefined ? "asking" : account ? "in" : "out";
    root.dataset.account = state;
    face.replaceChildren();
    const who = account ? squash(account.name) || squash(account.email) : "";
    const ini = account ? initialsOf(account.name, account.email) : "";
    if (ini) face.append(h("span", { class: "bh-belt__initials" }, ini));
    else face.append(iconEl("dials"));
    const label = who ? `Settings and feedback, signed in as ${who}` : "Settings and feedback";
    main.setAttribute("aria-label", label);
    main.title = label;
    REFRESH.you?.();
    REFRESH.note?.();
  }

  // ---- the sky -------------------------------------------------------------------------------
  function paint() {
    const shown = shownSky(choice, Boolean(media && media.matches));
    root.dataset.shown = shown;
    try { sky.apply?.(choice, shown); } catch { /* the page's own business */ }
    REFRESH.sky?.();
  }
  function chooseSky(s) { if (!sky.choices.includes(s)) return; choice = s; store.set(s); paint(); }
  const onSystem = () => { if (choice === "auto") paint(); };
  const onStorage = (e) => { if (e.key === SKY_KEY) { choice = skyChoice(e.newValue, sky.choices, sky.fallback); paint(); } };

  // ---- the cards -----------------------------------------------------------------------------
  const note = { kind: "bug", kindLabel: "", text: "", email: null, reply: false, picked: null, pictures: [], attach: false, showLog: false, status: "idle", error: "", signed: false };
  const BUILD = {}, REFRESH = {};

  BUILD.sky = (el) => {
    const group = h("div", { class: "bh-belt__sky", role: "group", "aria-label": "Day or night" },
      sky.choices.map((s) => h("button", { type: "button", "data-sky": s, "aria-pressed": "false", onclick: () => chooseSky(s) }, s)));
    el.append(h("p", { class: "bh-belt__heading" }, "Day or night"), group, h("p", { class: "bh-belt__line" }, "Kept in this browser only."));
    REFRESH.sky = () => group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sky === choice)));
  };

  const leaving = { busy: false, ask: "", error: "" };
  async function signOut(anyway) {
    if (leaving.busy) return;
    Object.assign(leaving, { busy: true, ask: "", error: "" });
    REFRESH.you();
    try {
      leaving.ask = (await opts.signOut(anyway)) || "";
      if (!leaving.ask) { account = null; leaving.busy = false; drawFace(); return; }
    } catch (e) { leaving.error = (e && e.message) || "That didn't work. You are still signed in."; }
    leaving.busy = false;
    REFRESH.you();
    if (openTool === "you") cards.you.querySelector("[data-stay]")?.focus();
  }
  function signOutRow() {
    const btn = (label, onclick, more) => h("button", { class: "bh-belt__btn", type: "button", onclick, ...more }, label);
    if (leaving.ask) return h("div", null,
      h("p", { class: "bh-belt__ask", role: "alert" }, leaving.ask),
      h("p", { class: "bh-belt__send" }, btn("Sign out anyway", () => signOut(true)), btn("Stay signed in", () => { leaving.ask = ""; REFRESH.you(); }, { "data-stay": "" })));
    return h("div", null,
      leaving.error ? h("p", { class: "bh-belt__error", role: "alert" }, leaving.error) : null,
      h("p", { class: "bh-belt__send" }, btn(leaving.busy ? "Signing out…" : "Sign out", () => signOut(false), { disabled: leaving.busy, "data-stay": "" })));
  }

  BUILD.you = (el) => {
    REFRESH.you = () => {
      el.replaceChildren();
      if (account === undefined) { el.append(h("p", { class: "bh-belt__line" }, "Asking who you are…")); return; }
      if (account) {
        put(el,
          h("p", { class: "bh-belt__heading" }, "Signed in as ", h("b", null, squash(account.name) || squash(account.email))),
          account.name && account.email ? h("p", { class: "bh-belt__line" }, account.email) : null,
          (opts.links || []).length ? h("ul", { class: "bh-belt__links" }, opts.links.map((l) => h("li", null, h("a", { href: l.href }, l.label)))) : null,
          h("p", { class: "bh-belt__line" }, "Your notes to us go with your account."),
          opts.signOut ? signOutRow() : null,
        );
        return;
      }
      const href = opts.signIn ? opts.signIn() : null;
      put(el,
        h("p", { class: "bh-belt__heading" }, "You're not signed in"),
        h("p", { class: "bh-belt__line" }, "Without an account, your lockers, letters and visualizers are remembered by this browser only. If its data is cleared, they are lost."),
        h("p", { class: "bh-belt__line" }, "Signed in, they follow you to any device."),
        href ? h("p", { class: "bh-belt__send" }, h("a", { class: "bh-belt__btn bh-belt__btn--primary", href }, "Sign in")) : null,
      );
    };
  };

  BUILD.note = (el) => {
    const form = h("div");
    const sent = h("div", { hidden: true });
    const sentLine = h("p", { class: "bh-belt__line" });
    sent.append(
      h("p", { class: "bh-belt__heading", role: "status" }, "Thanks, it's in the post."), sentLine,
      h("p", null, h("button", { class: "bh-belt__btn", type: "button", onclick: () => { note.status = "idle"; REFRESH.note(); note.box?.focus(); } }, "Send another")),
    );

    const kinds = h("div", { class: "bh-belt__kinds", role: "radiogroup", "aria-label": "What kind of note" }, KINDS.map(([id, label]) =>
      h("label", null, h("input", { type: "radio", name: `${uid}-kind`, value: id, checked: id === note.kind, onchange: () => { note.kind = id; REFRESH.note(); } }), ` ${label}`)));
    const kindLabel = h("input", { maxlength: "40", "aria-label": "what kind", placeholder: "what kind? (a question, a wish, a confusion…)", oninput: (e) => { note.kindLabel = e.target.value; } });
    const box = h("textarea", { rows: "4", maxlength: "3800", "aria-label": "Your note", placeholder: "What happened, or what would help?",
      oninput: (e) => { note.text = e.target.value; opts.draft?.save(note.text); REFRESH.note(); } });
    note.box = box;
    const pickedText = h("span");
    const picked = h("p", { class: "bh-belt__picked", hidden: true }, "Pointing at ", pickedText, " ",
      h("button", { class: "bh-belt__linkish", type: "button", "aria-label": "Stop pointing at it", onclick: () => { note.picked = null; note.pictures = note.pictures.filter((x) => !x.pointed); REFRESH.note(); } }, "×"));
    const point = h("button", { class: "bh-belt__btn bh-belt__point", type: "button", onclick: startPointing }, iconEl("target"), "Point at something on the page");

    // Pictures: of what was pointed at, pasted, dropped on the card, or picked from the device.
    const file = h("input", { type: "file", accept: "image/*", multiple: true, class: "bh-belt__file", "aria-label": "Add a picture", onchange: (e) => { void addFiles(e.target.files); e.target.value = ""; } });
    const add = h("label", { class: "bh-belt__btn bh-belt__add" }, file, iconEl("picture"), "Add a picture");
    const pics = h("ul", { class: "bh-belt__pics", "aria-label": "Pictures to send along", hidden: true });
    const picsLine = h("p", { class: "bh-belt__line", hidden: true }, "What people wrote is dotted out in the picture.");
    el.addEventListener("paste", (e) => { const f = [...(e.clipboardData?.files || [])].filter((x) => /^image\//.test(x.type)); if (f.length) { e.preventDefault(); void addFiles(f); } });
    el.addEventListener("dragover", (e) => { if ([...(e.dataTransfer?.types || [])].includes("Files")) e.preventDefault(); });
    el.addEventListener("drop", (e) => { if (e.dataTransfer?.files?.length) { e.preventDefault(); void addFiles(e.dataTransfer.files); } });

    const email = h("input", { type: "email", maxlength: "200", autocomplete: "email", "aria-label": "Your email (optional)", placeholder: "Email (optional)", oninput: (e) => { note.email = e.target.value; note.error = ""; } });
    const replyBox = h("input", { type: "checkbox", onchange: (e) => { note.reply = e.target.checked; note.error = ""; REFRESH.note(); } });
    const reply = h("label", { class: "bh-belt__check bh-belt__reply" }, replyBox, " Write to me when this is done.");
    const fromAccount = h("p", { class: "bh-belt__line" }, "Sent from your account.");
    const signInLink = h("a", { href: "#" }, "Sign in");
    const signedOut = h("p", { class: "bh-belt__line" }, "Signed in, a note tells us it is really you, which helps us trust it. You can send it without. ", signInLink);

    let logPart = null, attachBox = null, logList = null, logToggle = null, logSwitch = null;
    if (opts.log) {
      note.attach = !opts.log.isOff();
      attachBox = h("input", { type: "checkbox", onchange: (e) => {
        // Never greyed out: with the log off, ticking this is the way back on (Leon, 2026-11-15).
        if (e.target.checked && opts.log.isOff()) opts.log.setOff(false);
        note.attach = e.target.checked; REFRESH.note();
      } });
      logToggle = h("button", { class: "bh-belt__linkish", type: "button", onclick: () => { note.showLog = !note.showLog; REFRESH.note(); } });
      logList = h("ul", { class: "bh-belt__log", hidden: true });
      logSwitch = h("button", { class: "bh-belt__linkish", type: "button", onclick: () => { const off = !opts.log.isOff(); opts.log.setOff(off); note.attach = !off; REFRESH.note(); } });
      logPart = h("div", null,
        h("label", { class: "bh-belt__check" }, attachBox, " Attach what I did on this page. No content is saved, only which buttons were pressed and what the server answered."),
        logToggle, logList, h("p", null, logSwitch));
    }
    let ctxPart = null, ctxBox = null, ctxList = null;
    if (opts.context) {
      note.sendContext = true;
      ctxBox = h("input", { type: "checkbox", checked: true, onchange: (e) => { note.sendContext = e.target.checked; REFRESH.note(); } });
      ctxList = h("ul", { class: "bh-belt__log" });
      ctxPart = h("div", null, h("label", { class: "bh-belt__check" }, ctxBox, ` ${opts.context.label || "Send how the page is set up with it."}`), ctxList);
    }
    const error = h("p", { class: "bh-belt__error", role: "alert", hidden: true });
    const sendBtn = h("button", { class: "bh-belt__btn bh-belt__btn--primary", type: "button", onclick: doSend }, "Send");

    put(form, h("p", { class: "bh-belt__heading" }, "Feedback or a wish?"), kinds, kindLabel, box, picked, pics, picsLine,
      h("div", { class: "bh-belt__adds" }, point, add), email, reply, fromAccount, signedOut,
      opts.privacyLine ? h("p", { class: "bh-belt__line" }, opts.privacyLine) : null, ctxPart, logPart,
      // Send stays in sight however long the form is (77f1d27a).
      h("div", { class: "bh-belt__foot" }, error, h("div", { class: "bh-belt__send" }, sendBtn)));
    el.append(form, sent);

    REFRESH.note = () => {
      const done = note.status === "sent";
      form.hidden = done; sent.hidden = !done;
      sentLine.textContent = (note.signed ? "Sent from your account." : "Sent without an account.") + (note.promised ? " We will write to you when it is done." : "") + (note.lost ? " A picture didn't make it, the words did." : "");
      kindLabel.hidden = note.kind !== "other";
      if (box.value !== note.text) box.value = note.text;
      picked.hidden = !note.picked; point.hidden = Boolean(note.picked);
      pickedText.textContent = note.picked || "";
      const signedIn = Boolean(account);
      fromAccount.hidden = !signedIn; signedOut.hidden = signedIn;
      // Signed in, the field already holds your address (6216fcde); what you typed yourself wins.
      const mail = note.email ?? (account && account.email) ?? "";
      if (email.value !== mail) email.value = mail;
      email.placeholder = signedIn && !account.email ? "Your account's email" : "Email (optional)";
      replyBox.checked = note.reply;
      add.hidden = note.pictures.length >= PICTURES_MAX;
      pics.hidden = !note.pictures.length; picsLine.hidden = !note.pictures.some((x) => x.pointed);
      pics.replaceChildren(...note.pictures.map((x) => h("li", null, h("img", { src: x.src, alt: x.pointed ? "What you pointed at" : "A picture you added" }),
        h("button", { class: "bh-belt__off", type: "button", "aria-label": x.pointed ? "Leave out the picture of what you pointed at" : "Leave out this picture", onclick: () => { note.pictures = note.pictures.filter((y) => y !== x); REFRESH.note(); } }, "\u00d7"))));
      const href = opts.signIn ? opts.signIn() : null;
      signInLink.hidden = !href; if (href) signInLink.href = href;
      if (opts.log) {
        const off = opts.log.isOff();
        attachBox.checked = note.attach;
        logToggle.hidden = !note.attach;
        logToggle.textContent = `${note.showLog ? "hide" : "show"} what would be attached`;
        logList.hidden = !(note.attach && note.showLog);
        if (!logList.hidden) logList.replaceChildren(...(opts.log.read() || []).map((l) => h("li", null, `${l.kind} ${l.label}`)));
        logSwitch.textContent = off ? "Keep an action log in this browser again" : "Don’t keep an action log in this browser";
      }
      if (opts.context) {
        ctxBox.checked = note.sendContext;
        ctxList.hidden = !note.sendContext;
        if (note.sendContext) { let lines = []; try { lines = opts.context.read() || []; } catch { /* the page's own */ } ctxList.replaceChildren(...lines.map((l) => h("li", null, String(l)))); }
      }
      error.hidden = !note.error; error.textContent = note.error;
      sendBtn.disabled = note.status === "sending" || !note.text.trim();
      sendBtn.textContent = note.status === "sending" ? "Sending…" : "Send";
    };
  };

  async function addFiles(files) {
    for (const f of [...files]) {
      if (note.pictures.length >= PICTURES_MAX) break;
      let src = null;
      try { src = await pictureFromFile(f); } catch { /* not a picture this browser can read */ }
      if (src) note.pictures.push({ src }); else note.error = "That picture could not be read here. A PNG or JPEG works.";
    }
    REFRESH.note();
  }

  function startPointing() {
    const done = (label, el) => {
      pointing = null;
      cards.note.hidden = false;
      if (label) note.picked = label;
      if (label && el instanceof Element) {
        void pictureOf(el, opts.hide ? `${PRIVATE}, ${opts.hide}` : PRIVATE).then((src) => {
          if (!src || note.picked !== label || note.pictures.length >= PICTURES_MAX) return;
          note.pictures = [{ src, pointed: true }, ...note.pictures.filter((x) => !x.pointed)];
          REFRESH.note();
        });
      }
      REFRESH.note();
      requestAnimationFrame(() => note.box?.focus());
    };
    cards.note.hidden = true;
    pointing = opts.point ? opts.point(done) : pickOnPage(root, done);
  }

  async function doSend() {
    if (!note.text.trim() || note.status === "sending") return;
    const typed = squash(note.email ?? ""), own = account ? squash(account.email) : "";
    if (note.reply && !account && !typed) { note.error = "Write your email so we can answer, or untick the box."; REFRESH.note(); return; }
    note.status = "sending"; note.error = ""; REFRESH.note();
    const body = noteBody({ kind: note.kind, kindLabel: note.kindLabel, text: note.text, picked: note.picked,
      email: typed === own ? "" : typed, reply: note.reply, pictures: note.pictures.map((x) => x.src), route: opts.route ? opts.route() : location.pathname, log: opts.log && note.attach ? opts.log.read() : null,
      context: opts.context && note.sendContext ? (() => { try { return opts.context.read(); } catch { return []; } })() : null });
    try {
      if (!opts.send) throw new Error("Notes can't be sent from this page yet.");
      const r = await opts.send(body);
      note.signed = Boolean(r && r.signed);
      note.promised = note.reply;
      note.lost = Boolean(r && typeof r.pictures === "number" && r.pictures < note.pictures.length);
      note.status = "sent"; note.text = ""; note.picked = null; note.pictures = []; note.reply = false;
      opts.draft?.save("");
    } catch (e) {
      note.status = "error"; note.error = (e && e.message) || "That didn't go through.";
    }
    REFRESH.note();
  }

  // A phone's keyboard covers the bottom of the page, and the belt with it: while one is up, the belt
  // stands on top of it and a card is never taller than what is left (77f1d27a).
  const view = typeof visualViewport === "object" && visualViewport ? visualViewport : null;
  function fitView() {
    if (view.scale > 1.05) return;   // pinched in: leave things where they are
    const covered = Math.max(0, innerHeight - view.height - view.offsetTop);
    root.style.setProperty("--belt-lift", `${covered > 120 ? Math.round(covered) : 0}px`);
    root.style.setProperty("--belt-view", `${Math.round(view.height)}px`);
  }
  if (view) { fitView(); view.addEventListener("resize", fitView); view.addEventListener("scroll", fitView); }

  // ---- doors in, and the way out ---------------------------------------------------------------
  const away = (e) => { if (!pointing && root.classList.contains("is-open") && !root.contains(e.target)) close(); };
  const esc = (e) => { if (e.key === "Escape" && !pointing && root.classList.contains("is-open")) { close(); main.focus(); } };
  const ask = (e) => {
    const d = e && e.detail;
    if (!d || typeof d !== "object") return;
    if (typeof d.sky === "string") chooseSky(d.sky);
    if (d.open === "note") { show(); pick("note"); }
  };
  if (hoverable) {
    root.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { clearTimeout(linger); if (!root.classList.contains("is-open")) show(); } });
    root.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "mouse" || pinned || openTool || pointing) return;
      clearTimeout(linger);
      linger = setTimeout(() => { if (!pinned && !openTool && !pointing) close(); }, LINGER_MS);
    });
  }
  if (narrow) (narrow.addEventListener ? narrow.addEventListener("change", place) : narrow.addListener(place));
  place();
  document.addEventListener("pointerdown", away);
  document.addEventListener("keydown", esc);
  if (opts.askEvent) addEventListener(opts.askEvent, ask);
  addEventListener("storage", onStorage);
  if (media) (media.addEventListener ? media.addEventListener("change", onSystem) : media.addListener(onSystem));

  if (opts.draft) { const t = opts.draft.load(); if (typeof t === "string") note.text = t; }
  (opts.mount || document.body).append(root);
  drawFace();
  paint();
  // The button shows who you are once it is known; if asking takes long, the dials show meanwhile.
  const slow = setTimeout(() => { if (account === undefined) root.dataset.account = "out"; }, 1500);
  Promise.resolve(opts.who ? opts.who() : null)
    .then((a) => (a && (squash(a.name) || squash(a.email)) ? { name: squash(a.name), email: squash(a.email) } : null), () => null)
    .then((a) => { clearTimeout(slow); account = a; drawFace(); });

  // What the belt hands back, and to a page's own tools (built only on a click, after this is set).
  const api = {
    open(id) { show(); if (id) pick(id); },
    close,
    destroy() {
      stopPointing(); clearTimeout(slow); clearTimeout(linger);
      if (narrow) (narrow.removeEventListener ? narrow.removeEventListener("change", place) : narrow.removeListener(place));
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
      if (opts.askEvent) removeEventListener(opts.askEvent, ask);
      removeEventListener("storage", onStorage);
      if (view) { view.removeEventListener("resize", fitView); view.removeEventListener("scroll", fitView); }
      if (media) (media.removeEventListener ? media.removeEventListener("change", onSystem) : media.removeListener(onSystem));
      root.remove();
    },
  };
  return api;
}
