// @ts-check
/**
 * closed.js — the cells' outside (2026-12-02): a small cluster of the same glassine cells as the
 * open page (see-through paper, one thin line, a soft halo), the note's title under it. A centre
 * cell in the office's ochre, its centres around it in rose, their first buds in sea blue. Pure:
 * the top block in, one SVG string out; no DOM, no files, no imports.
 *
 * Every object-making visualizer has an outside from its first day, more than text (Leon,
 * 2026-12-02). Opened, the cluster grows into the living cells, which show much more.
 *
 * THIS FILE'S HOME IS bloob-haus-webapp/lib/visualizers/cells/ (one home for drawing code). Keep it
 * free of anything only one host has.
 *
 * The same note always gives the same cluster: every wobble is seeded from the note. From the top
 * block alone the cluster is seeded from the title; when the host may read the inside, it has one
 * rose cell per `##` centre and one blue bud per top bullet under it (up to four), so it shows the
 * note's real shape at a glance.
 */

/** @typedef {{ title?: unknown, [key: string]: unknown }} Top */
/** @typedef {{ md?: string }} Inside */

const W = 260, H = 200, CX = 130, CY = 82;
const PAPER = "#fffcf0", INK = "#2a2418";
// the open page's line colours by depth: office ochre at the centre, then rose, sea blue, violet
const LINES = ["#a97c1a", "#d4698d", "#4f8fc9", "#8e64c4"];
const SERIF = "Newsreader, Iowan Old Style, Georgia, serif";

/** @param {unknown} s */
function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
/** @param {string} s @param {number} n */
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
/** @param {number} n */
const r1 = (n) => Math.round(n * 10) / 10;

/** A small seeded random, so the same note wobbles the same way everywhere. @param {string} text */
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
 * The note's shape, when the inside may be read: how many `##` centres, and how many top bullets
 * under each.
 * @param {string} md @returns {number[]}
 */
export function cellsShape(md) {
  /** @type {number[]} */
  const centres = [];
  let fence = false;
  for (const line of md.replace(/\r\n?/g, "\n").split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; continue; }
    if (fence) continue;
    if (/^#{2,6}\s+\S/.test(line)) centres.push(0);
    else if (centres.length && /^[-*+]\s+\S/.test(line) && !/^[-*+]\s+tied to:/i.test(line)) centres[centres.length - 1]++;
  }
  return centres;
}

/**
 * One wobbly cell, the way the open page draws it: twelve points round the centre, each a little in
 * or out, joined by soft curves through their midpoints.
 * @param {number} x @param {number} y @param {number} r @param {() => number} rnd
 */
function cellPath(x, y, r, rnd) {
  const N = 12, pts = [];
  const turn = rnd() * Math.PI * 2;
  for (let i = 0; i < N; i++) {
    const a = turn + (i / N) * Math.PI * 2, rr = r * (0.93 + rnd() * 0.14);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  const mid = (/** @type {number[]} */ p, /** @type {number[]} */ q) => [r1((p[0] + q[0]) / 2), r1((p[1] + q[1]) / 2)];
  const start = mid(pts[N - 1], pts[0]);
  let d = `M${start[0]} ${start[1]}`;
  for (let i = 0; i < N; i++) {
    const p = pts[i], m = mid(p, pts[(i + 1) % N]);
    d += `Q${r1(p[0])} ${r1(p[1])} ${m[0]} ${m[1]}`;
  }
  return d + "Z";
}

/** @param {string} d @param {number} depth */
function cell(d, depth) {
  const line = LINES[Math.min(depth, LINES.length - 1)];
  // a soft halo (a wide faint line under the thin one) instead of a blur, so no filter ids are needed
  return `<g class="cell d${depth}"><path d="${d}" fill="none" stroke="${line}" stroke-opacity="0.13" stroke-width="5"/><path d="${d}" fill="${PAPER}" fill-opacity="0.62" stroke="${line}" stroke-opacity="0.85" stroke-width="1"/></g>`;
}

/**
 * The cells' outside: one SVG, from the top block alone (and the inside, when the host may read it).
 * @param {Top} top @param {Inside} [inside]
 * @returns {string}
 */
export function renderClosed(top, inside) {
  const t = top && typeof top === "object" ? top : {};
  const title = String(t.title ?? "").trim() || "Cells";
  const md = inside && typeof inside.md === "string" ? inside.md : null;
  const rnd = seeded(title + "\n" + (md ?? ""));
  let shape = md != null ? cellsShape(md) : [];
  if (!shape.length) shape = Array.from({ length: 4 + Math.floor(rnd() * 3) }, () => Math.floor(rnd() * 3));
  shape = shape.slice(0, 9).map((n) => Math.min(n, 4));

  const k = shape.length, R0 = 21, out = [];
  const R1 = Math.max(10, Math.min(17, 64 / k + 6));
  const turn = rnd() * Math.PI * 2;
  /** @type {Array<{ x: number, y: number, r: number, depth: number }>} */
  const cells = [{ x: CX, y: CY, r: R0, depth: 0 }];
  shape.forEach((buds, i) => {
    const a = turn + (i / k) * Math.PI * 2 + (rnd() - 0.5) * 0.35;
    const r = R1 * (0.85 + rnd() * 0.3), dist = R0 + r + 3 + rnd() * 4;
    const x = CX + Math.cos(a) * dist, y = CY + Math.sin(a) * dist * 0.86;
    cells.push({ x, y, r, depth: 1 });
    for (let b = 0; b < buds; b++) {
      const ba = a + (b - (buds - 1) / 2) * 0.62 + (rnd() - 0.5) * 0.2, br = r * (0.36 + rnd() * 0.12);
      const bd = r + br + 1.5;
      cells.push({ x: x + Math.cos(ba) * bd, y: y + Math.sin(ba) * bd * 0.86, r: br, depth: 2 });
    }
  });
  // the deepest first, so the centre lies on top, the way the open page layers them
  for (const c of [...cells].sort((p, q) => q.depth - p.depth)) out.push(cell(cellPath(c.x, c.y, c.r, rnd), c.depth));
  const name = clip(title, 30);
  out.push(`<text class="name" x="${CX}" y="182" text-anchor="middle" font-family="${SERIF}" font-size="16" font-weight="300" fill="${INK}">${esc(name)}</text>`);
  const label = `${title}, cells: ${k === 1 ? "one centre" : `${k} centres`} round the middle`;
  return `<svg class="bh-cells-out" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${out.join("")}</svg>`;
}
