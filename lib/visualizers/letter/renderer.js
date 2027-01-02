// @ts-check
/**
 * renderer.js — the letter's envelope, drawn in glassine (2026-11-12): a see-through envelope
 * with one thin line, a perforated stamp, a postmark, and the outside typed on it. Pure: envelope
 * in, HTML string out; no DOM, no files, no imports. Its look lives in styles.css beside this file.
 *
 * THIS FILE'S HOME IS bloob-haus-webapp/lib/visualizers/letter/ (one home for drawing code,
 * 2026-11-16). The post office (bloob-haus-cloud) carries a copy that its deploy refreshes; edit it
 * here, never there. It was born in the cloud as app/src/shapes/letter/closed.ts. Keep it free of
 * anything only one host has, so the copy works as it is.
 *
 * Drawn by a server (the post office's gate, link previews, a locker's spine), by a browser (the
 * tear) and by the visualizer editor. Design page: https://claude.ai/artifact/9G2843mxE3i5RzhR4mMjwh
 * (private to Leon).
 *
 * Same envelope, same picture, including the shape of its tear: every letter tears its own way,
 * always the same way, because the tear is seeded from the envelope itself.
 */

/**
 * The outside of a letter: its frontmatter, flat, every value a string. The writer's own keys
 * (to, from, timing, intention, need, envelope_note, anything else), the day it was written
 * (date_created), and the marks a post office stamps on the served copy (date_postmarked, fetched,
 * opened). A value may hold line breaks (\n): what is typed at the top of the envelope (intention,
 * need, envelope_note, own keys) then starts a new line there, and still wraps within each line.
 * @typedef {Record<string, string>} Envelope
 */
/**
 * The inside of a letter, for a host that already holds it opened (the reader's browser, after
 * unsealing; an editor, where nothing is sealed). Optional everywhere, and only ever drawn on the
 * paper that shows once the envelope is torn open: a sealed face and the link preview's picture
 * never take it, so a server with no key draws exactly what it always drew.
 *  - html:  the paper's words, already safe HTML (paper.js renderPaperBody). The part of the paper
 *           that sticks out of the envelope then carries the letter's beginning, set like the top
 *           of the open sheet, as a teaser; inside the envelope the paper stays blank. The paper is
 *           as long as the letter is, up to the envelope's height.
 *  - date:  the paper's date line, when the host writes its own on the open sheet (a haus does);
 *           left out, it is the envelope's date_created, as on the sheet.
 *  - lines: without words, about how many lines the letter has, so the blank paper is that long.
 *  - holds: what lies in a pouch. Left out: nobody here knows, and the cloth is drawn closed to the eye.
 * @typedef {{ html?: string, date?: string, lines?: number, holds?: Held[] }} Inside
 */
/**
 * One thing in a pouch: a link, its name, and its own outside as safe HTML, drawn by the host. Without
 * `html` it is a slip with its name. A round one is drawn round.
 * @typedef {{ name: string, href?: string, html?: string, round?: boolean }} Held
 */
/** @typedef {[number, number]} Pt */
/** A line of the outside: an optional muted label ("to:") and what the writer wrote. @typedef {{ label?: string, text: string }} Said */
/** @typedef {{ k?: boolean, t: string }} Part */
/** @typedef {{ y: number, x: number, parts: Part[] }} Line */

/**
 * What a letter is wrapped in: the one key that says it, in the one place that names it. Left out, or a
 * word this file doesn't know, it is the envelope, so every letter there is stays as it is.
 * A draft (2027-01-01): the word itself is not agreed yet.
 */
export const WRAPPING = "wrapping";
/** @param {Envelope | undefined} env @returns {"pouch" | "envelope"} */
export function wrappingOf(env) { return String(env?.[WRAPPING] ?? "").trim().toLowerCase() === "pouch" ? "pouch" : "envelope"; }
/**
 * Something round lies in the envelope and presses its paper out. Only the writer can say so: the
 * outside is never worked out from what is inside. (`bloob-*` keys are never typed.) A draft too.
 */
export const BUMPED = "bloob-bump";

/** Keys drawn in their own places above, or never drawn: the machinery and the post office's marks. */
const PLACED = new Set([WRAPPING, "to", "from", "date_created", "date_postmarked", "timing", "stamp", "intention", "need", "envelope_note", "fetched", "opened", "bloob-shape"]);
// `bloob-*` is the system's own bookkeeping (bloob-shape, and bloob-copied-from on letters from the
// copy-on-reply era): sealed into old letters, never something the writer said.
/** @param {string} k */
const hidden = (k) => PLACED.has(k) || k.startsWith("sealed-") || k.startsWith("mark_") || k.startsWith("bloob");

/** How many taps tear a letter open (U17). The host counts them; this only draws them. */
export const TEARS = 3;

/** Own timing words that still fit on the stamp; longer ones are typed on the envelope instead. */
const STAMP_WORDS_MAX = 30;

/** @param {string} s @returns {string} */
function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
/** @param {number} n */
const f1 = (n) => n.toFixed(1);

/** A small seeded random, so the tear is part of the envelope and not of the moment. @param {Envelope} env @returns {number} */
function seedOf(env) {
  const s = [env.to, env.from, env.date_created, env["sealed-id"]].join("|");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** @param {number} seed @returns {() => number} */
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The flap lines every envelope carries, for a builder that draws the envelope it is writing on. */
export const FLAP_LINES = `<svg class="bh-env__lines" viewBox="0 0 320 200" preserveAspectRatio="none" aria-hidden="true">` +
  `<path class="flap" d="M0 0 L160 112 L320 0"></path><path class="flap" d="M0 200 L134 98 M320 200 L186 98"></path>` +
  `<path class="fiber-soft" d="M16 150 C 70 138, 124 160, 196 146 M206 186 C 236 176, 268 184, 306 170 M40 50 C 60 70, 66 88, 98 98"></path></svg>`;

/**
 * The tear along the top: 41 points across the 320-wide envelope, about 20 down, with fibers.
 * @param {Envelope} env
 * @returns {{ pts: Pt[], fibers: [number, number, number, number][] }}
 */
function tearOf(env) {
  const r = rng(seedOf(env)), ph = r() * 6;
  /** @type {Pt[]} */
  const pts = [];
  for (let i = 0; i <= 40; i++) pts.push([i * 8, 19 + Math.sin(i * 0.45 + ph) * 2.2 + Math.sin(i * 1.6 + ph * 2) * 1.1 + (r() - 0.5) * 2.6]);
  /** @type {[number, number, number, number][]} */
  const fibers = [];
  pts.forEach((p, i) => {
    // A fiber ends inside the envelope's width: the first one used to poke out past its left side
    // (Leon, 2026-11-15). Clamped after drawing the random, so every other fiber stays where it was.
    const inside = (/** @type {number} */ x) => Math.min(320, Math.max(0, x));
    if (i % 2 === 0) fibers.push([p[0], p[1], inside(p[0] + (r() - 0.5) * 6), p[1] - 2 - r() * 4]);
    if (i % 3 === 1) fibers.push([p[0], p[1], inside(p[0] + (r() - 0.5) * 5), p[1] + 1.5 + r() * 3]);
  });
  return { pts, fibers };
}

/**
 * Everything above the tear goes: the envelope is clipped along it (and 24px out, for the halo).
 * Heights in cqi, not %, so the tear stays the same strip along the top when an envelope with a
 * lot written on it grows taller (62.5cqi is the envelope's height at its 320:200 shape).
 * `strip` is the other half of the same cut: what the last tear lets go. Each half keeps the torn line.
 * @param {Pt[]} pts
 * @param {boolean} [strip]
 * @returns {string}
 */
function clipAlong(pts, strip = false) {
  const out = pts.map((p, i) => {
    const x = i === 0 ? "-24px" : i === pts.length - 1 ? "calc(100% + 24px)" : `${(p[0] / 3.2).toFixed(2)}%`;
    return `${x} ${(p[1] * 0.3125 + (strip ? 0.25 : -0.25)).toFixed(2)}cqi`;
  });
  if (strip) return `polygon(${["-24px -24px", "calc(100% + 24px) -24px", ...out.reverse()].join(", ")})`;
  return `polygon(${[...out, "calc(100% + 24px) calc(100% + 24px)", "-24px calc(100% + 24px)"].join(", ")})`;
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
/** @param {Envelope} env @returns {string} */
function postmark(env) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(env.date_postmarked ?? "");
  if (!m) return "";
  const id = `bh-pm-${seedOf(env).toString(36)}`;
  // The ring on the stamp's lower corner, its wavy lines trailing off to the right like a real
  // cancellation, clear of the stamp's words and of what is typed on the left.
  return `<svg class="bh-env__postmark bh-postmark" viewBox="0 0 120 60" role="img" aria-label="Postmarked ${m[1]}-${m[2]}-${m[3]}">` +
    `<path class="wave" d="M50 20 q 6 -4 12.5 0 t 12.5 0 t 12.5 0 t 12.5 0 M50 28 q 6 -4 12.5 0 t 12.5 0 t 12.5 0 t 12.5 0 M50 36 q 6 -4 12.5 0 t 12.5 0 t 12.5 0 t 12.5 0 M50 44 q 6 -4 12.5 0 t 12.5 0 t 12.5 0 t 12.5 0"></path>` +
    `<circle cx="24" cy="30" r="24"></circle><circle cx="24" cy="30" r="15.5"></circle>` +
    `<path id="${id}" class="arc" d="M 4.5 30 a 19.5 19.5 0 0 1 39 0"></path>` +
    `<text class="ring"><textPath href="#${id}" startOffset="50%">BLOOB HAUS POST</textPath></text>` +
    `<text class="day" x="24" y="29">${+m[3]} ${MONTHS[+m[2] - 1]}</text><text class="year" x="24" y="36.5">${m[1]}</text></svg>`;
}

/**
 * The stamp carries the timing (Leon, 2026-11-12: "the no rush, open whenever stamp … the way they
 * used to exist in the realistic mockup", the 2026-11-04 draft): a moon for no rush, a sun for
 * please open soon, the writer's own words under a heart. No timing: the plain stamp, a leaf.
 * Drawn in lines; its words are in its accessible name too, since the picture is not text.
 */
const PIC = {
  leaf: "M28 44 C 17 35, 17 21, 28 13 C 39 21, 39 35, 28 44 Z M28 44 L28 17 M28 26 L23 22 M28 33 L33 29",
  moon: "M33 12 A 13 13 0 1 0 38 35 A 10.5 10.5 0 1 1 33 12 Z",
  sun: "M28 19.5 m -6.5 0 a 6.5 6.5 0 1 0 13 0 a 6.5 6.5 0 1 0 -13 0 M28 6.5 L28 9.5 M28 29.5 L28 32.5 M15 19.5 L18 19.5 M38 19.5 L41 19.5 M18.8 10.3 L20.9 12.4 M35.1 26.6 L37.2 28.7 M18.8 28.7 L20.9 26.6 M35.1 12.4 L37.2 10.3",
  heart: "M28 36 C 14 27, 14 15, 21.5 13.5 C 25 13, 27 15, 28 17.5 C 29 15, 31 13, 34.5 13.5 C 42 15, 42 27, 28 36 Z",
};
/** @type {Record<string, { pic: keyof typeof PIC, words: string[], sub: string }>} */
const PRESET_STAMP = {
  "no-rush": { pic: "moon", words: ["NO RUSH"], sub: "open whenever" },
  "please-open-soon": { pic: "sun", words: ["OPEN SOON"], sub: "please" },
};
/** Words onto at most three short lines, whole words only. @param {string} text @returns {string[]} */
function stampLines(text) {
  /** @type {string[]} */
  const out = [];
  for (const w of text.trim().split(/\s+/)) {
    const last = out.length - 1;
    if (last >= 0 && (out[last] + " " + w).length <= 12) out[last] += " " + w; else out.push(w);
  }
  return out;
}
/** The stamp alone: the timing drawn (a builder shows it while the writer chooses). @param {string | undefined} timing @returns {string} */
export function renderStamp(timing) { return stamp(timing); }

/**
 * The envelope's paper itself: flap lines and the stamp (its grain is the look's, in styles.css). ONE function, drawn by renderClosed
 * and by the builder (EnvelopeWriter), so the envelope being written on and the envelope that
 * arrives are the same drawing by construction, not by two copies kept alike (triage 4589062a:
 * "ideally use the same visualization engine for the builder GUI as for the finished object").
 * `extra` is what only a sent letter has drawn into the paper (the tear's strip).
 * @param {number} seed
 * @param {string | undefined} timing
 * @returns {string}
 */
export function renderEnvelopePaper(seed, timing) { return frame(seed, timing, ""); }
/** @param {number} seed @param {string | undefined} timing @param {string} extra @returns {string} */
function frame(seed, timing, extra) {
  return FLAP_LINES + extra + stamp(timing);
}

/** @param {string | undefined} timing @returns {string} */
function stamp(timing) {
  const preset = timing && Object.hasOwn(PRESET_STAMP, timing) ? PRESET_STAMP[timing] : null;
  const own = !preset && timing && timing.length <= STAMP_WORDS_MAX ? timing : "";
  const pic = preset ? preset.pic : own ? "heart" : "leaf";
  const words = preset ? preset.words : own ? stampLines(own) : [];
  const sub = preset?.sub ?? "";
  const label = preset ? `A stamp: ${preset.words.join(" ").toLowerCase()}, ${sub}` : own ? `A stamp: ${own}` : "A stamp";
  const size = own ? (words.length > 1 || own.length > 10 ? 5.6 : 7) : words.join(" ").length > 7 ? 5.8 : 7;
  const y0 = 48 - (words.length - 1) * (size + 1) - (sub ? 4 : 0);
  const text = words.map((w, i) => `<text class="words" x="28" y="${f1(y0 + i * (size + 1))}" font-size="${size}">${esc(w)} </text>`).join("") +
    (sub ? `<text class="sub" x="28" y="${f1(y0 + words.length * (size + 1) + 0.5)}">${esc(sub)}</text>` : "");
  return `<svg class="bh-env__stamp bh-stamp${words.length ? " bh-stamp--words" : ""}" viewBox="0 0 56 68" role="img" aria-label="${esc(label)}">` +
    `<rect class="perf" x="2" y="2" width="52" height="64"></rect><rect class="hair" x="7.5" y="7.5" width="41" height="53"></rect>` +
    `<path class="pic" d="${PIC[pic]}"${words.length ? ` transform="translate(${f1(28 * 0.2)} 0) scale(0.8)"` : ""}></path>${text}</svg>`;
}

/**
 * Everything this needs is in the envelope's own YAML — that is the rule: the file is the object,
 * and looking at it is enough to know its state, the way looking at a real letter is.
 * A host that holds the opened letter may also pass its inside (see Inside): it shows only on the
 * paper of an envelope that is already open, never on a sealed one.
 * @param {Envelope} env
 * @param {Inside} [inside]
 * @returns {string}
 */
export function renderClosed(env, inside) {
  return draw(env, env.opened ? TEARS : 0, inside);
}

/**
 * The frames between closed and open (U17): the same envelope, torn `tears` of TEARS of the way
 * along its top, left to right. Pure, like renderClosed. A transition, not a state: nothing about
 * the letter changes until the host's last tap actually opens it, so this never says "opened".
 * The last frame lets the torn strip float away (styles.css animates it once, on arrival).
 * @param {Envelope} env
 * @param {number} tears
 * @param {Inside} [inside]
 * @returns {string}
 */
export function renderTearing(env, tears, inside) {
  return draw(env, Math.min(Math.max(tears, 0), TEARS), inside);
}

/**
 * The other side of the same envelope (2026-11-15, the letter that turns): what you see when you
 * turn it over. Pure, like renderClosed, and in the same state: sealed, torn `tears` of the way, or
 * opened, read from the envelope unless a tear in progress is passed in.
 *
 * A real back, not the front seen through the paper (Leon, 2026-11-15: "it should have a different
 * back. and maybe read bloob haus encrypted post office"): the flap lying on the body, two layers
 * of glassine and so a touch more opaque; the seams of the pocket; a small seal with a lock where
 * the flap closes; and the office's own line along the bottom. Nothing of the writer's is on it.
 * A picture only (aria-hidden): the front has the words for the ear.
 */
export const BACK_WORDS = "bloob haus \u00b7 encrypted post office";
/**
 * @param {Envelope} env
 * @param {number} [tears] how far it is torn; read from the envelope when left out
 * @param {Inside} [inside] only so the paper is as long as on the front; its words face the front and are not shown here
 * @returns {string}
 */
export function renderBack(env, tears = env.opened ? TEARS : 0, inside) {
  if (wrappingOf(env) === "pouch") return pouch(env, inside, true);
  const p = pieces(env, Math.min(Math.max(tears, 0), TEARS), inside);
  const mirrored = p.tear.pts.map((q) => /** @type {Pt} */ ([320 - q[0], q[1]])).reverse();
  const clip = p.done ? ` style="clip-path:${clipAlong(mirrored)}"` : "";
  // No `envelope` classes here: those name the letter itself, once, and that is its front.
  return `<figure class="bh-env bh-env--back" data-state="${p.opened ? "opened" : p.t > 0 ? "tearing" : "sealed"}" data-tears="${p.t}" aria-hidden="true">${p.peek}` +
    `<div class="bh-env__body"${clip}>` +
    `<svg class="bh-env__lines bh-env__lines--back" viewBox="0 0 320 200" preserveAspectRatio="none">` +
    `<path class="flap-paper" d="M0 0 L160 112 L320 0 Z"></path><path class="flap" d="M0 0 L160 112 L320 0"></path>` +
    `<path class="seam" d="M0 200 L134 98 M320 200 L186 98"></path></svg>` +
    p.rip.replace(`class="bh-env__rip"`, `class="bh-env__rip bh-env__rip--back"`) +
    `<svg class="bh-env__seal" viewBox="0 0 40 40"><circle class="disc" cx="20" cy="20" r="15"></circle><circle class="ring" cx="20" cy="20" r="11.6"></circle>` +
    `<path class="lock" d="M14.5 19 h11 v8 h-11 Z M16.8 19 v-2.6 a3.2 3.2 0 0 1 6.4 0 v2.6 M20 22.2 v2"></path></svg>` +
    `<p class="bh-env__office">${esc(BACK_WORDS)}</p>` +
    `</div></figure>`;
}

/** Everything both sides are drawn from: one reading of the envelope, so they cannot disagree. @param {Envelope} env @param {number} t @param {Inside} [inside] */
function pieces(env, t, inside) {
  const opened = Boolean(env.opened);
  const tearing = !opened && t > 0;
  const done = t >= TEARS;
  // No dates are typed on the outside (Leon, 2026-11-12): the day it was sent is the postmark's, and
  // the day it was written belongs to the letter inside, at the top of the paper (Steph's two dates). Only what the writer filled in is drawn, and all of it (Leon, 2026-11-12: in
  // the locker "I should be able to read the other things on the letter"): long lines wrap and the
  // envelope grows, nothing is cut to "…" or counted away.
  const timing = env.timing ?? env.stamp;   // `stamp` is the name before 2026-09-24
  const { said, who } = outsideWords(env, timing);
  // Whether it is sealed, being torn, or opened shows in the drawing itself (the whole flap, the
  // tear, the paper peeking out), so the words are for screen readers only (Leon, 2026-11-12:
  // "I can just see visually that a letter has been opened"; everything seen has words for the ear).
  const status = opened ? "opened" : tearing ? (done ? "torn open" : "tearing open") : "sealed, not opened yet";
  const cls = opened ? "opened" : tearing ? "sealed envelope-tearing" : "sealed";

  const tear = tearOf(env);
  const upto = (320 * t) / TEARS;
  const along = tear.pts.filter((p) => p[0] <= upto + 0.01);
  const tearLine = t > 0 && along.length > 1 ? `<path class="tear" d="M${along.map((p) => `${f1(p[0])} ${f1(p[1])}`).join(" L")}"></path>` : "";
  const fibers = t > 0 ? tear.fibers.filter((f) => f[0] <= upto).map((f) => `<line class="fiber" x1="${f1(f[0])}" y1="${f1(f[1])}" x2="${f1(f[2])}" y2="${f1(f[3])}"></line>`).join("") : "";
  const rip = t > 0 ? `<svg class="bh-env__rip" viewBox="0 0 320 40" preserveAspectRatio="none" aria-hidden="true">${tearLine}${fibers}</svg>` : "";
  // Torn all the way, or opened: the paper peeks out above the torn edge (from the last tear on,
  // 2026-11-15, so the paper that is then taken out is already there to be seen). Blank, because
  // this is drawn without a key.
  // this is drawn without a key; a host that holds the opened letter passes its inside (peekOf).
  const peek = opened || done ? peekOf(env, inside) : "";
  const drawing = face(env, said, who, timing, false);
  return { t, opened, done, status, cls, tear, peek, rip, drawing };
}

/**
 * The paper in the envelope: blank and short when nothing is known of the inside (the default, and
 * all a server can draw); as long as the letter when the host says how long; and with the letter's
 * beginning on it, set as a small copy of the open sheet's top, when the host holds the words.
 * The words are real text, and only on the part that sticks out: the look (styles.css) fades them
 * out just above the torn edge, so inside the envelope the paper shows through the glassine blank
 * and nothing crosses the envelope's own words.
 * @param {Envelope} env
 * @param {Inside} [inside]
 * @returns {string}
 */
function peekOf(env, inside) {
  if (inside?.html) {
    const day = inside.date ?? env.date_created;
    const date = day ? `<p class="bh-paper__date">${esc(day)}</p>` : "";
    return `<div class="bh-env__peek bh-env__peek--paper"><div class="bh-env__sheet">${date}<div class="note-body bh-paper__body">${inside.html}</div></div></div>`;
  }
  const lines = Number(inside?.lines);
  // the sheet's top and bottom margins plus its lines, in the envelope's own cqi (see styles.css)
  const long = lines > 0 ? ` style="--bh-peek-h:${f1(Math.max(PEEK_MIN, 10.8 + lines * 3.8))}cqi"` : "";
  return `<div class="bh-env__peek"${long} aria-hidden="true"></div>`;
}
/** The shortest a paper of known length is drawn, in cqi: it still reaches into the envelope. */
const PEEK_MIN = 16;

/** @param {Envelope} env @param {number} t @param {Inside} [inside] @returns {string} */
function draw(env, t, inside) {
  if (wrappingOf(env) === "pouch") return pouch(env, inside, false);
  const p = pieces(env, t, inside);
  const clip = p.done ? ` style="clip-path:${clipAlong(p.tear.pts)}"` : "";
  // The strip that floats off is the envelope's own top, not a drawing of a strip: the same paper,
  // round corners, grain, folds and halo, cut along the same tear (Leon, 2026-12-15: "it should just
  // exactly look the same the way that part that was torn off looked"). No words or marks reach up there.
  const ghost = p.done && !p.opened
    ? `<div class="bh-env__body bh-env__body--drawn bh-env__ghost" aria-hidden="true" style="clip-path:${clipAlong(p.tear.pts, true)}">${barePaper(env)}${p.rip}</div>`
    : "";
  return `<figure class="bh-env envelope envelope-${p.cls}" data-tears="${p.t}">${p.peek}` +
    `<div class="bh-env__body bh-env__body--drawn"${clip}>${p.drawing}${p.rip}<p class="bh-env__status">A letter, ${p.status}.</p></div>${ghost}</figure>`;
}

/*
 * The outside as ONE SVG (Leon, 2026-11-15: "ideally I just want to work with the same visualizer").
 * The page draws it, and so does a picture printer with no browser (resvg, the link preview), so
 * the preview IS the letter. Words are real SVG text: people can select them and screen readers
 * read them; decoration is aria-hidden, the stamp and postmark are labelled images.
 * Everything is measured in the envelope's own 320 units, so it is one drawing at every size
 * (ui-principles #5). Words wrap by counting characters, exact because the font is monospaced
 * (0.6 em advance), and the envelope grows instead of cutting anything to "…".
 */
const W = 320, PAD_L = 22.4, PAD_R = 19.2, PAD_T = 28.8, PAD_B = 16, GAP = 8;
const SAID_FS = 11.04, SAID_LH = 16.56, WHO_FS = 11.52, WHO_LH = 15.55, ADV = 0.6;
const STAMP_COL = 97.6, STAMP_ZONE = 107.2;   // the stamp and postmark's corner, kept clear of words

/**
 * Words onto lines of at most `max(lineIndex)` characters; a word longer than a line is broken.
 * A line break the writer typed (\n in the text) starts a new line; empty lines are left out.
 * @param {Said[]} items
 * @param {(n: number) => number} max
 * @param {string} sep
 * @returns {Part[][]}
 */
function wrap(items, max, sep) {
  /** @type {Part[][]} */
  const lines = [];
  for (const item of items) for (const [n, text] of item.text.split(/\r?\n/).entries()) {
    const it = { label: n === 0 ? item.label : undefined, text };
    /** @type {Part[]} */
    let line = [];
    let len = 0;
    /** @type {Part[]} */
    const words = [
      ...(it.label ? [{ k: true, t: it.label }] : []),
      ...it.text.split(/\s+/).filter(Boolean).map((t) => ({ t })),
    ];
    for (let w of words) {
      for (;;) {
        const room = max(lines.length) - len - (len ? 1 : 0);
        if (w.t.length <= room) { line.push(len ? { ...w, t: " " + w.t } : w); len += (len ? 1 : 0) + w.t.length; break; }
        // a line ends between words with a space, so copied text and a screen reader keep the words apart
        if (len) { lines.push([...line, { t: " " }]); line = []; len = 0; continue; }
        const cut = Math.max(1, max(lines.length));
        line.push({ ...w, t: w.t.slice(0, cut) }); lines.push(line); line = []; len = 0;
        w = { ...w, t: w.t.slice(cut) };
        if (!w.t) break;
      }
    }
    // a typed line ends with a space too, so copied text and a screen reader keep the lines apart
    if (line.length) lines.push(n < item.text.split(/\r?\n/).length - 1 ? [...line, { t: " " }] : line);
    if (sep && lines.length) lines[lines.length - 1].push({ t: "" });
  }
  return lines;
}

/** @param {Said[]} said @param {Said[]} who @returns {{ h: number, said: Line[], who: Line[] }} */
function layout(said, who) {
  const full = Math.floor((W - PAD_L - PAD_R) / (SAID_FS * ADV));
  const narrow = Math.floor((W - PAD_L - PAD_R - STAMP_COL) / (SAID_FS * ADV));
  const saidLines = wrap(said, (n) => (n * SAID_LH < STAMP_ZONE ? narrow : full), "");
  const whoFull = Math.floor((W - PAD_L - PAD_R) / (WHO_FS * ADV));
  // to and from share a line when both fit, three spaces apart; otherwise each its own
  const joined = who.map((w) => (w.label ? w.label.length + 1 : 0) + w.text.length).reduce((a, b) => a + b, 0) + (who.length - 1) * 3;
  const whoLines = who.length > 1 && joined <= whoFull
    ? [wrap(who.slice(0, 1), () => whoFull, "")[0].concat([{ t: "   " }], wrap(who.slice(1), () => whoFull, "")[0])]
    : wrap(who, () => whoFull, "");
  const h = Math.max(200, PAD_T + saidLines.length * SAID_LH + (saidLines.length && whoLines.length ? GAP : 0) + whoLines.length * WHO_LH + PAD_B);
  const top = h - PAD_B - whoLines.length * WHO_LH;
  return {
    h,
    said: saidLines.map((parts, i) => ({ x: PAD_L, y: PAD_T + i * SAID_LH + (SAID_LH - SAID_FS) / 2 + 0.8 * SAID_FS, parts })),
    who: whoLines.map((parts, i) => ({ x: PAD_L, y: top + i * WHO_LH + (WHO_LH - WHO_FS) / 2 + 0.8 * WHO_FS, parts })),
  };
}

/** @param {string} cls @param {Line} l */
const textLine = (cls, l) =>
  `<text class="${cls}" x="${f1(l.x)}" y="${f1(l.y)}" xml:space="preserve">${l.parts.map((p) => (p.k ? `<tspan class="k">${esc(p.t)}</tspan>` : esc(p.t))).join("")}</text>`;

/** Look A written in, for a printer with no stylesheet (the page uses styles.css and its tokens). The
 * grain is a touch fainter than the page's (.07, not .11): noise is most of a PNG's weight, and chat apps
 * drop previews over about 300 KB. */
const PRINT_STYLE = `<style>` +
  `.paper{fill:#fffaf0}.edge{fill:none;stroke:#d4698d;stroke-opacity:.3;stroke-width:1.2}.grain{opacity:.07}.grain-ink{flood-color:#33260f}` +
  `.flap{fill:none;stroke:#d4698d;stroke-width:1;opacity:.22}.fiber-soft{fill:none;stroke:#d4698d;stroke-width:.5;opacity:.13}` +
  `.marks{opacity:.72}.perf{fill:#fffaf0;stroke:#d4698d;stroke-width:1.7;stroke-dasharray:0 3.3;stroke-linecap:round}` +
  `.hair,.pic{fill:none;stroke:#d4698d;stroke-width:.8;stroke-linejoin:round;stroke-linecap:round}` +
  `.bh-stamp text,.bh-postmark text{fill:#d4698d;text-anchor:middle;font-family:"JetBrains Mono"}.bh-stamp .words{font-weight:650}.bh-stamp .sub{font-size:5px}` +
  `.bh-postmark circle,.bh-postmark .wave{fill:none;stroke:#d4698d;stroke-width:.8}.bh-postmark circle{opacity:.85}.bh-postmark .wave{opacity:.5}.bh-postmark .arc{fill:none;stroke:none}` +
  `.bh-postmark .ring{font-size:4.6px}.bh-postmark .day{font-size:7px}.bh-postmark .year{font-size:5.4px}` +
  `.words-said,.words-who{font-family:"JetBrains Mono";fill:#2a2418;opacity:.73}.words-said{font-size:${SAID_FS}px}.words-who{font-size:${WHO_FS}px}.k{fill:#6f6347}` +
  `</style>`;

const PRINT_BUMP = `<style>.bump{fill:none;stroke:#d4698d;stroke-width:1;stroke-linecap:round;opacity:.4}</style>`;

/** The envelope's sheet with nothing on it: paper, grain, folds. `gid` names the grain and the clip that face() defines. @param {number} height @param {string} gid @returns {string} */
function sheetOf(height, gid) {
  const h = f1(height), flaps = FLAP_LINES.replace(/^<svg [^>]*>/, "").replace(/<\/svg>$/, "");
  return `<rect class="paper" width="${W}" height="${h}" rx="12"></rect>` +
    `<rect class="grain" width="${W}" height="${h}" rx="12" filter="url(#${gid})"></rect>` +
    `<g clip-path="url(#${gid}-c)" transform="scale(1 ${(height / 200).toFixed(4)})">${flaps}</g>`;
}

/** The same sheet once more, beside the envelope it belongs to (whose drawing defines its grain). @param {Envelope} env @returns {string} */
function barePaper(env) {
  const { said, who } = outsideWords(env, env.timing ?? env.stamp), height = layout(said, who).h;
  return `<svg class="bh-env__drawing" viewBox="0 0 ${W} ${f1(height)}" width="${W}" height="${f1(height)}"><g aria-hidden="true">${sheetOf(height, `bh-grain-${seedOf(env) % 97}`)}</g></svg>`;
}

/** @param {Envelope} env @param {Said[]} said @param {Said[]} who @param {string | undefined} timing @param {boolean} standalone @returns {string} */
function face(env, said, who, timing, standalone) {
  const L = layout(said, who), h = f1(L.h), seed = seedOf(env), gid = `bh-grain-${seed % 97}`;
  // Placed by attributes inside the drawing; the page's positioning classes are for the writer's HTML face.
  /** @param {string} svg @param {number} x @param {number} y @param {number} w @param {number} hh */
  const at = (svg, x, y, w, hh) =>
    svg.replace(/^<svg class="bh-env__(?:stamp|postmark) /, `<svg x="${x}" y="${y}" width="${w}" height="${hh}" class="`);
  return `<svg class="bh-env__drawing"${standalone ? ` xmlns="http://www.w3.org/2000/svg"` : ""} viewBox="0 0 ${W} ${h}" width="${W}" height="${h}">` +
    (standalone ? PRINT_STYLE : "") + (standalone && env[BUMPED] === "yes" ? PRINT_BUMP : "") +
    `<defs><clipPath id="${gid}-c"><rect width="${W}" height="${h}" rx="12"></rect></clipPath>` +
    `<filter id="${gid}" x="0" y="0" width="${W}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
    `<feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="2" seed="${seed % 97}"></feTurbulence>` +
    `<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.5 -.62" result="n"></feColorMatrix>` +
    `<feFlood class="grain-ink"></feFlood><feComposite in2="n" operator="in"></feComposite></filter></defs>` +
    `<g aria-hidden="true">${sheetOf(L.h, gid)}` +
    (env[BUMPED] === "yes" ? bump() : "") +
    (standalone ? `<rect class="edge" x=".6" y=".6" width="${W - 1.2}" height="${f1(L.h - 1.2)}" rx="11.6"></rect>` : "") + `</g>` +
    `<g class="marks">${at(stamp(timing), 243.2, 25.6, 60.8, 73.8)}${at(postmark(env), 213.8, 83.2, 115.2, 57.6)}</g>` +
    L.said.map((l) => textLine("words-said", l)).join("") + L.who.map((l) => textLine("words-who", l)).join("") +
    `</svg>`;
}

/**
 * The sealed outside as one standalone SVG for a picture printer: the same face as renderClosed,
 * with look A written in. Never opened and never the paper, so a link preview can't say whether a
 * letter was read. Pure, one input.
 * @param {Envelope} env
 * @returns {string}
 */
export function renderEnvelopeSvg(env) {
  if (wrappingOf(env) === "pouch") return pouchSvg(env);
  const timing = env.timing ?? env.stamp;
  const { said, who } = outsideWords(env, timing);
  return face(env, said, who, timing, true);
}

/**
 * What the writer put on the outside, read once for every face: a typed timing, intention, need, a free note, own fields; to and from.
 * @param {Envelope} env
 * @param {string | undefined} timing
 * @returns {{ said: Said[], who: Said[] }}
 */
function outsideWords(env, timing) {
  const timingTyped = timing && !Object.hasOwn(PRESET_STAMP, timing) && timing.length > STAMP_WORDS_MAX;
  const own = Object.keys(env).filter((k) => !hidden(k));
  return {
    said: [
      ...(timingTyped ? [{ label: "timing:", text: timing }] : []),
      ...(env.intention ? [{ text: env.intention }] : []),
      ...(env.need ? [{ label: "need:", text: env.need }] : []),
      // a free note on the envelope, typed as it is, with no label (Leon, 2026-11-16)
      ...(env.envelope_note ? [{ text: env.envelope_note }] : []),
      ...own.map((k) => ({ label: `${k.replace(/_/g, " ")}:`, text: env[k] })),
    ],
    who: [...(env.to ? [{ label: "to:", text: env.to }] : []), ...(env.from ? [{ label: "from:", text: env.from }] : [])],
  };
}

/*
 * The pouch (2027-01-01): the same letter in another wrapping. A round bag of the envelope's own
 * glassine, gathered by a string, with a tag on it that carries what an envelope carries: to, from,
 * everything else the writer put on the outside, the stamp and the postmark.
 *
 * It has no seal and nothing to break, so it has one state: whoever holds the key sees what lies in it, a
 * little, through the cloth. That is why every function above gives the same drawing for a pouch,
 * whatever the tears and `opened`. Without the key (a server, a link preview) nobody hands over what it
 * holds, and it is drawn with its cloth closed to the eye: an empty one would say there is nothing.
 *
 * Every pouch is equally round, whatever lies in it. Its folds, the tilt of its tag and its bow are
 * seeded from the envelope, as the tear is.
 */

/**
 * The pouch's shape, in the drawing's own units (320 across). Named here so it can be tuned in one
 * place; a page for tuning may set them before it draws.
 */
export const POUCH = {
  wide: 96,      // from its middle to its widest place
  sag: 94,       // from the string down to the widest place
  deep: 76,      // from there down to its foot
  neck: 16,      // from the middle to the side of the neck
  frill: 42,     // how far the cloth stands above the string
  flare: 40,     // from the middle to the side of the frill
  folds: 7,      // how many folds run down from the string
  bow: 1,        // how large the bow is
  tail: 27,      // how long the string's ends hang
  tag: 0.12,     // how low the tag hangs: 0 at the string, 1 at the widest place
  tilt: 3,       // how far the tag hangs askew, in degrees
  largest: 44,   // half the width of a thing that lies in it alone
  full: 0.42,    // how much of the belly the things may take, all together
  heap: 0.1,     // how they lie: 0 spread out along the bottom, 1 heaped in the middle
  mixed: 0.12,   // how different in size they are
};
/** The round thing in an envelope: where it lies, how large it is, how far the paper is pulled. */
export const BUMP = { x: 124, y: 104, r: 40, pull: 17 };

const CX = W / 2, TOP = 24, FOOT = 12;

/** Its outline, and the mouth gathered above the string. @param {number} [more] how much longer it is, for a long tag */
function pouchShape(more = 0) {
  const P = { ...POUCH, sag: POUCH.sag + more }, n = P.neck, t = P.flare, w = Math.max(P.wide, n + 14), T = TOP, Y = T + P.frill, M = Y + P.sag, F = M + P.deep;
  const rim = `Q${f1(CX + t * 0.55)} ${T + 13} ${CX} ${T + 3} Q${f1(CX - t * 0.55)} ${T + 13} ${f1(CX - t)} ${T}`;
  const line = `M${f1(CX - t)} ${T} C${f1(CX - t + 7)} ${f1(Y - P.frill * 0.5)} ${f1(CX - n)} ${f1(Y - P.frill * 0.38)} ${f1(CX - n)} ${Y}` +
    ` C${f1(CX - n - 12)} ${f1(Y + P.sag * 0.2)} ${f1(CX - w)} ${f1(Y + P.sag * 0.39)} ${f1(CX - w)} ${M} C${f1(CX - w)} ${f1(M + P.deep * 0.73)} ${f1(CX - w * 0.565)} ${F} ${CX} ${F}` +
    ` C${f1(CX + w * 0.565)} ${F} ${f1(CX + w)} ${f1(M + P.deep * 0.73)} ${f1(CX + w)} ${M} C${f1(CX + w)} ${f1(Y + P.sag * 0.39)} ${f1(CX + n + 12)} ${f1(Y + P.sag * 0.2)} ${f1(CX + n)} ${Y}` +
    ` C${f1(CX + n)} ${f1(Y - P.frill * 0.38)} ${f1(CX + t - 7)} ${f1(Y - P.frill * 0.5)} ${f1(CX + t)} ${T} ${rim} Z`;
  return { n, t, w, T, Y, M, F, sag: P.sag, line, mouth: `M${f1(CX - t)} ${T} Q${CX} ${T - 16} ${f1(CX + t)} ${T} ${rim} Z` };
}

/** A long tag makes the pouch longer, the way long words make an envelope taller, so it never hides what lies in it. @param {number} low where the tag ends */
const longer = (low) => Math.max(0, low - (pouchShape().Y + POUCH.sag * 0.76));

/** The folds, gathered at the string. @param {ReturnType<typeof pouchShape>} S @param {() => number} r */
function foldsOf(S, r) {
  const many = Math.max(0, Math.round(POUCH.folds)), half = (many - 1) / 2;
  let out = "", soft = "";
  for (let k = 0; k < many; k++) {
    const i = half ? (k - half) / half : 0, a = CX + i * S.n * 0.84, far = CX + i * S.w * 0.82, low = S.Y + POUCH.sag * (0.5 - Math.abs(i) * 0.06) + (r() - 0.5) * 16;
    out += `<path class="flap" d="M${f1(a + i * 5)} ${f1(S.Y + 13)} C${f1(a + i * 8)} ${f1(S.Y + 24)} ${f1(far)} ${f1(low - 26)} ${f1(far + i * 9)} ${f1(low)}"></path>`;
    if (k % 2 === 0) soft += `<path class="fiber-soft gather" d="M${f1(a)} ${f1(S.Y - 3)} Q${f1(a + i * 4)} ${f1(S.Y - 16)} ${f1(CX + i * S.t * 0.79)} ${f1(S.T + POUCH.frill * 0.38)}"></path>`;
    if (k % 3 === 1) soft += `<path class="fiber-soft" d="M${f1(far - 14)} ${f1(S.M + 8 + r() * 30)} q 18 ${f1(-6 + r() * 12)} 40 0"></path>`;
  }
  return out + soft;
}

/** The string round the neck, its bow and its two ends. @param {ReturnType<typeof pouchShape>} S @param {() => number} r */
function stringOf(S, r) {
  const lean = (r() - 0.5) * 9, loop = "M0 0 C-9 -15 -33 -14 -29 1 C-26 12 -9 7 0 0", ends = [POUCH.tail * (0.9 + r() * 0.3), POUCH.tail * (0.75 + r() * 0.3)];
  const end = (/** @type {number} */ side, /** @type {number} */ len) => `<path class="ribbon" d="M${CX} ${S.Y + 5} c${side * 3} 12 ${side * 11} ${f1(len * 0.6)} ${side * 12} ${f1(len)}"></path>`;
  return `<path class="ribbon" d="M${f1(CX - S.n)} ${S.Y} Q${CX} ${S.Y + 5} ${f1(CX + S.n)} ${S.Y}"></path>` +
    `<g transform="translate(${CX} ${S.Y + 5}) rotate(${f1(lean)}) scale(${POUCH.bow})"><path class="ribbon" d="${loop}"></path><path class="ribbon" d="${loop}" transform="scale(-1 1)"></path></g>${end(-1, ends[0])}${end(1, ends[1])}`;
}

const TAG_ROOM = 27, TAG_ROOM_STAMPED = 19, TAG_PAD = 12, TAG_STAMP = 41;
/**
 * The tag: to and from, then everything else typed on an envelope, all of it. It gets longer, never
 * cut. The stamp is on it when the writer said when to open it, or when the post stamped it.
 * @param {Envelope} env @param {() => number} r @returns {{ svg: string, low: number }}
 */
function tagOf(env, r) {
  const timing = env.timing ?? env.stamp, { said, who } = outsideWords(env, timing);
  const mark = postmark(env), stamped = Boolean(timing || mark), room = stamped ? TAG_ROOM_STAMPED : TAG_ROOM;
  const lines = [...wrap(who, () => room, "").map((parts) => ({ cls: "words-who", parts })), ...wrap(said, () => room, "").map((parts) => ({ cls: "words-said", parts }))];
  const S = pouchShape(), y = S.Y + POUCH.sag * POUCH.tag, askew = -POUCH.tilt + (r() - 0.5) * 2;
  if (!lines.length && !stamped) return { svg: "", low: 0 };
  const long = Math.max(0, ...lines.map((l) => l.parts.reduce((n, p) => n + p.t.length, 0)));
  const words = lines.length ? Math.max(44, long * WHO_FS * ADV) : 0;
  const wide = TAG_PAD * 2 + words + (stamped ? TAG_STAMP + (words ? 8 : 0) : 0), x = CX - wide / 2;
  const high = Math.max(stamped ? TAG_STAMP * (68 / 56) + 18 : 0, lines.length * WHO_LH + 20);
  /** @param {string} svg @param {number} sx @param {number} sy @param {number} w @param {number} h */
  const at = (svg, sx, sy, w, h) => svg.replace(/^<svg class="bh-env__(?:stamp|postmark) /, `<svg x="${f1(sx)}" y="${f1(sy)}" width="${f1(w)}" height="${f1(h)}" class="`);
  const sx = x + wide - TAG_PAD * 0.75 - TAG_STAMP, id = `bh-tag-${seedOf(env).toString(36)}`;
  const marks = !stamped ? "" : `<clipPath id="${id}"><rect x="${f1(x)}" y="${f1(y)}" width="${f1(wide)}" height="${f1(high)}" rx="4"></rect></clipPath><g class="marks" clip-path="url(#${id})">` +
    `${at(stamp(timing), sx, y + 11, TAG_STAMP, TAG_STAMP * (68 / 56))}${mark ? at(mark, sx - 20, y + 32, 76, 38) : ""}</g>`;
  const svg = `<path class="ribbon ribbon--thin" d="M${CX} ${f1(S.Y + 6)} C${CX - 5} ${f1(S.Y + 12)} ${CX + 4} ${f1(y - 4)} ${CX} ${f1(y + 5)}"></path>` +
    `<g transform="rotate(${f1(askew)} ${CX} ${f1(y)})"><rect class="tag" x="${f1(x)}" y="${f1(y)}" width="${f1(wide)}" height="${f1(high)}" rx="4"></rect><circle class="hole" cx="${CX}" cy="${f1(y + 5)}" r="2"></circle>${marks}` +
    lines.map((l, i) => textLine(l.cls, { x: x + TAG_PAD, y: y + 10 + i * WHO_LH + (WHO_LH - WHO_FS) / 2 + 0.8 * WHO_FS, parts: l.parts })).join("") + `</g>`;
  return { svg, low: y + high + wide / 2 * Math.sin(Math.abs(askew) * Math.PI / 180) };
}

/**
 * Where things lie in the belly: they fall, push each other aside and come to rest, the same way every
 * time for the same letter. Each has a middle, half its width, and how far it is turned.
 * @param {number} many @param {() => number} r @param {number} [more] how much longer the pouch is
 * @returns {{ x: number, y: number, r: number, turn: number }[]}
 */
export function heapOf(many, r, more = 0) {
  const S = pouchShape(more), P = POUCH, room = Math.PI * S.w * P.deep * 0.5 + S.w * P.sag * 0.9;
  const size = Math.min(P.largest, P.deep * 0.8, S.w * 0.8, Math.sqrt((room * P.full) / (Math.max(1, many) * Math.PI)));
  const all = Array.from({ length: many }, (_, i) => ({
    x: many > 1 ? (((i * 0.618) % 1) - 0.5) * S.w * 1.2 + (r() - 0.5) * 8 : (r() - 0.5) * 16, y: S.M - 30 - i * size * 0.7,
    r: size * (1 - P.mixed * r()), turn: (r() - 0.5) * 40,
  }));
  const GAP = 3; // between a thing and the cloth
  for (let step = 0; step < 260; step++) {
    for (const a of all) { a.y += 2.2; a.x *= 1 - 0.02 * P.heap; }
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < many; i++) for (let j = i + 1; j < many; j++) {
        const a = all[i], b = all[j], dx = b.x - a.x || 0.01, dy = b.y - a.y, d = Math.hypot(dx, dy), over = a.r + b.r - d;
        if (over > 0) { const k = over / d / 2; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
      }
      for (const a of all) {
        if (a.y > S.M) { // the round foot
          const w = Math.max(1, S.w - a.r - GAP), h = Math.max(1, P.deep - a.r - GAP), out = Math.hypot(a.x / w, (a.y - S.M) / h);
          if (out > 1) { a.x /= out; a.y = S.M + (a.y - S.M) / out; }
        } else { // the sides, narrower toward the string
          const up = Math.max(0, Math.min(1, (a.y - S.Y) / S.sag)), side = Math.max(1, S.n + (S.w - S.n) * Math.pow(up, 0.55) - a.r - GAP);
          a.x = Math.max(-side, Math.min(side, a.x));
        }
      }
    }
  }
  return all.map((a) => ({ ...a, x: CX + a.x }));
}
/** Only a web address is a way out of a pouch. @param {string | undefined} href */
const wayTo = (href) => (/^https?:\/\//i.test(href ?? "") ? ` href="${esc(href ?? "")}" target="_blank" rel="noopener noreferrer"` : "");
/**
 * The things in their heap, between the back of the pouch and its front. Each can be clicked, and is the
 * same thing as its name (renderHeld); so the names are what a keyboard and a screen reader meet, once.
 * @param {Held[]} holds @param {Envelope} env @param {boolean} behind @param {number} h @param {number} more
 */
function heapIn(holds, env, behind, h, more) {
  if (!holds.length) return "";
  const places = heapOf(holds.length, rng(seedOf(env) ^ 0x48454150), more), pc = (/** @type {number} */ n, /** @type {number} */ of) => `${((n / of) * 100).toFixed(2)}%`;
  return `<div class="bh-pouch__in" aria-hidden="true">${holds.map((t, i) => {
    const p = places[i], x = behind ? W - p.x : p.x;
    // how it gets there when the pouch arrives (styles.css, bh-fall-in): from the neck, in its own widths
    const fall = `;--i:${i};--dx:${f1(((CX - x) / (2 * p.r)) * 90)}%;--dy:${f1(((TOP + POUCH.frill + p.r - p.y) / (2 * p.r)) * 100)}%;--way:${x < CX ? 1 : -1}`;
    return `<a class="bh-pouch__held${t.round ? " bh-pouch__held--round" : ""}" data-held="${i}"${wayTo(t.href)} tabindex="-1" title="${esc(t.name)}" style="left:${pc(x - p.r, W)};top:${pc(p.y - p.r, h)};width:${pc(p.r * 2, W)}${t.round ? "" : `;rotate:${f1(p.turn)}deg`}${fall}">` +
      `${t.html || `<span class="bh-pouch__slip">${esc(t.name)}</span>`}</a>`;
  }).join("")}</div>`;
}
/**
 * The names of what lies in a pouch, each a link to its own page. A host puts them under the pouch.
 * @param {Held[]} holds @returns {string}
 */
export function renderHeld(holds) {
  return holds.length ? `<ul class="bh-held" aria-label="In the pouch">${holds.map((t, i) => `<li><a data-held="${i}"${wayTo(t.href)}>${esc(t.name)}</a></li>`).join("")}</ul>` : "";
}

/**
 * The layers of the drawing, and how tall it is: the back wall behind what lies in it, the front over it.
 * @param {Envelope} env @param {boolean} behind seen from behind @param {boolean} known whether the host knows what lies in it
 */
function pouchLayers(env, behind, known) {
  const r = rng(seedOf(env) ^ 0x504f5543), tag = tagOf(env, r), more = longer(tag.low), S = pouchShape(more), id = `bh-pouch-${seedOf(env).toString(36)}${behind ? "b" : ""}`;
  const folds = foldsOf(S, r), string = stringOf(S, r), h = Math.max(S.F + FOOT, tag.low + 8);
  const back = `<path class="cloth" d="${S.mouth}"></path><path class="in" d="${S.mouth}"></path><path class="seam" d="${S.mouth}"></path>`;
  const front = `<defs><clipPath id="${id}-c"><path d="${S.line}"></path></clipPath>` +
    `<filter id="${id}" x="0" y="0" width="${W}" height="${f1(h)}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
    `<feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="2" seed="${seedOf(env) % 97}"></feTurbulence>` +
    `<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.5 -.62" result="n"></feColorMatrix>` +
    `<feFlood class="grain-ink"></feFlood><feComposite in2="n" operator="in"></feComposite></filter></defs>` +
    `<g aria-hidden="true"><path class="cloth${known ? "" : " cloth--shut"}" d="${S.line}"></path>${known ? "" : `<path class="paper" d="${S.line}"></path>`}` +
    `<g clip-path="url(#${id}-c)"><rect class="grain" width="${W}" height="${f1(h)}" filter="url(#${id})"></rect>${folds}` +
    (behind ? `<path class="flap" d="M${CX} ${f1(S.Y + 8)} C${CX - 4} ${f1(S.M - 30)} ${CX + 4} ${f1(S.M + 20)} ${CX} ${f1(S.F)}"></path>` : "") + `</g>` +
    `<path class="rim" d="${S.line}"></path>${string}</g>` + (behind ? "" : tag.svg);
  return { back, front, h, more };
}

/** @param {Envelope} env @param {Inside | undefined} inside @param {boolean} behind @returns {string} */
function pouch(env, inside, behind) {
  const holds = inside?.holds, { back, front, h, more } = pouchLayers(env, behind, Boolean(holds)), box = `viewBox="0 0 ${W} ${f1(h)}" width="${W}" height="${f1(h)}"`;
  return `<figure class="bh-env bh-pouch${behind ? " bh-env--back" : " envelope"}"${behind ? ` aria-hidden="true"` : ""}>` +
    `<svg class="bh-env__drawing bh-pouch__back" ${box} aria-hidden="true">${back}</svg>${heapIn(holds ?? [], env, behind, h, more)}` +
    `<svg class="bh-env__drawing bh-pouch__front" ${box}>${front}</svg>${behind ? "" : `<p class="bh-env__status">A letter in a pouch${holds ? "" : ", closed"}.</p>`}</figure>`;
}

/** Look A written in, for a printer with no stylesheet, as for the envelope. */
const PRINT_POUCH = `<style>.cloth,.tag{fill:#fffdf6}.in{fill:#604614;opacity:.12}.rim{fill:none;stroke:#d4698d;stroke-opacity:.62}.seam{fill:none;stroke:#d4698d;stroke-opacity:.4}` +
  `.ribbon{fill:none;stroke:#d4698d;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.ribbon--thin{stroke-width:1}.tag{stroke:#d4698d;stroke-opacity:.5}.hole{fill:#fffaf0;stroke:#d4698d;stroke-width:.8}</style>`;
/** The tied pouch as one standalone SVG for a picture printer. @param {Envelope} env @returns {string} */
function pouchSvg(env) {
  const { back, front, h } = pouchLayers(env, false, false);
  return `<svg class="bh-env__drawing" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${f1(h)}" width="${W}" height="${f1(h)}">${PRINT_STYLE}${PRINT_POUCH}${back}${front}</svg>`;
}

/** The round thing in an envelope: a thin ring where the paper lies over it, and the paper pulled toward it. @returns {string} */
function bump() {
  const { x, y, r, pull } = BUMP;
  let lines = "";
  for (const a of [200, 232, 306, 338, 24, 62, 118, 156]) {
    const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
    lines += `<path class="bump bump--pull" d="M${f1(x + c * (r + 6))} ${f1(y + s * (r + 6))} L${f1(x + c * (r + 6 + pull))} ${f1(y + s * (r + 6 + pull * 0.8))}"></path>`;
  }
  return `<circle class="bump bump--soft" cx="${x}" cy="${y}" r="${r}"></circle><circle class="bump" cx="${x}" cy="${y}" r="${r}"></circle>${lines}`;
}
