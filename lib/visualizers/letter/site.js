// @ts-check
/**
 * site.js: a website as a small thing that can lie in a pouch or on a letter's paper (2027-01-01, three ideas
 * to choose from). Drawn from its address and the words of the link alone: nothing is asked of that site, not
 * even its icon, so nobody learns that it was looked at. Pure, no imports; the look is in styles.css.
 *
 *   tag      a paper tag on a bit of string, the link's words on it and the site under them
 *   pebble   a stone of its own shape, the site's name on it
 *   stamp    a perforated stamp with the site's first letter
 */

/** @typedef {"tag" | "pebble" | "stamp"} SiteLook */
export const SITE_LOOKS = /** @type {const} */ (["tag", "pebble", "stamp"]);

/** @param {string} s */
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** @param {string} s @param {number} n */
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
/** @param {string} s */
function seeded(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
/** The site's name: its address without the parts nobody says. @param {string} href */
export function siteName(href) {
  try { return new URL(href).host.replace(/^www\./, ""); } catch { return ""; }
}
/** Words onto lines; a longer one is cut, what doesn't fit ends in "…". The whole name stands under the pouch. @param {string} text @param {number} wide @param {number} most */
function onLines(text, wide, most) {
  /** @type {string[]} */ const out = [];
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const last = out.length - 1;
    if (last >= 0 && out[last].length + 1 + w.length <= wide) out[last] += ` ${w}`; else out.push(clip(w, wide));
  }
  if (out.length > most) { out.length = most; out[most - 1] = clip(`${out[most - 1]} …`, wide); if (!out[most - 1].endsWith("…")) out[most - 1] += "…"; }
  return out;
}

/**
 * @param {{ name: string, href?: string }} thing
 * @param {SiteLook} [look]
 * @returns {string} one SVG, 100 by 100
 */
export function renderSite({ name, href = "" }, look = "tag") {
  const site = siteName(href), r = seeded(href || name), said = name.replace(/^https?:\/\//, "");
  const text = (/** @type {string} */ cls, /** @type {number} */ y, /** @type {number} */ size, /** @type {string} */ words) => `<text class="${cls}" x="50" y="${y.toFixed(1)}" font-size="${size}">${esc(words)}</text>`;
  let inner = "";
  if (look === "pebble") {
    const pts = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2 + 0.3, far = 0.88 + r() * 0.16; return [50 + Math.cos(a) * 47 * far, 50 + Math.sin(a) * 36 * far]; });
    const mid = (/** @type {number} */ i) => { const p = pts[i % 7], q = pts[(i + 1) % 7]; return `${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`; };
    const line = `M${mid(6)} ${pts.map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(i)}`).join(" ")} Z`, size = Math.min(13, 74 / (Math.max(5, Math.min(site.length, 18)) * 0.56));
    inner = `<path class="body" d="${line}"></path><path class="vein" d="M${14 + r() * 6} ${(58 + r() * 8).toFixed(1)} C30 ${(66 + r() * 8).toFixed(1)} 64 ${(62 + r() * 12).toFixed(1)} 86 ${(54 + r() * 10).toFixed(1)}"></path>${text("site", 50 + size * 0.34, +size.toFixed(1), clip(site || said, 18))}`;
  } else if (look === "stamp") {
    const first = (site || said).replace(/[^\p{L}\p{N}]/gu, "").charAt(0).toUpperCase() || "·", size = Math.min(9, 56 / (Math.max(5, Math.min(site.length, 16)) * 0.56));
    inner = `<rect class="body perf" x="13" y="6" width="74" height="88"></rect><rect class="hair" x="20" y="13" width="60" height="74"></rect>${text("first", 59, 44, first)}${text("site", 79, +size.toFixed(1), clip(site, 16))}`;
  } else {
    const lines = onLines(said === site ? site : said, 13, 3), y = 53 - (lines.length - 1) * 6.5;
    inner = `<path class="string" d="M50 21 C46 12 56 9 51 1"></path><path class="body" d="M36 12 H64 L90 30 V88 Q90 91 87 91 H13 Q10 91 10 88 V30 Z"></path><circle class="hole" cx="50" cy="21" r="3.4"></circle>` +
      lines.map((l, i) => text("said", y + i * 13, 11.5, l)).join("") + (said === site ? "" : text("site", 83, Math.min(7.5, 72 / (Math.max(5, Math.min(site.length, 22)) * 0.56)), clip(site, 22)));
  }
  return `<svg class="bh-site bh-site--${look}" viewBox="0 0 100 100" aria-hidden="true">${inner}</svg>`;
}
