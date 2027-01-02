// @ts-check
/**
 * outside.js: a marble's outside, drawn from what someone kept of it (2027-01-01): its name, its colour and a
 * small picture. For a host that holds only that, not the note: a marble in a pouch is a link, and is still
 * drawn when its page is gone. Pure, one HTML string. styles.css beside this file is its look, browser.js
 * makes the glass live; until then, or without script, it is a round thing in its own colour.
 *
 * It is a picture, not a button: what a click does is the host's.
 */
import { defaultMarbleColor } from "./color.js";

/** @param {unknown} s */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * @param {{ title?: string, color?: string, image?: string }} kept image: a blob: or data: address the host
 *   already holds. Anything else is left out, so drawing a marble never tells a site that somebody looked.
 * @returns {string}
 */
export function renderOutside({ title, color, image } = {}) {
  const own = defaultMarbleColor({ color, title }), picture = /^(blob:|data:image\/)/.test(image ?? "") ? image : "";
  return `<span class="bloob-object bloob-object--marble" data-shape="marble"><span class="marble-ball marble-ball--kept" style="--marble-tint:${own}" data-color="${own}" data-image="${esc(picture)}" aria-hidden="true"></span></span>`;
}
