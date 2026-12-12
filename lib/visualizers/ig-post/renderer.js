/* ig-post renderer: a post and a look in, 1080 x 1350 HTML out. Pure, except fitText, which measures a mounted page. */

import { esc, FONTS, SMALL, TYPES, lookForPost } from "./looks.js";
import { imageName, matchKind, mdBlocks } from "./parser.js";

/* ---------- pure renderer: content + settings -> 1080x1350 HTML ---------- */
export const W = 1080, H = 1350, SAFE = 34;
export const PAPER = "radial-gradient(circle at 10% 6%, #f7e2a0 0, rgba(247,226,160,0) 46%), radial-gradient(circle at 94% 14%, #f2d2bb 0, rgba(242,210,187,0) 42%), linear-gradient(#efe8d1, #e9e1cb)";
export function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function rgba(h, a) { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; }
export function lum(h) { return hexRgb(h).map((c) => c / 255).map((c) => (c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [.2126, .7152, .0722][i], 0); }
export const inkOn = (h) => (lum(h) > .42 ? "#17151c" : "#ffffff");
export function soften(h, t) { const m = (t || 0) / 100; return "#" + hexRgb(h).map((c) => Math.round(c + (255 - c) * m).toString(16).padStart(2, "0")).join(""); }
export function rgbHsv(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dd = mx - mn; let h = 0; if (dd) { h = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h /= 6; } return [h, mx ? dd / mx : 0, mx]; }
export function hsvHex(h, s, v) { const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s); const [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][((i % 6) + 6) % 6]; return "#" + [r, g, b].map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, "0")).join(""); }
/* one accent for the whole post: the photo's dominant color pushed stronger, or the label's own color */
export function accentFor(c, s, cat) {
  if (s.accent.source === "photo") {
    if (!c.hsv) return s.accent.fallback;
    const k = s.accent.strength / 100;
    return hsvHex(c.hsv.h, c.hsv.s + (1 - c.hsv.s) * k, c.hsv.v + (.88 - c.hsv.v) * k);
  }
  return cat ? soften(cat.color, s.tint) : "#8b8597";
}
export function fillHex(kind, acc) { return kind === "paper" ? "#fbf5e2" : kind === "category" ? acc : kind === "black" ? "#121014" : "#ffffff"; }
export function photoRect(c, s) {
  if (s.space === "bleed") return s.corners > 0 ? { x: SAFE, y: 0, w: W - 2 * SAFE, h: H } : { x: 0, y: 0, w: W, h: H };
  const g = s.mat.margin, aw = W - 2 * g, ah = H - 2 * g, k = Math.min(aw / c.w, ah / c.h), w = c.w * k, h = c.h * k;
  return { x: g + (aw - w) / 2, y: g + (ah - h) / 2, w, h };
}
export function mixHex(a, b, t) { const x = hexRgb(a), y = hexRgb(b); return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join(""); }
export function matHex(s, acc) { const k = s.mat.color; return k === "custom" ? s.mat.custom : k === "category" ? acc : k === "paper" ? "#f3ecda" : k === "black" ? "#121014" : "#ffffff"; }
export function grainOn(hex, amount, extra) { return amount > 0 ? `<div class="grain${lum(hex) < .16 ? " lt" : ""}" style="opacity:${amount / 100};${extra || ""}"></div>` : ""; }
/* measured widths per letter [as written, in caps], so a label never runs off its card */
export const WIDE = { sans: [.57, .72], famil: [.53, .64], gaba: [.53, .66], space: [.62, .62], iserif: [.41, .51], serif: [.58, .78], italic: [.52, .74], mono: [.61, .61], brico: [.53, .62], bagel: [.55, .68], shrik: [.65, .77], fraun: [.51, .72], unbound: [.77, .92], syne: [.95, 1.23], puddle: [.64, .74], martian: [.755, .755], major: [.745, .745], doto: [.61, .61], sync: [.99, .95], michroma: [.77, 1.03] };
/* the biggest label that fits a box, on one to three lines */
export function fitLabel(text, w, h, kk, size, maxLines) {
  const words = text.trim().split(/\s+/); let best = { fs: 0, lines: [text] };
  for (let n = 1; n <= Math.min(maxLines, words.length); n++) {
    let lines = null, lo = Infinity;
    const walk = (i, left, acc) => {
      if (left === 1) { const l = [...acc, words.slice(i).join(" ")], m = Math.max(...l.map((x) => x.length)); if (m < lo) { lo = m; lines = l; } return; }
      for (let j = i + 1; j <= words.length - left + 1; j++) walk(j, left - 1, [...acc, words.slice(i, j).join(" ")]);
    };
    walk(0, n, []);
    const fs = Math.min(size, w / (lo * kk), h / n);
    if (fs > best.fs * 1.04) best = { fs, lines };
  }
  return { fs: Math.max(20, Math.floor(best.fs)), lines: best.lines };
}
const at = (r) => `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;`;
/* the ground a sheet lies on: a flat color with the photo's own colors drifting in, or the photo itself. `raw` is the same without grain, for the glass to blur. */
export function ground(c, s, acc) {
  const hex = matHex(s, acc), full = s.space === "bleed", small = c.small || c.img;
  let h = "";
  if (c.img && full) h = `<img src="${esc(small)}" alt="" style="position:absolute;max-width:none;left:-40px;top:-50px;width:${W + 80}px;height:${H + 100}px;object-fit:cover;filter:blur(${Math.max(12, s.card.blur)}px) saturate(1.15)">`;
  else if (c.img && s.mat.wash > 0) h = `<img src="${esc(small)}" alt="" style="position:absolute;left:-60px;top:-60px;max-width:none;width:${W + 120}px;height:${H + 120}px;object-fit:fill;filter:blur(70px) saturate(1.35);opacity:${s.mat.wash / 100}">`;
  return { hex: c.avg && c.img ? mixHex(hex, c.avg, full ? 1 : s.mat.wash / 100 * .8) : hex, base: hex, raw: h, html: h + grainOn(hex, s.mat.grain) };
}
export function sheetInk(fill, under, op) { return lum(mixHex(under, fill, op / 100)) > .2 ? (fill === "#fbf5e2" ? "#2b200c" : "#17151c") : "#ffffff"; }
/* One piece of frosted glass: the ground and the photos on it, blurred together, under a single layer of paper and grain.
   The border and the card are both this same piece, so their colors run into each other where the photo ends. */
export function glass(s, g, sh, fill, placed) {
  const k = s.card, full = s.space === "bleed";
  const shad = k.shadow > 0 && !full ? `box-shadow:0 16px 60px rgba(20,10,40,${(k.shadow / 100 * .45).toFixed(3)});` : "";
  const under = placed.map((p) => `<img src="${esc(k.blur >= 12 ? p.small || p.img : p.img)}" alt="" style="position:absolute;max-width:none;${at(p)}object-fit:${p.fit || "fill"}">`).join("");
  return `<div style="position:absolute;${at(sh)}border-radius:${full ? 0 : s.sheet.radius}px;overflow:hidden;${shad}">`
    + `<div style="position:absolute;left:${-sh.x}px;top:${-sh.y}px;width:${W}px;height:${H}px;filter:blur(${k.blur}px) saturate(1.2)"><div style="position:absolute;inset:-90px;background:${g.base}"></div>${g.raw}${under}</div>`
    + `<div style="position:absolute;inset:0;background:${rgba(fill, k.opacity / 100)}"></div>${grainOn(fill, k.grain)}</div>`;
}
/* an outline with every corner rounded by r, as a CSS path */
export function roundPath(pts, r) {
  const n = pts.length, d = pts.map(([x, y], i) => {
    const [px, py] = pts[(i + n - 1) % n], [qx, qy] = pts[(i + 1) % n], a = Math.hypot(px - x, py - y), b = Math.hypot(qx - x, qy - y), t = Math.min(r, a / 2, b / 2);
    const f = (v) => Math.round(v * 10) / 10;
    return `${i ? "L" : "M"}${f(x + (px - x) / a * t)} ${f(y + (py - y) / a * t)}Q${f(x)} ${f(y)} ${f(x + (qx - x) / b * t)} ${f(y + (qy - y) / b * t)}`;
  });
  return d.join("") + "Z";
}
/* Markdown blocks as HTML; sizes are in em, so the page's own type size scales them */
function blocksHtml(blocks, acc, c) {
  return blocks.map((b) => {
    if (b.t === "h") return `<div class="md-h" style="font-size:${b.n <= 2 ? 1.3 : .8}em">${b.h}</div>`;
    if (b.t === "q") return `<blockquote style="border-color:${acc}">${b.h}</blockquote>`;
    if (b.t === "list") { const tag = b.ord ? "ol" : "ul"; return `<${tag}>${b.items.map((it) => `<li${it.sub ? ' class="sub"' : ""}>${it.check !== undefined ? (it.check.trim() ? "☑ " : "☐ ") : ""}${it.h}</li>`).join("")}</${tag}>`; }
    if (b.t === "img") { const ph = (c.photos || {})[b.name]; return ph ? `<img src="${esc(ph.img)}" alt="" style="display:block;max-width:100%;max-height:560px;width:auto;height:auto;aspect-ratio:${ph.w}/${ph.h}">` : ""; }
    return `<p>${b.h}</p>`;
  }).join("");
}
/* How many lines a text takes, close enough to leave room for it before it is on a page: letter widths by kind, a little generous. */
export function linesOf(text, width, size, font) {
  const wide = (ch) => font === "mono" ? .61 : (font === "serif" ? .95 : 1) * (/[ilj.,;:'!|]/.test(ch) ? .28 : /[ftr ()\-]/.test(ch) ? .36 : /[mwMW@%]/.test(ch) ? .88 : /[A-Z0-9]/.test(ch) ? .66 : /[^\u0000-\u024f]/.test(ch) ? 1.05 : .55);
  let n = 1, x = 0; const space = wide(" ") * size;
  for (const word of String(text).trim().split(/\s+/)) { const w = [...word].reduce((a, ch) => a + wide(ch), 0) * size * 1.02; if (x && x + space + w > width) { n++; x = w; } else x += (x ? space : 0) + w; while (x > width) { n++; x -= width; } }
  return n;
}
/* the small words: credit, caption, and whatever else the page says. h(width, size) is the room they need. */
function smallWords(c, s, ink, acc, credit, cap) {
  const pill = s.handle.style === "pill", font = s.caption.font, hstyle = pill ? "border:3px solid currentColor;border-radius:999px;padding:5px 20px;font-weight:500;" : s.handle.style === "spaced" ? "text-transform:uppercase;letter-spacing:.16em;font-weight:500;" : "font-weight:600;";
  const blocks = c.text ? mdBlocks(c.text).filter((b) => b.t !== "img") : [], plain = (h) => h.replace(/<[^>]+>/g, "").replace(/&\w+;|&#\d+;/g, "x"), top = credit ? s.handle.size * 1.25 + (pill ? 16 : 0) : 0;
  const h = (w, size) => {
    const one = (t, width = w, z = size) => linesOf(t, width, z, font) * z * 1.3;
    const body = blocks.map((b) => b.t === "list" ? b.items.reduce((a, it) => a + one(plain(it.h), w - size * (it.sub ? 2.2 : 1.1)), 0) + (b.items.length - 1) * size * .2 : b.t === "h" ? one(plain(b.h), w, size * (b.n <= 2 ? 1.3 : .8)) : one(plain(b.h), b.t === "q" ? w - size * .7 - 6 : w));
    const parts = [...(cap ? [one(cap)] : []), ...body];
    return top + (parts.length ? (credit ? 4 : 0) + parts.reduce((a, x) => a + x, 0) + (parts.length - 1) * size * .5 : 0);
  };
  /* the caption's own size if it fits, smaller if it must (never below floor), and cut only when even that is too long */
  const fit = (w, most, floor = 22) => { let size = s.caption.size; while (size > Math.min(floor, s.caption.size) && h(w, size) > most) size -= 2; const need = h(w, size), cut = need > most + 1; return { size, cut, h: cut ? top + 4 + Math.max(1, Math.floor((most - top - 4) / (size * 1.3))) * size * 1.3 : need }; };
  const html = (f, align, extra = "") => !credit && !cap && !blocks.length ? "" : `<div style="display:grid;gap:4px;justify-items:${align};${extra}">`
    + (credit ? `<span style="font-family:${SMALL[s.handle.font]};font-size:${s.handle.size}px;line-height:1.25;white-space:nowrap;color:${s.handle.color === "category" ? acc : ink};${hstyle}">${esc(credit)}</span>` : "")
    + (cap || blocks.length ? `<div class="md" style="font:400 ${f.size}px/1.3 ${SMALL[font]};opacity:.88;--mk:${rgba(acc, .35)};${f.cut ? `max-height:${f.h - top - 4}px;overflow:hidden;` : ""}">${cap ? `<p>${esc(cap)}</p>` : ""}${blocksHtml(blocks, acc, c)}</div>` : "") + `</div>`;
  return { any: !!(credit || cap || blocks.length), body: blocks.length > 0, long: h(700, 28) > 170, fit, html };
}
/* the fading label: how far away it is at second t of a film that lasts `total` seconds (0 = there, 1 = gone). It is back when the film starts over. */
export const fadeLength = (f) => f.show + 2 * f.take + f.away;
export function awayAt(t, f, total = fadeLength(f)) {
  const k = Math.min(1, total / fadeLength(f)), show = f.show * k, take = f.take * k, up = (t - show) / take, down = (total - t) / take, x = Math.max(0, Math.min(1, up, down));
  return x * x * (3 - 2 * x);
}
function fadeStyle(f) {
  const total = fadeLength(f), pc = (t) => `${(t / total * 100).toFixed(2)}%`, name = `bh-fade-${[f.show, f.take, f.away].join("-").replace(/\./g, "_")}`;
  const frames = (n, a, b) => `@keyframes ${name}-${n}{0%,${pc(f.show)},100%{opacity:${a}}${pc(f.show + f.take)},${pc(total - f.take)}{opacity:${b}}}`;
  return `<style>${frames("in", 0, 1)}${frames("out", 1, 0)}.post.fades .away{animation:${name}-in ${total}s ease-in-out infinite}.post.fades .words{animation:${name}-out ${total}s ease-in-out infinite}</style>`;
}
/* the slow zoom: how large the photo is at second t of a film that lasts `total` seconds. "in and out" ends where it starts. */
export const zoomTotal = (s, fades) => Math.max(s.zoom.take, fades ? fadeLength(s.fade) : 0);
export function zoomAt(t, how, far, total) { const x = Math.min(1, t / total), k = how === "out" ? 1 - x : how === "in and out" ? (1 - Math.cos(2 * Math.PI * x)) / 2 : x; return 1 + far / 100 * k; }
function zoomStyle(how, s, total) {
  const name = `bh-zoom-${String(s.zoom.far).replace(".", "_")}`, both = how === "in and out";
  return `<style>@keyframes ${name}{from{transform:scale(1)}to{transform:scale(${1 + s.zoom.far / 100})}}.post .zoom{transform-origin:50% 50%;animation:${name} ${both ? total / 2 : total}s ${both ? "ease-in-out infinite alternate" : how === "out" ? "linear infinite reverse" : "linear infinite"}}</style>`;
}
const zoomOf = (c) => (/^(in|out|in and out)$/.test(c.zoom || "") ? c.zoom : ""), zooms = (c, m = c) => !!zoomOf(c) && !!m.img && !m.video && !m.gif;
/* a photo, or a film in its place (it plays silently while you look) */
const picture = (c, style, zoom) => c.video ? `<video src="${esc(c.video)}" poster="${esc(c.img)}" muted loop autoplay playsinline style="${style}"></video>` : `<img${zoom ? ` class="zoom"` : ""} src="${esc(c.img)}" alt="" style="${style}">`;
/* a photo with its words, on one see-through sheet. c.main is the post's first photo: every page shares its ground. */
export const renderSheet = (c, s, cats) => drawSheet(c, s, cats).html;
export function drawSheet(c, s, cats) {
  const cat = cats[c.cat], full = s.space === "bleed", lead = full ? c : c.main || c, acc = accentFor(c.main || c, s, cat), q = s.sheet, k = s.card, side = q.words === "side";
  /* words: ghosts only show in an editor, while the post is still blank */
  const blank = !!c.demo && !cat && !c.label && !c.credit && !c.caption && !c.text, text = cat ? cat.label : c.label || (blank ? "Label" : ""), credit = c.credit || (blank ? "@credit" : ""), cap = c.caption || (blank ? "a short caption" : "");
  const fh = fillHex(k.fill, acc), g = ground(lead, s, acc), m = full ? 0 : s.mat.margin, b = q.width;
  const over = q.overlap > q.bar, ink = sheetInk(fh, over && c.avg ? c.avg : g.hex, k.opacity), small = smallWords(c, s, ink, acc, credit, cap), wordless = !text && !small.any;
  const f = FONTS[s.label.font] || FONTS.sans, kk = (WIDE[s.label.font] || WIDE.sans)[s.label.caps ? 1 : 0], right = s.label.align === "right", pad = Math.max(30, b), gap = small.any && text ? 14 : 0;
  const most = small.long ? s.label.size * .8 : s.label.size; /* much to say: the label steps back a little */
  const wide = !side && !full && !over && (small.body || small.long);
  const place = (bar) => {
    const L = side ? bar : b, B = side ? b : bar;
    if (full) return { sh: { x: 0, y: 0, w: W, h: H }, p: { x: L, y: b, w: W - L - b, h: H - b - B } };
    const aw = W - 2 * m - L - b, ah = H - 2 * m - b - B, r = Math.min(aw / c.w, ah / c.h), w = c.w * r, h = c.h * r, sh = { w: w + L + b, h: h + b + B };
    /* words under a narrow photo: the sheet keeps the full width, so the words run edge to edge and the photo sits in the middle */
    if (wide) sh.w = Math.max(sh.w, W - 2 * m);
    sh.x = (W - sh.w) / 2; sh.y = (H - sh.h) / 2;
    return { sh, p: { x: sh.x + (sh.w - w - L - b) / 2 + L, y: sh.y + b, w, h } };
  };
  let bar = wordless ? b : Math.max(b, q.bar), { sh, p } = place(bar), ov = wordless ? 0 : Math.min(q.overlap, (side ? p.w : p.h) * .8), z, words = "", cut = false;
  const draw = (lab) => text ? `<div style="font:${f.it ? "italic " : ""}${f.w} ${lab.fs}px/1 ${f.fam};${f.fv ? `font-variation-settings:${f.fv};` : ""}text-transform:${s.label.caps ? "uppercase" : "none"};white-space:nowrap">${lab.lines.map(esc).join("<br>")}</div>` : "";
  if (side) {
    /* the sheet's side grows with the words, up to a point */
    let fit, mw;
    for (let i = 0; i < 4; i++) {
      const len = sh.h - 2 * pad, cutL = Math.max(0, SAFE - sh.x), widest = 380 - cutL; mw = len * (text ? (small.long ? .56 : .42) : 1);
      fit = small.fit(mw, widest * .84);
      const want = wordless ? b : Math.min(380, Math.max(q.bar, b, fit.h / .84 + cutL - ov)); if (Math.abs(want - bar) < 2) break;
      bar = want; ({ sh, p } = place(bar));
    }
    z = { x: sh.x, y: sh.y, w: bar + ov, h: sh.h };
    const cutL = Math.max(0, SAFE - z.x), len = z.h - 2 * pad, thick = z.w - cutL, lab = fitLabel(text || " ", small.any ? len - mw - 28 : len, Math.min(thick, 260) * .74, kk, most, 3); cut = fit.cut;
    if (!small.long && small.any) Object.assign(lab, fitLabel(text || " ", len * .64, thick * .74, kk, most, 2));
    words = `<div style="position:absolute;left:${z.x + cutL}px;top:${z.y + z.h}px;width:${z.h}px;height:${thick}px;transform-origin:0 0;transform:rotate(-90deg);box-sizing:border-box;padding:0 ${pad}px;display:flex;align-items:center;justify-content:space-between;gap:28px;color:${ink}">${draw(lab)}${small.html(fit, small.long ? "start" : "end", small.long ? `width:${mw}px;` : "text-align:right;max-width:42%;")}</div>`;
  } else {
    /* the card grows with the words: over the photo, or below it when that is where they live */
    const zone = (span, o) => { const w = over ? Math.min(sh.w, p.x + p.w - sh.x) : sh.w, zw = over ? Math.min(w, sh.w * span / 100 - (sh.x + sh.w - p.x - p.w)) : sh.w * span / 100, x = over ? p.x + p.w - zw : sh.x + sh.w - zw; return over ? { x, y: p.y + p.h - o, w: zw, h: o } : { x, y: p.y + p.h, w: zw, h: bar }; };
    /* under the photo, the words keep their size (one step smaller at most) and the card grows instead, so a page can hold a longer story */
    let span = q.span, fit, lab, inner, py; const floor = over ? 22 : s.caption.size - 2, most2 = H * .56;
    const measure = (limit) => {
      const r = zone(span, ov), cutL = Math.max(0, SAFE - r.x), cr = Math.max(0, r.x + r.w - (W - SAFE)); inner = { l: pad + cutL, r: pad + cr, w: r.w - 2 * pad - cutL - cr }; py = Math.min(26, r.h * .12);
      lab = fitLabel(text || " ", inner.w, 9999, kk, most, 3); const lh = text ? lab.fs * lab.lines.length : 0;
      fit = small.any ? small.fit(inner.w, limit - 2 * 26 - gap - Math.min(lh, most * 1.2), floor) : { size: 0, h: 0, cut: false };
      return lh + fit.h + gap + 2 * 26;
    };
    if (over) {
      const limit = p.h * .74; let need = measure(limit);
      if (need > p.h * .42 && need > ov && span < 100) { span = 100; need = measure(limit); }
      if (small.long && need > ov) ov = Math.min(limit, need);
    } else if (!wordless) for (let i = 0; i < 4; i++) {
      const need = measure(most2), want = small.any ? Math.max(b, q.bar, Math.min(most2, need)) : Math.max(b, q.bar); if (Math.abs(want - bar) < 2) break;
      bar = want; ({ sh, p } = place(bar)); ov = Math.min(q.overlap, p.h * .8);
    }
    measure(over ? ov : bar); z = zone(span, ov); cut = fit.cut;
    lab = fitLabel(text || " ", inner.w, z.h - 2 * py - fit.h - gap, kk, most, 3);
    if (!wordless) words = `<div style="position:absolute;${at(z)}box-sizing:border-box;padding:${py}px ${inner.r}px ${py}px ${inner.l}px;display:grid;align-content:center;gap:${gap}px;text-align:${right ? "right" : "left"};justify-items:${right ? "end" : "start"};color:${ink}">${draw(lab)}${small.html(fit, right ? "end" : "start")}</div>`;
  }
  const sheet = glass(s, g, sh, fh, c.img ? [full ? { ...c, x: 0, y: 0, w: W, h: H, fit: "cover" } : { ...c, ...p }] : []);
  /* the photo lies on the glass, cut away where the card is */
  const cx = side ? 0 : Math.max(0, z.x - p.x), cy = p.h - ov, outline = (pts) => roundPath(pts, s.photo.radius), whole = [[0, 0], [p.w, 0], [p.w, p.h], [0, p.h]];
  const shape = outline(side ? [[ov, 0], [p.w, 0], [p.w, p.h], [ov, p.h]] : ov <= 0 ? whole : cx <= 0 ? [[0, 0], [p.w, 0], [p.w, cy], [0, cy]] : [[0, 0], [p.w, 0], [p.w, cy], [cx, cy], [cx, p.h], [0, p.h]]), clip = `clip-path:path('${shape}')`;
  const inside = full ? `position:absolute;max-width:none;left:${-p.x}px;top:${-p.y}px;width:${W}px;height:${H}px;object-fit:cover` : c.alpha ? "object-fit:contain" : "";
  const fades = !!c.fade && !wordless, photo = c.img ? `<div class="ph" style="${at(p)}${clip}">${picture(c, inside, zooms(c))}</div>` + (fades && ov > 0 ? `<div class="ph away" style="${at(p)}clip-path:path('${outline(whole)}')">${picture(c, inside, zooms(c))}</div>` : "")
    : `<div class="ph empty" style="${at(p)}${clip}">Your photo</div>`;
  /* where the photo sits, for whoever makes a film of this */
  const slots = c.img ? [{ media: c, at: { x: p.x, y: p.y }, clip: shape, whole: outline(whole), into: full ? { x: 0, y: 0, w: W, h: H } : p, zoom: zooms(c) ? zoomOf(c) : "" }] : [];
  return { cut, slots, fades, html: `<div class="post${fades ? " fades" : ""}" style="background:${g.base}">${fades ? fadeStyle(s.fade) : ""}${zooms(c) ? zoomStyle(zoomOf(c), s, zoomTotal(s, fades)) : ""}${g.html}${sheet}${photo}<div class="words${blank ? " ghost" : ""}">${words}</div></div>` };
}
/* Rows of whole photos, never cropped: tries every way to break them into rows and keeps the one that shows them largest. */
export function layRows(sizes, w, h, gap) {
  const n = sizes.length, ratio = sizes.map((p) => p.w / p.h); let best = null;
  for (let mask = 0; mask < 1 << (n - 1); mask++) {
    const rows = [[0]];
    for (let i = 1; i < n; i++) { if (mask >> (i - 1) & 1) rows.push([i]); else rows[rows.length - 1].push(i); }
    const sum = rows.map((r) => r.reduce((a, i) => a + ratio[i], 0));
    /* total height is linear in the width, so the width that fits is a division away */
    const per = sum.reduce((a, x) => a + 1 / x, 0), lost = rows.reduce((a, r, i) => a + gap * (r.length - 1) / sum[i], 0), room = h - gap * (rows.length - 1);
    const cw = Math.min(w, (room + lost) / per); if (cw <= 0) continue;
    const heights = rows.map((r, i) => (cw - gap * (r.length - 1)) / sum[i]); if (heights.some((x) => x <= 0)) continue;
    const areas = rows.flatMap((r, i) => r.map((j) => ratio[j] * heights[i] ** 2)), score = areas.reduce((a, x) => a + x, 0) + n * Math.min(...areas);
    if (!best || score > best.score) best = { score, rows, heights, cw };
  }
  const out = []; let y = 0;
  best.rows.forEach((r, i) => { let x = 0; for (const j of r) { out[j] = { x, y, w: ratio[j] * best.heights[i], h: best.heights[i] }; x += out[j].w + gap; } y += best.heights[i] + gap; });
  return { boxes: out, w: best.cw, h: y - gap };
}
/* more photos on the same sheet, which shows between them */
export const renderPhotos = (c, s, cats) => drawPhotos(c, s, cats).html;
export function drawPhotos(c, s, cats) {
  const cat = cats[c.cat], lead = c.main || c.list[0] || c, acc = accentFor(lead, s, cat), k = s.card, b = s.sheet.on ? s.sheet.width : 34, s2 = s.space === "bleed" ? { ...s, space: "white" } : s;
  const fh = fillHex(k.fill, acc), g = ground(lead, s2, acc), m = s.mat.margin, ink = sheetInk(fh, g.hex, k.opacity), small = smallWords(c, s, ink, acc, c.credit, c.caption), fit = small.fit(W - 2 * m - 2 * b, H * .4);
  const foot = small.any ? fit.h + 40 : b, list = c.list.length ? c.list : [{ w: 4, h: 5 }];
  const r = layRows(list, W - 2 * m - 2 * b, H - 2 * m - b - foot, b);
  /* narrow photos leave a narrow sheet: words then get the full width, the width they were measured at */
  if (small.long || small.body) { const x = (W - 2 * m - 2 * b - r.w) / 2; for (const p of r.boxes) p.x += x; r.w = W - 2 * m - 2 * b; }
  const sh = { w: r.w + 2 * b, h: r.h + b + foot };
  sh.x = (W - sh.w) / 2; sh.y = (H - sh.h) / 2;
  const boxes = r.boxes.map((p) => ({ ...p, x: p.x + sh.x + b, y: p.y + sh.y + b }));
  const photos = list.map((p, i) => p.img ? `<div class="ph" style="${at(boxes[i])}border-radius:${s.photo.radius}px">${picture(p, "", zooms(c, p))}</div>` : `<div class="ph empty" style="${at(boxes[i])}">${esc(p.name || "More photos")}</div>`).join("");
  const words = small.any ? `<div style="position:absolute;left:${sh.x + b}px;top:${sh.y + sh.h - foot}px;width:${r.w}px;height:${foot}px;display:grid;align-content:center;color:${ink}">${small.html(fit, "start")}</div>` : "";
  const slots = list.map((m, i) => ({ media: m, at: { x: boxes[i].x, y: boxes[i].y }, into: boxes[i] })).filter((x) => x.media.img).map((x) => { const d = roundPath([[0, 0], [x.into.w, 0], [x.into.w, x.into.h], [0, x.into.h]], s.photo.radius); return { ...x, clip: d, whole: d, zoom: zooms(c, x.media) ? zoomOf(c) : "" }; });
  return { cut: fit.cut, slots, html: `<div class="post" style="background:${g.base}">${slots.some((x) => x.zoom) ? zoomStyle(zoomOf(c), s, zoomTotal(s)) : ""}${g.html}${glass(s2, g, sh, fh, list.map((p, i) => ({ ...p, ...boxes[i] })).filter((p) => p.img))}${photos}${words}</div>` };
}
export function renderPost(c, s, cats) {
  if (s.sheet.on) return renderSheet(c, s, cats);
  const cat = cats[c.cat], acc = accentFor(c, s, cat), tone = c.tone || acc, r = photoRect(c, s);
  const matBg = s.mat.color === "paper" ? PAPER : s.mat.color === "category" ? acc : s.mat.color === "black" ? "#121014" : s.mat.color === "custom" ? s.mat.custom : "#ffffff";
  const matInk = s.mat.color === "paper" ? "#33260e" : inkOn(s.mat.color === "category" ? acc : s.mat.color === "black" ? "#121014" : "#ffffff");
  /* the label-color glow uses the unsoftened color, so it still shows on a white mat */
  const haloHex = s.photo.haloColor === "white" ? "#ffffff" : s.photo.haloColor === "category" ? (s.accent.source === "photo" || !cat ? acc : cat.color) : "#ffe8a0";
  const fromPhoto = s.photo.haloColor === "photo";
  const glow = s.photo.halo > 0 && !fromPhoto ? `, 0 0 ${Math.round(s.photo.halo)}px ${rgba(haloHex, (s.photo.halo / 100) * .75)}` : "";
  const shadow = `0 0 0 ${s.photo.outline}px ${s.photo.outlineColor}${glow}`;
  /* a cut-out PNG: outline and glow follow the picture's own shape */
  const o = s.photo.outline, oc = s.photo.outlineColor;
  const cutFilter = ((o > 0 ? `drop-shadow(${o}px 0 0 ${oc}) drop-shadow(-${o}px 0 0 ${oc}) drop-shadow(0 ${o}px 0 ${oc}) drop-shadow(0 -${o}px 0 ${oc}) ` : "")
    + (s.photo.halo > 0 && !fromPhoto ? `drop-shadow(0 0 ${Math.round(s.photo.halo * .5)}px ${rgba(haloHex, Math.min(1, s.photo.halo / 100 * .95))}) drop-shadow(0 0 ${Math.round(s.photo.halo * .15)}px ${rgba(haloHex, Math.min(1, s.photo.halo / 100 * .8))})` : "")).trim() || "none";
  const photo = c.img && c.alpha
    ? `<div class="ph cut" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px"><img src="${esc(c.img)}" alt="" style="object-fit:contain;filter:${cutFilter}"></div>`
    : c.img
    ? `<div class="ph" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;border-radius:${s.photo.radius}px;box-shadow:${shadow}"><img src="${esc(c.img)}" alt=""></div>`
    : `<div class="ph empty" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;border-radius:${s.photo.radius}px">Your photo</div>`;
  /* layers under the photo: a blurred copy for the photo-colored glow, and stretched edge pixels for the smear */
  let under = "";
  if (c.img && fromPhoto && s.photo.halo > 0) {
    const bl = Math.round(s.photo.halo * .8), op = Math.min(1, s.photo.halo / 55).toFixed(2);
    under += `<img src="${esc(c.img)}" alt="" style="position:absolute;left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;object-fit:${c.alpha ? "contain" : "cover"};filter:blur(${bl}px) saturate(1.5) brightness(1.15);opacity:${op};transform:scale(1.06);pointer-events:none">`;
  }
  if (c.img && c.strips && s.photo.smear > 0 && s.space !== "bleed") {
    const Ls = s.photo.smear, sf = s.photo.smearBlur > 0 ? `filter:blur(${s.photo.smearBlur}px);` : "", st = c.strips;
    const strip = (src, pos, dir) => `<img src="${src}" alt="" style="position:absolute;${pos};${sf}-webkit-mask-image:linear-gradient(${dir}, #000, transparent);mask-image:linear-gradient(${dir}, #000, transparent);pointer-events:none">`;
    under += strip(st.top, `left:${r.x}px;top:${r.y - Ls}px;width:${r.w}px;height:${Ls}px`, "to top")
      + strip(st.bottom, `left:${r.x}px;top:${r.y + r.h}px;width:${r.w}px;height:${Ls}px`, "to bottom")
      + strip(st.left, `left:${r.x - Ls}px;top:${r.y}px;width:${Ls}px;height:${r.h}px`, "to left")
      + strip(st.right, `left:${r.x + r.w}px;top:${r.y}px;width:${Ls}px;height:${r.h}px`, "to right");
  }
  let corners = "";
  if (s.corners > 0) {
    const R = s.corners, wd = (pos, at) => `<div style="position:absolute;${pos};width:${R}px;height:${R}px;background:radial-gradient(circle at ${at}, transparent ${R - .5}px, ${acc} ${R}px)"></div>`;
    corners = `<div style="position:absolute;top:0;bottom:0;left:0;width:${SAFE}px;background:${acc}"></div><div style="position:absolute;top:0;bottom:0;right:0;width:${SAFE}px;background:${acc}"></div>`
      + wd(`left:${SAFE}px;top:0`, "100% 100%") + wd(`right:${SAFE}px;top:0`, "0% 100%") + wd(`left:${SAFE}px;bottom:0`, "100% 0%") + wd(`right:${SAFE}px;bottom:0`, "0% 0%");
  }
  /* card */
  const k = s.card, fh = fillHex(k.fill, acc), ink = k.fill === "paper" ? "#33260e" : inkOn(fh);
  const lineC = k.lineColor === "photo" ? tone : k.lineColor === "ink" ? ink : acc;
  const bleed = s.space === "bleed";
  let right = bleed ? SAFE + 44 : Math.max(SAFE + 12, W - (r.x + r.w) - k.overhang);
  let bottom = bleed ? 72 : Math.max(28, H - (r.y + r.h) - k.drop), left = null;
  /* if the card reaches the grid's edge, run it to the post's edge too */
  if (!bleed && right < SAFE + 24) right = 0;
  if (k.anchor === "right" || k.anchor === "both") { left = Math.min(W - 480, Math.max(SAFE + 40, bleed ? 300 : r.x + r.w - (k.width - k.overhang))); right = 0; }
  if (k.anchor === "bottom" || k.anchor === "both") bottom = 0;
  const padR = right === 0 ? k.padding + SAFE : k.padding, padB = bottom === 0 ? k.padding + 16 : k.padding;
  const border = k.border > 0 ? `border:${k.border}px solid ${k.borderColor};` : "";
  const topLine = k.line > 0 ? `border-top:${k.line}px solid ${lineC};` : "";
  const blur = k.blur > 0 ? `-webkit-backdrop-filter:blur(${k.blur}px) saturate(1.15);backdrop-filter:blur(${k.blur}px) saturate(1.15);` : "";
  const shad = k.shadow > 0 ? `box-shadow:0 12px 44px rgba(20,10,40,${(k.shadow / 100 * .4).toFixed(3)});` : "";
  const avail = (left !== null ? W - left : Math.min(k.width, W - right - SAFE - 12)) - k.padding - padR;
  const cardStyle = `${left !== null ? `left:${left}px;` : `max-width:${k.width}px;`}right:${right}px;bottom:${bottom}px;padding:${k.padding}px ${padR}px ${padB}px ${k.padding}px;`
    + `background:${rgba(fh, k.opacity / 100)};color:${ink};${border}${topLine}${blur}${shad}border-radius:${k.radius}px;`
    + `text-align:${s.label.align};justify-items:${s.label.align === "right" ? "end" : "start"};`;
  /* words */
  const labelText = cat ? cat.label : c.label || (c.demo ? "Label" : "");
  const f = FONTS[s.label.font] || FONTS.sans, L = Math.max(...labelText.split(/\s+/).map((w) => w.length), 1);
  const kk = s.label.caps ? (f.kc ?? f.k) : f.k;
  const fs = Math.max(24, Math.min(s.label.size, Math.floor(avail / (L * kk))));
  const label = `<div class="${cat || c.label ? "" : "ghost"}" style="font:${f.it ? "italic " : ""}${f.w} ${fs}px/.95 ${f.fam};${f.fv ? `font-variation-settings:${f.fv};` : ""}letter-spacing:${s.label.font === "mono" ? ".01em" : "-.008em"};text-transform:${s.label.caps ? "uppercase" : "none"};text-wrap:balance">${esc(labelText)}</div>`;
  const hc = s.handle.color === "category" ? (k.fill === "category" ? ink : rgba(acc, 1)) : ink;
  const hstyle = s.handle.style === "pill" ? `border:3px solid currentColor;border-radius:999px;padding:6px 22px;text-transform:uppercase;letter-spacing:.04em;font-weight:500;`
    : s.handle.style === "spaced" ? `text-transform:uppercase;letter-spacing:.16em;font-weight:500;` : `font-weight:600;`;
  const handle = !c.credit && !c.demo ? "" : `<span class="${c.credit ? "" : "ghost"}" style="font-family:${SMALL[s.handle.font]};font-size:${s.handle.size}px;line-height:1.2;color:${hc};${hstyle}justify-self:${s.label.align === "right" ? "end" : "start"}">${esc(c.credit || "@credit")}</span>`;
  const caption = !c.caption && !c.demo ? "" : `<span class="${c.caption ? "" : "ghost"}" style="font:400 ${s.caption.size}px/1.3 ${SMALL[s.caption.font]};opacity:${c.caption ? .8 : .35}">${esc(c.caption || "a short caption")}</span>`;
  const cardGrain = k.grain > 0 ? `<div class="grain" style="opacity:${k.grain / 100}"></div>` : "";
  return `<div class="post" style="background:${matBg};color:${matInk}">${s.mat.grain > 0 ? `<div class="grain" style="opacity:${s.mat.grain / 100}"></div>` : ""}${under}${photo}${corners}`
    + `<div class="card" style="${cardStyle}">${cardGrain}${label}<div class="meta">${handle}${caption}</div></div></div>`;
}
/* shrink a text page until it fits its card. It measures the mounted page, so the editor and the PNG export agree. */
export function fitText(root) {
  const block = root.querySelector(".p2 .block"), md = block && block.querySelector(".md");
  if (!md) return null;
  const title = block.querySelector(".p2title");
  for (let f = 52; f >= 26; f -= 2) {
    md.style.fontSize = f + "px"; if (title) title.style.fontSize = Math.round(f * 1.3) + "px";
    if (block.scrollHeight <= block.clientHeight + 1) return { size: f, fits: true };
  }
  return { size: 26, fits: false };
}
export const op2 = (o) => Math.max(o, 40) / 100;
/* a page of words. c.text is Markdown; c.n and c.of are the page number and how many there are. */
export function renderNote(c, s, cats) {
  c = { ...c.main, ...c };
  const cat = cats[c.cat], acc = accentFor(c, s, cat), tone = c.tone || acc, k = s.card;
  const fh = fillHex(k.fill, acc), ink = k.fill === "paper" ? "#33260e" : inkOn(fh), lineC = k.lineColor === "photo" ? tone : k.lineColor === "ink" ? ink : acc;
  const bg = c.img ? `<img class="bgimg" src="${esc(c.img)}" alt="">` : `<div style="position:absolute;inset:0;background:${rgba(acc, .22)}"></div>`;
  const on = s.sheet.on, gr = on ? ground(c, s.space === "bleed" ? { ...s, space: "white" } : s, acc) : null, pm = Math.max(48, s.mat.margin), ink2 = on ? sheetInk(fh, gr.hex, k.opacity) : ink;
  const style = on ? `background:${rgba(fh, op2(k.opacity))};color:${ink2};border-radius:${s.sheet.radius}px;--mk:${rgba(acc, .35)};left:${pm}px;top:${pm}px;transform:none;width:${W - 2 * pm}px;height:${H - 2 * pm}px;max-height:none;align-content:start;padding:76px 76px 90px;`
    : `background:${rgba(fh, Math.max(k.opacity, 40) / 100)};color:${ink};border-radius:${k.radius}px;--mk:${rgba(acc, .35)};`
    + (k.border > 0 ? `border:${k.border}px solid ${k.borderColor};` : "") + (k.line > 0 ? `border-top:${k.line}px solid ${lineC};` : "")
    + (k.blur > 0 ? `-webkit-backdrop-filter:blur(${k.blur}px);backdrop-filter:blur(${k.blur}px);` : "");
  const kick = `<div style="font:600 28px/1 var(--sans);text-transform:uppercase;letter-spacing:.14em;color:${on ? ink2 : k.fill === "category" ? ink : acc}">${esc(cat ? cat.label : c.label || "")}</div>`;
  const fam = s.page2.font === "sans" ? "var(--sans)" : "var(--serif)", all = mdBlocks(c.text || ""), titleBlock = all[0] && all[0].t === "h" ? all.shift() : null, f = 52;
  let body;
  if (!titleBlock && !all.length) body = c.demo ? `<div class="ghost" style="font:400 52px/1.3 ${fam};text-wrap:pretty">Two or three lines in your own words.</div>` : "";
  else {
    const title = titleBlock ? `<div class="p2title" style="font:500 ${Math.round(f * 1.3)}px/1.1 ${fam}">${titleBlock.h}</div>` : "";
    const blocks = blocksHtml(all, acc, c);
    body = `${title}<div class="md" style="font:400 ${f}px/1.3 ${fam}">${blocks}</div>`;
  }
  return `<div class="post p2" style="background:${on ? gr.base : "#fff"}">${on ? gr.html : bg}<div class="block" style="${style}">${on ? grainOn(fh, k.grain) : k.grain > 0 ? `<div class="grain" style="opacity:${k.grain / 100}"></div>` : ""}${kick}${body}</div><div class="count"${on ? ` style="color:${ink2};right:${pm + 40}px;bottom:${pm + 36}px"` : ""}>${c.of > 1 ? `${c.n} / ${c.of}` : ""}</div></div>`;
}

/* One page of a post, whatever its type. `post` comes from parsePostBlocks, `photos` maps a file name to what readPhoto found.
   This is the one door every host uses: the web editor, the Obsidian pane, the exporter. */
export function drawPage(post, i, look, cats, photos = {}, demo = false) {
  const page = post.pages[i], first = post.pages[0], s = lookForPost(look, { type: page.type, background: page.background || post.background });
  const lead = [...post.pages].sort((a, b) => (a.type === "note") - (b.type === "note")).flatMap((p) => p.images).map((n) => photos[n]).find(Boolean) || null;
  /* a framed page after the first shows its own title or none: the first page's title is never repeated large */
  const kind = i && TYPES[page.type].framed ? page.kind : first.kind, cat = matchKind(kind, cats);
  const c = { cat, label: cat ? "" : kind, credit: page.credit || (i && TYPES[page.type].framed ? first.credit : ""), caption: page.caption, text: page.type === "note" ? page.text : page.text.split("\n").filter((l) => !imageName(l)).join("\n").trim(), fade: page.fade === "label", zoom: page.zoom, main: lead, photos, demo, n: i + 1, of: post.pages.length };
  const missing = page.images.filter((n) => !photos[n]);
  /* a page moves, and saves as a film, when its label fades, a photo is a film or a GIF, or it has a sound */
  const told = (r) => ({ look: s, missing, sound: page.sound, slots: [], fades: false, cut: false, fit: false, ...r, moves: !!page.sound || !!r.fades || (r.slots || []).some((x) => x.media.video || x.media.gif || x.zoom) });
  if (page.type === "note") return told({ empty: !page.text, html: renderNote(c, s, cats), fit: true });
  if (page.type === "photos") return told({ empty: !page.images.length, ...drawPhotos({ ...c, list: page.images.map((n) => photos[n] || { w: 4, h: 5, name: n }) }, s, cats) });
  const own = photos[page.images[0]], d = { img: null, w: 4, h: 5, ...own, ...c }, r = s.sheet.on ? drawSheet(d, s, cats) : { html: renderPost(d, s, cats) };
  return told({ empty: !page.images.length, ...r });
}
