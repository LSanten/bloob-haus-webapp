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

/** What a note sends to the post office's /api/feedback. `context`: lines saying how the page is set
 * up (never its content), sent first in the log, each as a "context" entry at `now`. */
export function noteBody({ kind, kindLabel, text, picked, email, route, log, context, now }) {
  const k = KINDS.some(([id]) => id === kind) ? kind : "other";
  const body = { kind: k, text: String(text ?? "").trim() };
  if (k === "other" && squash(kindLabel)) body.kind_label = squash(kindLabel).slice(0, 40);
  if (picked) body.text += `\n\nPointing at: ${picked}`;
  if (squash(email)) body.email = squash(email);
  if (route) body.route = String(route).slice(0, 300);
  const t = now || new Date().toISOString();
  const lines = (Array.isArray(context) ? context : []).map(squash).filter(Boolean).map((label) => ({ t, kind: "context", label: label.slice(0, 120) }));
  const all = lines.concat(Array.isArray(log) ? log : []);
  if (all.length) body.log = all;
  return body;
}

/** Sends a note; resolves to whether it went with the sender's account (the post office says). */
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
  try { const j = await r.json(); return { signed: Boolean(j && j.signed) }; } catch { return { signed: false }; }
}

// ---- the browser part ------------------------------------------------------------------------

const SVG = (body, w = "1.7") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const ICON = {
  dials: SVG('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>', "1.8"),
  note: SVG('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>'),
  sky: SVG('<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5l1.5 1.5M17 17l1.5 1.5M5.5 18.5L7 17M17 7l1.5-1.5"/>'),
  you: SVG('<circle cx="12" cy="8.6" r="3.6"/><path d="M4.8 20c1.2-3.6 4-5.4 7.2-5.4s6 1.8 7.2 5.4"/>'),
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

/** Pointing, for pages that bring no picker of their own: an outline follows, a click picks, Esc stops. */
function pickOnPage(root, done) {
  const hint = h("div", { class: "bh-belt-hint", role: "status" }, "Tap or click what your note is about. ", h("button", { type: "button" }, "Stop"));
  document.body.append(hint);
  let last = null, ended = false;
  const skip = (t) => !(t instanceof Element) || root.contains(t) || hint.contains(t);
  const mark = (el) => { if (last) last.classList.remove("bh-belt-outline"); last = el; if (el) el.classList.add("bh-belt-outline"); };
  const over = (e) => mark(skip(e.target) ? null : e.target);
  const swallow = (e) => { if (!skip(e.target)) { e.preventDefault(); e.stopPropagation(); } };
  const pick = (e) => {
    if (hint.contains(e.target)) { e.preventDefault(); finish(null); return; }
    if (skip(e.target)) return;
    e.preventDefault(); e.stopPropagation(); finish(e.target);
  };
  const key = (e) => { if (e.key === "Escape") { e.preventDefault(); finish(null); } };
  const stop = () => {
    if (ended) return; ended = true; mark(null); hint.remove();
    document.removeEventListener("pointerover", over, true); document.removeEventListener("pointerdown", swallow, true);
    document.removeEventListener("click", pick, true); document.removeEventListener("keydown", key, true);
  };
  const finish = (el) => { stop(); done(el ? spotOf(el) : null); };
  document.addEventListener("pointerover", over, true); document.addEventListener("pointerdown", swallow, true);
  document.addEventListener("click", pick, true); document.addEventListener("keydown", key, true);
  return stop;
}

let mounted = 0;

/**
 * Puts the belt on the page. Every option is optional:
 *   who()        → Promise of { name, email } or null: who is signed in (asked once)
 *   signIn()     → where Sign in goes (null: no Sign in)
 *   links        → [{ label, href }] in the account card, when signed in
 *   send(body)   → Promise of { signed }; rejects with the Error to show (see sendNote)
 *   sky          → { choices, fallback, apply(choice, shown) }; the choice is kept as bh-sky; false: no sky tool
 *   log          → { read(), isOff(), setOff(off) }: an action log the sender may attach
 *   draft        → { load(), save(text) }: the half-written note, kept across a reload
 *   point(done)  → a stop function: the page's own picker; done(label or null)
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
  const note = { kind: "bug", kindLabel: "", text: "", email: "", picked: null, attach: false, showLog: false, status: "idle", error: "", signed: false };
  const BUILD = {}, REFRESH = {};

  BUILD.sky = (el) => {
    const group = h("div", { class: "bh-belt__sky", role: "group", "aria-label": "Day or night" },
      sky.choices.map((s) => h("button", { type: "button", "data-sky": s, "aria-pressed": "false", onclick: () => chooseSky(s) }, s)));
    el.append(h("p", { class: "bh-belt__heading" }, "Day or night"), group, h("p", { class: "bh-belt__line" }, "Kept in this browser only."));
    REFRESH.sky = () => group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sky === choice)));
  };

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
        );
        return;
      }
      const href = opts.signIn ? opts.signIn() : null;
      put(el,
        h("p", { class: "bh-belt__heading" }, "You're not signed in"),
        h("p", { class: "bh-belt__line" }, "Signed in, your lockers and visualizers follow you to any device, and a note to us says it is really you."),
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
      h("button", { class: "bh-belt__linkish", type: "button", "aria-label": "Stop pointing at it", onclick: () => { note.picked = null; REFRESH.note(); } }, "×"));
    const point = h("button", { class: "bh-belt__btn bh-belt__point", type: "button", onclick: startPointing }, iconEl("target"), "Point at something on the page");

    const fromAccount = h("p", { class: "bh-belt__line" });
    const email = h("input", { type: "email", maxlength: "200", "aria-label": "Your email (optional)", placeholder: "Email (optional)", oninput: (e) => { note.email = e.target.value; } });
    const signInLink = h("a", { href: "#" }, "Sign in");
    const signedOut = h("div", null, email, h("p", { class: "bh-belt__line" }, "Signed in, a note tells us it is really you, which helps us trust it. You can send it without. ", signInLink));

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

    put(form, h("p", { class: "bh-belt__heading" }, "Feedback or a wish?"), kinds, kindLabel, box, picked, point, fromAccount, signedOut,
      opts.privacyLine ? h("p", { class: "bh-belt__line" }, opts.privacyLine) : null, ctxPart, logPart, error, h("div", { class: "bh-belt__send" }, sendBtn));
    el.append(form, sent);

    REFRESH.note = () => {
      const done = note.status === "sent";
      form.hidden = done; sent.hidden = !done;
      sentLine.textContent = note.signed ? "Sent from your account." : "Sent without an account.";
      kindLabel.hidden = note.kind !== "other";
      if (box.value !== note.text) box.value = note.text;
      picked.hidden = !note.picked; point.hidden = Boolean(note.picked);
      pickedText.textContent = note.picked || "";
      const signedIn = Boolean(account);
      fromAccount.hidden = !signedIn; signedOut.hidden = signedIn;
      fromAccount.replaceChildren(...(signedIn ? ["Sent from your account", account.email ? ", " : "", account.email ? h("b", null, account.email) : "", ", so we can answer you."] : []));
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

  function startPointing() {
    const done = (label) => {
      pointing = null;
      cards.note.hidden = false;
      if (label) note.picked = label;
      REFRESH.note();
      requestAnimationFrame(() => note.box?.focus());
    };
    cards.note.hidden = true;
    pointing = opts.point ? opts.point(done) : pickOnPage(root, done);
  }

  async function doSend() {
    if (!note.text.trim() || note.status === "sending") return;
    note.status = "sending"; note.error = ""; REFRESH.note();
    const body = noteBody({ kind: note.kind, kindLabel: note.kindLabel, text: note.text, picked: note.picked,
      email: account ? "" : note.email, route: opts.route ? opts.route() : location.pathname, log: opts.log && note.attach ? opts.log.read() : null,
      context: opts.context && note.sendContext ? (() => { try { return opts.context.read(); } catch { return []; } })() : null });
    try {
      if (!opts.send) throw new Error("Notes can't be sent from this page yet.");
      const r = await opts.send(body);
      note.signed = Boolean(r && r.signed);
      note.status = "sent"; note.text = ""; note.picked = null;
      opts.draft?.save("");
    } catch (e) {
      note.status = "error"; note.error = (e && e.message) || "That didn't go through.";
    }
    REFRESH.note();
  }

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
      if (media) (media.removeEventListener ? media.removeEventListener("change", onSystem) : media.removeListener(onSystem));
      root.remove();
    },
  };
  return api;
}
