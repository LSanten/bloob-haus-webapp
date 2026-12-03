// @ts-check
/**
 * opening.js — opening is a motion, never a cut (Leon, 2026-12-02: clicking a visualizer "should
 * somehow either grow and then pop into their open visual or have some sort of transition that
 * isn't static", "this should also be a rule"; ui-principles.md → "Opening is a motion").
 *
 * Three parts, one name (`bh-open`):
 *  1. The page you open from: the thing you click (a card's outside) gets the name as you click it
 *     (`openWithMotion`). Browsers that carry a transition across pages (cross-document view
 *     transitions) then grow it into the open page's own picture.
 *  2. The page that opens: its main picture carries `data-bh-opens`, so it has the same name, and
 *     its head carries OPENING_CSS and ARRIVE_SCRIPT.
 *  3. Where the browser cannot carry it: the clicked shape grows on its own, then the page opens,
 *     and the page pops in (`bh-arrive`) instead of appearing at once. A page reached any other way
 *     (a link, typed, reloaded) pops in too. A page held in a frame never does: its host moves.
 *
 * With reduced motion asked for, nothing moves. The engine is the one home of this file; one-page
 * visualizers (rung 0, no imports) carry OPENING_CSS and ARRIVE_SCRIPT as exact copies, and
 * tests/visualizers/opening.test.js checks every copy.
 */

export const OPEN_NAME = "bh-open";

/** The look of the motion, for the head of every page that opens or is opened. */
export const OPENING_CSS = `@media (prefers-reduced-motion: no-preference) {
  @view-transition { navigation: auto; }
  ::view-transition-group(bh-open) { animation-duration: 600ms; animation-timing-function: cubic-bezier(.32, .72, .2, 1); }
  ::view-transition-old(bh-open), ::view-transition-new(bh-open) { height: 100%; object-fit: contain; }
  .bh-arrive [data-bh-opens] { animation: bh-arrive 520ms cubic-bezier(.2, .8, .2, 1) both; }
  @keyframes bh-arrive { from { opacity: 0; transform: scale(.9); } }
}
[data-bh-opens] { view-transition-name: bh-open; }`;

/**
 * Runs in the head, before the page is drawn: pop in unless the browser is carrying the
 * transition. `pagereveal` says so where it exists; a browser with cross-page transitions but no
 * `pagereveal` is trusted to carry one when you came from this same site.
 */
export const ARRIVE_SCRIPT = `<script>(function(){var d=document.documentElement;if(window.top!==window||!matchMedia("(prefers-reduced-motion: no-preference)").matches)return;var vt=typeof CSSViewTransitionRule!=="undefined";if(!("onpagereveal" in window)&&vt){try{if(new URL(document.referrer).origin===location.origin)return}catch(e){}}d.classList.add("bh-arrive");addEventListener("pagereveal",function(e){if(e.viewTransition)d.classList.remove("bh-arrive")});setTimeout(function(){d.classList.remove("bh-arrive")},1400)})();</script>`;

const GROW_MS = 380;

/** @param {Element} el */
function clearOpening(el) {
  if (!(el instanceof HTMLElement)) return;
  el.style.removeProperty("view-transition-name");
  el.style.removeProperty("transform");
  el.style.removeProperty("transition");
  el.style.removeProperty("position");
  el.style.removeProperty("z-index");
  el.removeAttribute("data-bh-opening");
}
function clearAll() {
  document.querySelectorAll("[data-bh-opening]").forEach(clearOpening);
  document.querySelectorAll("[data-bh-veil]").forEach((v) => v.remove());
}

/**
 * Where the browser carries no transition: the shape grows toward the middle of the screen while
 * the page behind it fades, then `go` opens the page.
 * @param {HTMLElement} shape @param {() => void} go
 */
function grow(shape, go) {
  const r = shape.getBoundingClientRect();
  const vw = innerWidth, vh = innerHeight;
  const s = Math.max(1, Math.min((vw * 0.78) / r.width, (vh * 0.62) / r.height));
  const veil = document.createElement("div");
  veil.setAttribute("data-bh-veil", "");
  veil.setAttribute("aria-hidden", "true");
  const ground = getComputedStyle(document.body).backgroundColor;
  veil.style.cssText = `position:fixed;inset:0;z-index:2147482000;pointer-events:none;opacity:0;transition:opacity ${GROW_MS}ms ease;background:${ground === "rgba(0, 0, 0, 0)" ? "#fbf8f1" : ground}`;
  document.body.append(veil);
  shape.setAttribute("data-bh-opening", "");
  shape.style.position = "relative";
  shape.style.zIndex = "2147482001";
  shape.style.transition = `transform ${GROW_MS}ms cubic-bezier(.2, .8, .2, 1)`;
  const dx = vw / 2 - (r.left + r.width / 2), dy = vh / 2 - (r.top + r.height / 2);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    shape.style.transform = `translate(${dx}px, ${dy}px) scale(${s})`;
    veil.style.opacity = "1";
  }));
  setTimeout(go, GROW_MS - 40);
}

/**
 * A link that opens something: clicking it grows `shape` (the thing you see in the link, its
 * outside) into what opens. A click that asks for a new tab or window is left alone.
 * @param {HTMLAnchorElement} link @param {HTMLElement} shape
 */
export function openWithMotion(link, shape) {
  link.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (link.target && link.target !== "_self") return;
    clearAll();
    if (!matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    shape.setAttribute("data-bh-opening", "");
    if ("CSSViewTransitionRule" in globalThis) {
      shape.style.setProperty("view-transition-name", OPEN_NAME);
      return; // the browser carries it into the open page
    }
    e.preventDefault();
    grow(shape, () => location.assign(link.href));
  });
}

let listening = false;
/**
 * Once per page that opens things: coming back (the back button) the open picture shrinks into the
 * card it came from, then the card lets go of the name; a page restored from the browser's memory
 * puts a grown shape back.
 */
export function listenForReturns() {
  if (listening) return;
  listening = true;
  addEventListener("pagereveal", (/** @type {any} */ e) => {
    if (e.viewTransition) e.viewTransition.finished.finally(clearAll);
    else clearAll();
  });
  addEventListener("pageshow", (e) => { if (e.persisted && !("onpagereveal" in window)) clearAll(); });
}
