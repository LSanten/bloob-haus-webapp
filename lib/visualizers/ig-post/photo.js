/* ig-post: what the drawing needs to know about a photo (colors, cut-out, size). Browser only: it reads pixels from a canvas. */

import { rgbHsv } from "./renderer.js";

/* ---------- photo color: strongest hue in the picture ---------- */
export function photoTone(img) {
  try {
    const cv = document.createElement("canvas"); cv.width = cv.height = 64;
    const x = cv.getContext("2d"); x.drawImage(img, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data, bins = {};
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx, s = mx ? (mx - mn) / mx : 0;
      if (s < .22 || v < .18 || v > .97) continue;
      let h = 0; if (mx !== mn) { h = mx === r ? (g - b) / (mx - mn) + (g < b ? 6 : 0) : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h /= 6; }
      const key = Math.floor(h * 24) % 24, w = s * v, a = bins[key] || (bins[key] = [0, 0, 0, 0]);
      a[0] += d[i] * w; a[1] += d[i + 1] * w; a[2] += d[i + 2] * w; a[3] += w;
    }
    const best = Object.values(bins).sort((p, q) => q[3] - p[3])[0];
    if (!best || best[3] < 40) return null;
    let [r, g, b] = [best[0] / best[3] / 255, best[1] / best[3] / 255, best[2] / best[3] / 255];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let s = mx ? (mx - mn) / mx : 0, v = mx;
    let h = 0; if (mx !== mn) { h = mx === r ? (g - b) / (mx - mn) + (g < b ? 6 : 0) : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; h /= 6; }
    s = Math.max(s, .5); v = Math.min(Math.max(v, .62), .82);
    const i6 = Math.floor(h * 6), fr = h * 6 - i6, p = v * (1 - s), q = v * (1 - fr * s), t = v * (1 - (1 - fr) * s);
    [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i6 % 6];
    return "#" + [r, g, b].map((c) => Math.round(c * 255).toString(16).padStart(2, "0")).join("");
  } catch (e) { return null; }
}

export function dominantHSV(img) {
  try {
    const cv = document.createElement("canvas"); cv.width = cv.height = 64;
    const x = cv.getContext("2d"); x.drawImage(img, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data, bins = {};
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      const [h, s, v] = rgbHsv(d[i], d[i + 1], d[i + 2]);
      if (s < .18 || v < .15 || v > .98) continue;
      const k = Math.floor(h * 24) % 24, w = s * v, a = bins[k] || (bins[k] = [0, 0, 0, 0]);
      a[0] += d[i] * w; a[1] += d[i + 1] * w; a[2] += d[i + 2] * w; a[3] += w;
    }
    const best = Object.values(bins).sort((p, q) => q[3] - p[3])[0];
    if (!best || best[3] < 30) return null;
    const [h, s, v] = rgbHsv(best[0] / best[3], best[1] / best[3], best[2] / best[3]);
    return { h, s, v };
  } catch (e) { return null; }
}
export function smallCopy(img) {
  try { const cv = document.createElement("canvas"), f = 200 / Math.max(img.naturalWidth, img.naturalHeight); cv.width = Math.max(1, Math.round(img.naturalWidth * f)); cv.height = Math.max(1, Math.round(img.naturalHeight * f)); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); return cv.toDataURL("image/png"); } catch (e) { return null; }
}
export function averageHex(img) {
  try {
    const cv = document.createElement("canvas"); cv.width = cv.height = 24; const x = cv.getContext("2d"); x.drawImage(img, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data, a = [0, 0, 0]; let n = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; a[0] += d[i]; a[1] += d[i + 1]; a[2] += d[i + 2]; n++; }
    return n ? "#" + a.map((v) => Math.round(v / n).toString(16).padStart(2, "0")).join("") : null;
  } catch (e) { return null; }
}
export function edgeStrips(img) {
  try {
    const w = img.naturalWidth, h = img.naturalHeight, n = 800, inset = Math.max(1, Math.round(Math.min(w, h) * .004));
    const mk = (cw, ch, sx, sy, sw, sh) => { const cv = document.createElement("canvas"); cv.width = cw; cv.height = ch; cv.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch); return cv.toDataURL("image/png"); };
    return { top: mk(n, 1, 0, inset, w, 1), bottom: mk(n, 1, 0, h - 1 - inset, w, 1), left: mk(1, n, inset, 0, 1, h), right: mk(1, n, w - 1 - inset, 0, 1, h) };
  } catch (e) { return null; }
}
export function hasAlpha(img) {
  try {
    const cv = document.createElement("canvas"); cv.width = cv.height = 96;
    const x = cv.getContext("2d"); x.drawImage(img, 0, 0, 96, 96);
    const d = x.getImageData(0, 0, 96, 96).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  } catch (e) {}
  return false;
}


/* everything renderPost needs about a loaded <img>, ready to spread into a post */
export function readPhoto(img, src, mayHaveAlpha = true) {
  const alpha = mayHaveAlpha && hasAlpha(img);
  return { img: src, w: img.naturalWidth, h: img.naturalHeight, tone: photoTone(img), hsv: dominantHSV(img), small: smallCopy(img), avg: averageHex(img), alpha, strips: alpha ? null : edgeStrips(img) };
}
/* a light copy for the small pictures */
export function lighter(img, type) { const f = Math.min(1, 560 / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement("canvas"); cv.width = Math.round(img.naturalWidth * f); cv.height = Math.round(img.naturalHeight * f); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); return cv.toDataURL(type, .86); }
/* A photo, GIF or film by its address. A film is read through one of its first frames, which stands in wherever nothing can move. */
export async function loadMedia(url, type) {
  const film = /^(video\/|mp4|mov|m4v|webm)/.test(type) ? await openFilm(url) : null, img = new Image();
  img.src = film ? film.still : url; await img.decode();
  const p = readPhoto(img, img.src, !film && !/jpe?g/.test(type)), gif = /gif/.test(type);
  return { ...p, ...(film ? { video: url, seconds: film.seconds } : {}), ...(gif ? { gif: true } : {}), light: { ...p, img: lighter(img, p.alpha ? "image/png" : "image/jpeg") } };
}
const when = (el, ok, ms = 15000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error("This film took too long to open.")), ms); el.addEventListener(ok, () => { clearTimeout(t); res(); }, { once: true }); el.addEventListener("error", () => { clearTimeout(t); rej(new Error("This film can't be opened here.")); }, { once: true }); });
async function openFilm(url) {
  const v = document.createElement("video"); v.muted = true; v.preload = "auto"; v.playsInline = true;
  const ready = when(v, "loadeddata"); v.src = url; await ready;
  const at = Math.min(.1, (v.duration || 0) / 2); if (at > 0) { const there = when(v, "seeked"); v.currentTime = at; await there; }
  const f = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight)), cv = document.createElement("canvas"); cv.width = Math.round(v.videoWidth * f); cv.height = Math.round(v.videoHeight * f); cv.getContext("2d").drawImage(v, 0, 0, cv.width, cv.height);
  const out = { still: cv.toDataURL("image/jpeg", .92), seconds: v.duration }; v.removeAttribute("src"); v.load(); return out;
}
