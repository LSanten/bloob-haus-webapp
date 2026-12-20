// @ts-check
/**
 * closed.js: the haus's outside (2026-12-19). A small haus of glassine in one thin ochre line, its rooms
 * lit inside, a few boxes in each, the title under it. The rooms are the open page's plan in small, in
 * the same four pale suns, so opening it shows the same haus, grown. Pure: the top block in, one SVG
 * string out; no DOM, no files, no imports.
 *
 * THIS FILE'S HOME IS bloob-haus-webapp/lib/visualizers/haus/ (one home for drawing code). Keep it free
 * of anything only one host has.
 *
 * The same haus always gives the same picture: everything is seeded from its title. From the top block
 * alone, how many rooms it shows is seeded too (two to four); a host that has the folder says how many.
 */

/** @typedef {{ title?: unknown, [key: string]: unknown }} Top */
/** @typedef {{ md?: string, rooms?: number }} Inside  rooms: how many folders the haus has */

const W = 260, H = 200, CX = 130;
const PAPER = "#fffcf0", INK = "#2a2418", LINE = "#a97c1a";
const SUNS = ["#fbe6a4", "#e2eac4", "#f8dcc0", "#f4d6de"]; // the open page's --sun-0 to --sun-3
const SERIF = "Iowan Old Style, Palatino Linotype, Palatino, Georgia, serif";
const MOST = 6;
/** How many rooms stand in each row, from the top floor down, for one to six rooms. */
const FLOORS = [[], [1], [2], [1, 2], [2, 2], [2, 3], [3, 3]];

/** @param {unknown} s */
function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
/** @param {string} s @param {number} n */
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
/** @param {number} n */
const r1 = (n) => Math.round(n * 10) / 10;

/** A small seeded random, so the same haus looks the same everywhere. @param {string} text */
function seeded(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  let s = h >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One box: slips standing behind a glass front.
 * @param {number} x @param {number} y its lower left corner @param {number} slips @param {() => number} rnd
 */
function box(x, y, slips, rnd) {
  let out = "";
  for (let i = 0; i < slips; i++) {
    const sx = r1(x + 2 + i * 4.2), a = r1((rnd() - 0.5) * 16);
    out += `<rect x="${sx}" y="${r1(y - 15 - rnd() * 1.5)}" width="5.6" height="8" rx=".8" transform="rotate(${a} ${r1(sx + 2.8)} ${y - 10})" fill="${SUNS[Math.floor(rnd() * SUNS.length)]}" stroke="${LINE}" stroke-opacity=".4" stroke-width=".5"/>`;
  }
  return `${out}<path d="M${x} ${y - 10}h17v7.5a2.5 2.5 0 0 1-2.5 2.5h-12a2.5 2.5 0 0 1-2.5-2.5Z" fill="${PAPER}" fill-opacity=".9" stroke="${LINE}" stroke-opacity=".7" stroke-width=".7"/>`;
}

/**
 * The haus's outside: one SVG, from the top block alone (and how many rooms it has, when the host knows).
 * @param {Top} top @param {Inside} [inside]
 * @returns {string}
 */
export function renderClosed(top, inside) {
  const t = top && typeof top === "object" ? top : {};
  const title = String(t.title ?? "").trim() || "Haus";
  const rnd = seeded("haus " + title); // these words first, so the example's card has its three rooms
  const told = inside && typeof inside.rooms === "number" && inside.rooms >= 0 ? Math.floor(inside.rooms) : null;
  const guess = 2 + Math.floor(rnd() * 3);
  const count = told ?? guess, shown = Math.min(MOST, count);

  const out = [
    // a soft halo (wide faint lines under the thin one), so no filter ids are needed
    `<path d="M64 71V144a8 8 0 0 0 8 8H188a8 8 0 0 0 8-8V71L130 29Z" fill="${PAPER}" fill-opacity=".72"/>`,
    `<path d="M64 71V144a8 8 0 0 0 8 8H188a8 8 0 0 0 8-8V71M50 80 130 29l80 51" fill="none" stroke="${LINE}" stroke-opacity=".13" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`,
    `<path d="M64 71V144a8 8 0 0 0 8 8H188a8 8 0 0 0 8-8V71M50 80 130 29l80 51" fill="none" stroke="${LINE}" stroke-opacity=".85" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"/>`,
    `<circle cx="${CX}" cy="57" r="7.5" fill="${shown ? SUNS[0] : PAPER}" stroke="${LINE}" stroke-opacity=".6" stroke-width=".8"/>`,
  ];
  // the rooms, floor by floor, each as wide as its share
  const X0 = 71, X1 = 189, Y0 = 76, Y1 = 145, GAP = 4;
  const floors = FLOORS[shown], tall = floors.length ? (Y1 - Y0 - GAP * (floors.length - 1)) / floors.length : 0;
  let n = 0;
  floors.forEach((across, f) => {
    const share = Array.from({ length: across }, () => 0.8 + rnd() * 0.7), all = share.reduce((a, b) => a + b, 0);
    const y = Y0 + f * (tall + GAP), wide = X1 - X0 - GAP * (across - 1);
    let x = X0;
    for (const s of share) {
      const w = (wide * s) / all, boxes = Math.max(1, Math.min(4, Math.floor((w - 6) / 21)));
      const things = Array.from({ length: Math.max(1, boxes - Math.floor(rnd() * 2)) }, (_, i) => box(r1(x + 6 + i * 21), r1(y + tall - 5), Math.floor(rnd() * 4), rnd)).join("");
      out.push(`<g class="room"><rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(tall)}" rx="6" fill="${SUNS[n % SUNS.length]}" fill-opacity=".62" stroke="${LINE}" stroke-opacity=".45" stroke-width=".8"/>${things}</g>`);
      x += w + GAP;
      n++;
    }
  });
  out.push(`<text class="name" x="${CX}" y="182" text-anchor="middle" font-family="${SERIF}" font-size="16" fill="${INK}">${esc(clip(title, 30))}</text>`);
  const many = count === 0 ? "no rooms yet" : count === 1 ? "one room" : told === null ? "rooms with boxes in them" : `${count} rooms`;
  return `<svg class="bh-haus-out" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${title}, a haus: ${many}`)}">${out.join("")}</svg>`;
}
