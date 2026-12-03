// @ts-check
/**
 * closed.js — the cells' outside (2026-12-02): a small cluster of the same glassine cells as the
 * open page (see-through paper, one thin line, a soft halo), the note's title under it. Centres in
 * the office's ochre, their buds in rose, as the open page draws them. Pure:
 * the top block in, one SVG string out; no DOM, no files, no imports.
 *
 * Every object-making visualizer has an outside from its first day, more than text (Leon,
 * 2026-12-02). Opened, the cluster grows into the living cells, which show much more.
 *
 * THIS FILE'S HOME IS bloob-haus-webapp/lib/visualizers/cells/ (one home for drawing code). Keep it
 * free of anything only one host has.
 *
 * The same note always gives the same cluster: every wobble is seeded from the note. From the top
 * block alone it is one centre with a ring seeded from the title; when the host may read the inside,
 * it has one ochre centre per `##` and one rose bud per top bullet under it (up to eight), laid out
 * the way the open page settles, so opening it shows the same picture, grown.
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
 *
 * It is the open page in small, as it settles (Leon f3a71e0d, 2026-12-03: "it should resemble how
 * the actual cells will look when I open them up"): each `##` centre is an ochre cell, set in the
 * same grid the page uses; its top bullets are rose cells ringed round it from the top, clockwise,
 * in the note's order (page.html homeAngle). One centre, or none to read: one ochre cell with its
 * ring. Sizes follow the page's (a centre 72, a bud about 50), then the whole is scaled to fit.
 * @param {Top} top @param {Inside} [inside]
 * @returns {string}
 */
export function renderClosed(top, inside) {
  const t = top && typeof top === "object" ? top : {};
  const title = String(t.title ?? "").trim() || "Cells";
  const md = inside && typeof inside.md === "string" ? inside.md : null;
  const rnd = seeded(title + "\n" + (md ?? ""));
  let shape = md != null ? cellsShape(md) : [];
  if (shape.length < 2) shape = [shape.length ? shape[0] : 4 + Math.floor(rnd() * 3)];
  shape = shape.slice(0, 6).map((n) => Math.min(n, 8));

  const RA = 72, RB = 50, k = shape.length;
  // each centre with its ring, as the page packs it: buds touch the centre and each other
  const rings = shape.map((n) => {
    const d = n ? Math.max(RA + RB * 0.92, (n * RB * 2 * 1.02) / (Math.PI * 2)) : 0;
    return { n, d, ext: n ? d + RB : RA };
  });
  // the page's grid: columns from the count and the room's shape, each cell as big as its cluster
  const ASPECT = 240 / 150;
  const cols = Math.max(1, Math.min(k, Math.round(Math.sqrt(k * Math.max(0.4, ASPECT)))));
  const rows = Math.ceil(k / cols), cw = Array(cols).fill(0), rh = Array(rows).fill(0);
  rings.forEach((g, i) => {
    cw[i % cols] = Math.max(cw[i % cols], 2 * g.ext + 18);
    rh[Math.floor(i / cols)] = Math.max(rh[Math.floor(i / cols)], 2 * g.ext + 18);
  });
  /** @type {Array<{ x: number, y: number, r: number, depth: number }>} */
  const cells = [];
  rings.forEach((g, i) => {
    const ci = i % cols, ri = Math.floor(i / cols);
    let x = cw[ci] / 2, y = rh[ri] / 2;
    for (let j = 0; j < ci; j++) x += cw[j];
    for (let j = 0; j < ri; j++) y += rh[j];
    cells.push({ x, y, r: RA, depth: 0 });
    for (let b = 0; b < g.n; b++) {
      const a = -Math.PI / 2 + (b / g.n) * Math.PI * 2;
      cells.push({ x: x + Math.cos(a) * g.d, y: y + Math.sin(a) * g.d, r: RB * (0.94 + rnd() * 0.12), depth: 1 });
    }
  });
  // scaled to fit above the name, centred
  const x0 = Math.min(...cells.map((c) => c.x - c.r)), x1 = Math.max(...cells.map((c) => c.x + c.r));
  const y0 = Math.min(...cells.map((c) => c.y - c.r)), y1 = Math.max(...cells.map((c) => c.y + c.r));
  const sc = Math.min(236 / (x1 - x0), 150 / (y1 - y0), 0.42);
  const ox = CX - ((x0 + x1) / 2) * sc, oy = CY - ((y0 + y1) / 2) * sc;
  const out = [];
  // buds first, so a centre lies on top, the way the open page layers them
  for (const c of [...cells].sort((p, q) => q.depth - p.depth)) out.push(cell(cellPath(ox + c.x * sc, oy + c.y * sc, c.r * sc, rnd), c.depth));
  const name = clip(title, 30);
  out.push(`<text class="name" x="${CX}" y="182" text-anchor="middle" font-family="${SERIF}" font-size="16" font-weight="300" fill="${INK}">${esc(name)}</text>`);
  const label = `${title}, cells: ${k === 1 ? "one centre" : `${k} centres`}, each with its buds round it`;
  return `<svg class="bh-cells-out" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${out.join("")}</svg>`;
}
