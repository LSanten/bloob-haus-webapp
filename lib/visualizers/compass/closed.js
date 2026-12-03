// @ts-check
/**
 * closed.js — the compass's outside (2026-12-02): the same paper rose as the open page, small, with
 * its points around the rim, the needle on the first point and the compass's title under it. Pure:
 * the top block in, one SVG string out; no DOM, no files, no imports.
 *
 * Every object-making visualizer has an outside from its first day, more than text (Leon,
 * 2026-12-02: "things feel real once they have a shape, always have a shape"). Opened, the rose
 * grows into the page, which shows much more: the papers, the roles, who is where.
 *
 * THIS FILE'S HOME IS bloob-haus-webapp/lib/visualizers/compass/ (one home for drawing code). A host
 * that needs the outside (the catalog, the post office's lists and link previews) uses this file as
 * it is, so keep it free of anything only one host has.
 *
 * The look is written into the SVG (presentation attributes), so a picture printer draws the same
 * thing; a host restyles it with CSS on the class names (bh-compass-out, disc, ring, tick, star,
 * spoke, needle, hub, pt, label, name), which beats presentation attributes.
 */

/**
 * The compass's top block, as any host reads it: `title`, and `points` either as a map
 * (point name → degrees clockwise from north, a full YAML reader) or as `name: degrees` lines
 * (a flat reader that keeps an indented block as text).
 * @typedef {{ title?: unknown, points?: unknown, [key: string]: unknown }} Top
 */
/**
 * The inside, only when the host may read it (core rule 3): the markdown under the top block. With
 * it, points that have no number yet sit where the open page puts them (north, east, south, west,
 * then the widest gap); without it, the outside draws the points its top block names.
 * @typedef {{ md?: string }} Inside
 */

const W = 260, H = 200, CX = 130, CY = 84, R = 52;
const DAY = { ground: "#efeee9", paper: "#fdfcf9", line: "#d9d5ca", slot: "#9c9686", brass: "#9a6c16", ink: "#1d1c18", muted: "#57534a", halo: "#786437" };
const SERIF = "Iowan Old Style, Palatino Linotype, Palatino, Georgia, serif";

/** @param {unknown} s */
function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
/** @param {string} s @param {number} n */
function clip(s, n) {
  return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;
}
/** @param {number} n */
const r1 = (n) => Math.round(n * 10) / 10;
/** @param {number} a */
const norm = (a) => ((a % 360) + 360) % 360;

/**
 * The points the top block names, in the order it names them.
 * @param {unknown} points
 * @returns {Array<[string, number]>}
 */
function namedPoints(points) {
  /** @type {Array<[string, number]>} */
  const out = [];
  if (typeof points === "string") {
    for (const line of points.split("\n")) {
      const m = line.match(/^\s*(.+?):\s*(-?\d+(?:\.\d+)?)\s*$/);
      if (m) out.push([m[1].trim().replace(/^["']|["']$/g, ""), Number(m[2])]);
    }
  } else if (points && typeof points === "object" && !Array.isArray(points)) {
    for (const [k, v] of Object.entries(points)) {
      const n = Number(v);
      if (k.trim() && Number.isFinite(n)) out.push([k.trim(), n]);
    }
  }
  return out;
}

/** The widest gap between placed points, snapped to 5°, as the open page does. @param {number[]} angs */
function gapAngle(angs) {
  const a = [...angs].sort((x, y) => x - y);
  if (!a.length) return 0;
  let best = -1, at = 45;
  a.forEach((v, k) => {
    const nxt = k + 1 < a.length ? a[k + 1] : a[0] + 360;
    if (nxt - v > best) { best = nxt - v; at = (v + (nxt - v) / 2) % 360; }
  });
  return (Math.round(at / 5) * 5) % 360;
}

/**
 * Where each point sits: from the top block, and with the inside, every `#` heading placed the way
 * the open page places it.
 * @param {Top} top @param {Inside} [inside]
 * @returns {Array<{ name: string, angle: number }>}
 */
export function compassPoints(top, inside) {
  const named = namedPoints(top && top.points);
  const md = inside && typeof inside.md === "string" ? inside.md : null;
  if (md == null) return named.map(([name, a]) => ({ name, angle: norm(a) }));
  const known = new Map(named);
  const heads = [];
  let fence = false;
  for (const line of md.replace(/\r\n?/g, "\n").split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const m = !fence && line.match(/^#\s+(.*)$/);
    if (m && m[1].trim()) heads.push(m[1].trim());
  }
  if (!heads.length) return named.map(([name, a]) => ({ name, angle: norm(a) }));
  const defaults = [0, 90, 180, 270];
  /** @type {Array<{ name: string, angle: number | null }>} */
  const pts = heads.map((name, i) => {
    const a = known.get(name);
    return { name, angle: a != null ? norm(a) : i < 4 ? defaults[i] : null };
  });
  for (const p of pts) if (p.angle == null) p.angle = gapAngle(/** @type {number[]} */ (pts.filter((o) => o.angle != null).map((o) => o.angle)));
  return /** @type {Array<{ name: string, angle: number }>} */ (pts);
}

/** @param {number} deg @param {number} r */
const at = (deg, r) => {
  const a = (deg * Math.PI) / 180;
  return [r1(CX + Math.sin(a) * r), r1(CY - Math.cos(a) * r)];
};

/**
 * Words in at most two lines of `max` characters, broken between words.
 * @param {string} text @param {number} max @returns {string[]}
 */
function wrapTwo(text, max) {
  if (text.length <= max) return [text];
  const words = text.split(/\s+/);
  let a = "";
  while (words.length && (a + " " + words[0]).trim().length <= max) a = (a + " " + words.shift()).trim();
  if (!a) return [clip(text, max)];
  return [a, clip(words.join(" "), max)];
}
/** The title in at most two lines. @param {string} title */
const titleLines = (title) => wrapTwo(title, 30);

/**
 * The compass's outside: one SVG, from the top block alone (and the inside, when the host may read it).
 * @param {Top} top @param {Inside} [inside]
 * @returns {string}
 */
export function renderClosed(top, inside) {
  const t = top && typeof top === "object" ? top : {};
  const title = String(t.title ?? "").trim() || "A compass";
  const pts = compassPoints(t, inside);
  const c = DAY;
  const parts = [];
  // a soft halo, then the paper disc, its ring and the ticks every 10°, longer every 45°
  parts.push(`<circle cx="${CX}" cy="${CY}" r="${R + 9}" fill="${c.halo}" fill-opacity="0.05"/>`);
  parts.push(`<circle cx="${CX}" cy="${CY}" r="${R + 4}" fill="${c.halo}" fill-opacity="0.06"/>`);
  parts.push(`<circle class="disc" cx="${CX}" cy="${CY}" r="${R}" fill="${c.paper}" stroke="${c.line}"/>`);
  parts.push(`<circle class="ring" cx="${CX}" cy="${CY}" r="${R - 9}" fill="none" stroke="${c.line}"/>`);
  for (let d = 0; d < 360; d += 10) {
    const major = d % 45 === 0;
    const [x1, y1] = at(d, major ? R - 7 : R - 4), [x2, y2] = at(d, R);
    parts.push(`<line class="tick" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${major ? c.slot : c.line}"/>`);
  }
  for (const p of pts) {
    const [x, y] = at(p.angle, R - 9);
    parts.push(`<line class="spoke" x1="${CX}" y1="${CY}" x2="${x}" y2="${y}" stroke="${c.line}" stroke-dasharray="1.5 3"/>`);
  }
  const s = (R - 9) * 0.82, k = s * 0.1;
  parts.push(`<polygon class="star" points="${[[0, -s], [k, -k], [s, 0], [k, k], [0, s], [-k, k], [-s, 0], [-k, -k]].map(([x, y]) => `${r1(CX + x)},${r1(CY + y)}`).join(" ")}" fill="${c.ground}" stroke="${c.line}"/>`);
  // the needle points at the first point, as the open page does when it opens
  const toward = pts.length ? pts[0].angle : 0;
  const n = R - 13, w = 4.5;
  parts.push(`<g class="needle" transform="rotate(${toward} ${CX} ${CY})"><polygon points="${CX},${r1(CY - n)} ${CX + w},${CY} ${CX - w},${CY}" fill="${c.brass}"/><polygon points="${CX},${r1(CY + n * 0.37)} ${CX + w},${CY} ${CX - w},${CY}" fill="${c.slot}"/></g>`);
  parts.push(`<circle class="hub" cx="${CX}" cy="${CY}" r="3.6" fill="${c.paper}" stroke="${c.brass}" stroke-width="1.4"/>`);
  // each point: a dot on the rim (brass for the first) and its name outside it, like the open page's
  // points. A name shows only where it has room: at most eight, none within 22° of a named one.
  /** @type {number[]} */
  const named = [];
  const near = (/** @type {number} */ a) => named.some((b) => Math.abs(((a - b + 540) % 360) - 180) < 22);
  pts.forEach((p, i) => {
    const [dx, dy] = at(p.angle, R);
    parts.push(`<circle class="pt" cx="${dx}" cy="${dy}" r="${i === 0 ? 2.6 : 2}" fill="${i === 0 ? c.brass : c.slot}"/>`);
    if (named.length >= 8 || near(p.angle)) return;
    named.push(p.angle);
    const a = (p.angle * Math.PI) / 180, sx = Math.sin(a), cy2 = Math.cos(a);
    const [lx, ly] = at(p.angle, R + 8);
    const side = Math.abs(sx) >= 0.35;
    const lines = side ? wrapTwo(p.name, 12) : [clip(p.name, 24)];
    const anchor = side ? (sx > 0 ? "start" : "end") : "middle";
    const lh = 10.5;
    let y = ly + 3.2 - ((lines.length - 1) * lh) / 2;
    if (!side) y = cy2 > 0 ? ly - 1 : ly + 8;
    const spans = lines.map((l, k) => `<tspan x="${lx}" y="${r1(y + k * lh)}">${esc(l)}</tspan>`).join("");
    parts.push(`<text class="label" text-anchor="${anchor}" font-family="${SERIF}" font-size="9.5" fill="${c.muted}">${spans}</text>`);
  });
  const lines = titleLines(title);
  const y0 = lines.length > 1 ? 172 : 180;
  lines.forEach((l, i) => parts.push(`<text class="name" x="${CX}" y="${y0 + i * 17}" text-anchor="middle" font-family="${SERIF}" font-size="15" fill="${c.ink}">${esc(l)}</text>`));
  const label = `${title}, a compass${pts.length ? ` with ${pts.length === 1 ? "one point" : `${pts.length} points`}: ${pts.map((p) => p.name).join(", ")}` : ""}`;
  return `<svg class="bh-compass-out" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${parts.join("")}</svg>`;
}
