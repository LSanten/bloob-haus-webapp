// @ts-check
/**
 * writing.js: the one way to write markdown in a Bloob Haus page (Leon, 588bed06, 2026-12-10: "let's
 * build a markdown writing engine so we can fine tune it across all visualizers"). The post office's
 * letter paper is the first to use it.
 *
 * A host gives it a plain <textarea> and a place for its bar. The text stays the note's own markdown,
 * the same characters Obsidian keeps; this only helps to write it:
 *   - Cmd or Ctrl with B, I, U and K: bold, italic, underlined, a link. The same key takes it away.
 *   - Enter carries a list on, and an empty item ends it. An address pasted over chosen words links them.
 *   - the bar: one quiet button that shows what is possible in its own writing (bold, italic, a link).
 *     It opens on a tap, and by itself the first time someone uses any of it (like Google's chat).
 *   - while nobody is typing, the paper can show the words as they will arrive; a click puts the
 *     cursor back where it was clicked, in the markdown (`show`). Only when there is something to show.
 *
 * Pure parts first (tests/visualizers/writing.test.js), then the browser part. Edited only here; the
 * post office copies it in. Self-contained on purpose: no imports.
 */

/** @typedef {{ text: string, start: number, end: number }} Edit the whole text, and what is chosen in it */

/** What each mark is written as. Underlining has no mark of its own in markdown; Obsidian writes <u>. */
export const MARKS = { bold: ["**", "**"], italic: ["*", "*"], under: ["<u>", "</u>"] };

/** The stretch of `text` between a and b without the spaces at its ends (a mark must touch its words).
 * @param {string} text @param {number} a @param {number} b @returns {[number, number]} */
function tight(text, a, b) {
  while (a < b && /\s/.test(text[a])) a++;
  while (b > a && /\s/.test(text[b - 1])) b--;
  return [a, b];
}

/**
 * Puts a mark around what is chosen, or takes it away when it is already there. With nothing chosen,
 * the cursor lands between the two marks.
 * @param {string} text @param {number} start @param {number} end @param {"bold"|"italic"|"under"} kind
 * @returns {Edit}
 */
export function mark(text, start, end, kind) {
  const [open, close] = MARKS[kind];
  let [a, b] = start === end ? [start, end] : tight(text, start, end);
  const before = text.slice(0, a), inside = text.slice(a, b), after = text.slice(b);
  // One star is not half of two: ** around it is bold, not italic.
  const lone = (/** @type {string} */ s, /** @type {"start"|"end"} */ edge) => kind !== "italic" || (edge === "end" ? /(^|[^*])(\*\*)*\*$/.test(s) : /^\*(\*\*)*([^*]|$)/.test(s));
  if (before.endsWith(open) && after.startsWith(close) && lone(before, "end") && lone(after, "start"))
    return { text: before.slice(0, -open.length) + inside + after.slice(close.length), start: a - open.length, end: b - open.length };
  if (inside.length > open.length + close.length && inside.startsWith(open) && inside.endsWith(close) && lone(inside, "start") && lone(inside, "end")) {
    const bare = inside.slice(open.length, -close.length);
    return { text: before + bare + after, start: a, end: a + bare.length };
  }
  return { text: before + open + inside + close + after, start: a + open.length, end: b + open.length };
}

/** A whole web address and nothing else. @param {string} s */
export const isAddress = (s) => /^(https?:\/\/|mailto:)[^\s<>"]+$/i.test(String(s).trim());

/**
 * Makes what is chosen a link. Words chosen: the cursor goes where the address belongs. An address
 * chosen: it goes where the words belong. `address` (from a paste) fills it in at once.
 * @param {string} text @param {number} start @param {number} end @param {string} [address]
 * @returns {Edit}
 */
export function link(text, start, end, address = "") {
  const [a, b] = start === end ? [start, end] : tight(text, start, end);
  const chosen = text.slice(a, b);
  const to = address.trim().replace(/\(/g, "%28").replace(/\)/g, "%29");
  const before = text.slice(0, a), after = text.slice(b);
  if (!to && isAddress(chosen)) return { text: `${before}[](${chosen})${after}`, start: a + 1, end: a + 1 };
  const words = chosen.replace(/([[\]])/g, "\\$1");
  const out = `${before}[${words}](${to})${after}`;
  if (!words) return { text: out, start: a + 1, end: a + 1 };
  const into = a + words.length + 3;
  return to ? { text: out, start: into + to.length + 1, end: into + to.length + 1 } : { text: out, start: into, end: into };
}

const LIST = /^(\s*)([-*+]|\d{1,3}[.)])(\s+)/;
/** Where the lines touched by a..b begin and end. @param {string} text @param {number} a @param {number} b @returns {[number, number]} */
function lineSpan(text, a, b) {
  const s = text.lastIndexOf("\n", a - 1) + 1;
  let e = text.indexOf("\n", b > a && text[b - 1] === "\n" ? b - 1 : b);
  if (e < 0) e = text.length;
  return [s, e];
}

/**
 * The lines chosen become a list, a heading or a quote; asked again, plain lines.
 * @param {string} text @param {number} start @param {number} end @param {"list"|"heading"|"quote"} kind
 * @returns {Edit}
 */
export function lines(text, start, end, kind) {
  const [s, e] = lineSpan(text, start, end);
  const put = { list: "- ", heading: "## ", quote: "> " }[kind];
  const has = { list: LIST, heading: /^#{1,6}\s+/, quote: /^>\s?/ }[kind];
  const rows = text.slice(s, e).split("\n");
  const full = rows.filter((r) => r.trim());
  const off = full.length > 0 && full.every((r) => has.test(r));
  const now = rows.map((r) => (off ? r.replace(has, "") : !r.trim() && rows.length > 1 ? r : has.test(r) ? r : put + r.replace(kind === "quote" ? /^$/ : /^(#{1,6}\s+|[-*+]\s+)/, ""))).join("\n");
  const out = text.slice(0, s) + now + text.slice(e);
  const end2 = Math.max(s, end + now.length - (e - s));
  return { text: out, start: start === end ? end2 : s, end: end2 };
}

/**
 * Enter inside a list: the next item, or the end of the list when this one is empty. Null when it is
 * not in a list, so the browser's own Enter happens.
 * @param {string} text @param {number} at
 * @returns {Edit | null}
 */
export function enter(text, at) {
  const s = text.lastIndexOf("\n", at - 1) + 1;
  const row = text.slice(s, at);
  const m = LIST.exec(row);
  if (!m) return null;
  let e = text.indexOf("\n", at); if (e < 0) e = text.length;
  if (!text.slice(s + m[0].length, e).trim()) return { text: text.slice(0, s) + text.slice(e), start: s, end: s };
  const n = /^\d+/.exec(m[2]);
  const next = `\n${m[1]}${n ? `${+n[0] + 1}${m[2].slice(n[0].length)}` : m[2]}${m[3]}`;
  return { text: text.slice(0, at) + next + text.slice(at), start: at + next.length, end: at + next.length };
}

/** Which of the helps a key asks for, if any. @param {{ key: string, metaKey?: boolean, ctrlKey?: boolean, altKey?: boolean, shiftKey?: boolean }} e */
export function keyFor(e) {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return null;
  return /** @type {"bold"|"italic"|"under"|"link"|undefined} */ ({ b: "bold", i: "italic", u: "under", k: "link" }[String(e.key).toLowerCase()]) ?? null;
}

/** Does this text use any of it? Decides whether the bar opens by itself and the paper has something to show. @param {string} text */
export function formatted(text) {
  return /\*\*[^\s*][^\n]*?\*\*|(^|[^*\w])\*[^\s*][^*\n]*\*(?!\*)|(^|[^_\w])_[^\s_][^_\n]*_(?![_\w])|<u>[^\n]*?<\/u>|~~[^\s~][^\n]*?~~|\[[^\]\n]+\]\([^)\s]+\)|(^|\n)\s*([-*+]|\d{1,3}[.)])\s+\S|(^|\n)#{1,6}\s+\S|(^|\n)>\s?\S|https?:\/\/\S/.test(String(text));
}

/**
 * Where in the markdown the n-th letter or digit of the words as shown sits: how a click on the shown
 * words finds its place in the text. Marks and addresses in the text are not part of what is shown.
 * @param {string} text the markdown @param {number} n letters and digits before the click
 */
export function placeOf(text, n) {
  const word = /[\p{L}\p{N}]/u;
  let left = n, i = 0;
  if (left <= 0) { const m = /^(\s*(#{1,6}|[-*+]|>|\d{1,3}[.)])\s+|[*_<[]+)*/.exec(text); return m ? m[0].length : 0; }
  while (i < text.length) {
    if (text.startsWith("](", i)) { const z = text.indexOf(")", i); if (z > 0) { i = z + 1; continue; } }
    const tag = /^<\/?u>/.exec(text.slice(i, i + 4));
    if (tag) { i += tag[0].length; continue; }
    if (i === 0 || text[i - 1] === "\n") { const num = /^\s*\d{1,3}[.)]\s+/.exec(text.slice(i, i + 12)); if (num) { i += num[0].length; continue; } }
    const ch = String.fromCodePoint(/** @type {number} */ (text.codePointAt(i)));
    i += ch.length;
    if (word.test(ch) && --left === 0) return i;
  }
  return text.length;
}

// ---- the browser part ------------------------------------------------------------------------

const ICON = {
  list: '<path d="M9 7h11M9 12h11M9 17h11"/><circle cx="4.5" cy="7" r="1.1" fill="currentColor"/><circle cx="4.5" cy="12" r="1.1" fill="currentColor"/><circle cx="4.5" cy="17" r="1.1" fill="currentColor"/>',
  heading: '<path d="M6 5v14M17 5v14M6 12h11"/>',
  quote: '<path d="M5 6v12M10 8h10M10 12h10M10 16h6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
};
const svg = (/** @type {string} */ body) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");

/**
 * Helps someone write in `box`.
 * @param {HTMLTextAreaElement} box
 * @param {object} [opts]
 * @param {HTMLElement} [opts.bar] where the bar goes; its height is kept from the start, so nothing moves when it opens
 * @param {{ id: string, label: string, icon: string, act: () => void }[]} [opts.tools] the host's own buttons (a picture); icon is the host's SVG string
 * @param {(text: string) => string} [opts.render] the words as they will arrive, as HTML the host's renderer made safe; left out, the paper never shows them
 * @param {HTMLElement} [opts.show] where they are shown: an element the host lays exactly over the box
 * @returns {{ sync(): void, destroy(): void }} sync: the host put other text in the box itself
 */
export function mountWriting(box, opts = {}) {
  const { bar, show } = opts;
  let open = false;

  /** Puts an edit in as typing, so the browser's own undo takes it back. @param {Edit | null} e */
  function put(e) {
    if (!e) return;
    const was = box.value;
    if (e.text !== was) {
      let a = 0; const most = Math.min(was.length, e.text.length);
      while (a < most && was[a] === e.text[a]) a++;
      let z = 0; while (z < most - a && was[was.length - 1 - z] === e.text[e.text.length - 1 - z]) z++;
      box.focus({ preventScroll: true });
      box.setSelectionRange(a, was.length - z);
      const piece = e.text.slice(a, e.text.length - z);
      const typed = piece ? document.execCommand("insertText", false, piece) : document.execCommand("delete");
      if (!typed || box.value !== e.text) {   // a browser without it: the same change, only undo is lost
        const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
        set?.call(box, e.text);
        box.dispatchEvent(new Event("input", { bubbles: true }));
      }
    } else box.focus({ preventScroll: true });
    box.setSelectionRange(e.start, e.end);
  }
  const act = (/** @type {string} */ what) => {
    const t = box.value, a = box.selectionStart, b = box.selectionEnd;
    put(what === "link" ? link(t, a, b) : what === "bold" || what === "italic" || what === "under" ? mark(t, a, b, what) : lines(t, a, b, /** @type {"list"|"heading"|"quote"} */ (what)));
    reveal();
  };

  /** @param {KeyboardEvent} e */
  const onKey = (e) => {
    if (e.isComposing) return;
    const what = keyFor(e);
    if (what) { e.preventDefault(); act(what); return; }
    if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && box.selectionStart === box.selectionEnd) {
      const next = enter(box.value, box.selectionStart);
      if (next) { e.preventDefault(); put(next); }
    }
  };
  /** @param {ClipboardEvent} e */
  const onPaste = (e) => {
    const words = e.clipboardData?.getData("text/plain") ?? "";
    if (!isAddress(words)) return;
    const a = box.selectionStart, b = box.selectionEnd;
    if (a !== b && !isAddress(box.value.slice(a, b))) { e.preventDefault(); put(link(box.value, a, b, words)); }
    reveal();
  };
  const onInput = () => { if (!open && formatted(box.value)) reveal(); };

  // ---- the bar: what is possible, shown in its own writing ------------------------------------
  /** @type {HTMLElement | null} */ let tease = null;
  /** @type {HTMLElement | null} */ let row = null;
  const button = (/** @type {string} */ label, /** @type {string} */ inside, /** @type {() => void} */ go, cls = "") => {
    const b = document.createElement("button");
    b.type = "button"; b.className = `bh-write__btn${cls ? ` ${cls}` : ""}`; b.title = label; b.setAttribute("aria-label", label);
    b.innerHTML = inside;   // this file's own signs, or the host's own icon; never anyone's words
    b.addEventListener("pointerdown", (e) => e.preventDefault());   // the cursor stays in the text
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", go);
    return b;
  };
  function reveal() {
    if (open || !row || !tease) return;
    open = true; tease.hidden = true; row.hidden = false;
  }
  if (bar) {
    const cmd = isMac() ? "⌘" : "Ctrl+";
    bar.classList.add("bh-write");
    tease = document.createElement("div"); tease.className = "bh-write__tease";
    const more = button("Show how to format", "<b>bold</b> <i>italic</i> <u>link</u> <span>• list</span>", () => { reveal(); box.focus({ preventScroll: true }); }, "bh-write__more");
    tease.append(more);
    row = document.createElement("div"); row.className = "bh-write__row"; row.hidden = true;
    row.setAttribute("role", "toolbar"); row.setAttribute("aria-label", "Formatting");
    row.append(
      button(`Bold (${cmd}B)`, "<b>B</b>", () => act("bold")),
      button(`Italic (${cmd}I)`, "<i>I</i>", () => act("italic")),
      button(`Underline (${cmd}U)`, "<u>U</u>", () => act("under")),
      button(`Link (${cmd}K)`, svg(ICON.link), () => act("link")),
      button("List", svg(ICON.list), () => act("list")),
      button("Heading", svg(ICON.heading), () => act("heading")),
      button("Quote", svg(ICON.quote), () => act("quote")),
    );
    bar.append(tease, row);
    for (const t of opts.tools ?? []) bar.append(button(t.label, t.icon, t.act, "bh-write__own"));
  }

  // ---- the words as they will arrive, while nobody is typing ----------------------------------
  function shown() {
    if (!show || !opts.render) return;
    const on = document.activeElement !== box && formatted(box.value);
    if (on) { show.innerHTML = opts.render(box.value); show.scrollTop = box.scrollTop; }
    show.hidden = !on;
    box.classList.toggle("is-shown", on);
  }
  /** A click on the shown words: back to the text, the cursor where it was clicked. A link is for the
   * reader; here it is words like any other. @param {MouseEvent} e */
  const onShown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.target instanceof Element && e.target.closest("a[href]")) return;   // try the link
    e.preventDefault();
    if (!show) return;
    /** @type {any} */ const d = document;
    const at = d.caretPositionFromPoint ? d.caretPositionFromPoint(e.clientX, e.clientY) : null;
    const r = at ? { startContainer: at.offsetNode, startOffset: at.offset } : d.caretRangeFromPoint ? d.caretRangeFromPoint(e.clientX, e.clientY) : null;
    let n = -1;
    if (r && show.contains(r.startContainer)) {
      const upTo = document.createRange(); upTo.setStart(show, 0); upTo.setEnd(r.startContainer, r.startOffset);
      n = (upTo.toString().match(/[\p{L}\p{N}]/gu) ?? []).length;
    }
    const top = show.scrollTop;
    box.focus({ preventScroll: true });
    const p = n < 0 ? box.value.length : placeOf(box.value, n);
    box.setSelectionRange(p, p);
    box.scrollTop = top;
  };

  box.addEventListener("keydown", onKey);
  box.addEventListener("paste", onPaste);
  box.addEventListener("input", onInput);
  box.addEventListener("focus", shown);
  box.addEventListener("blur", shown);
  show?.addEventListener("click", onShown);
  const sync = () => { if (formatted(box.value)) reveal(); shown(); };
  sync();
  return {
    sync,
    destroy() {
      box.removeEventListener("keydown", onKey); box.removeEventListener("paste", onPaste); box.removeEventListener("input", onInput);
      box.removeEventListener("focus", shown); box.removeEventListener("blur", shown); show?.removeEventListener("click", onShown);
      box.classList.remove("is-shown");
      if (bar) { bar.replaceChildren(); bar.classList.remove("bh-write"); }
      if (show) { show.replaceChildren(); show.hidden = true; }
    },
  };
}
