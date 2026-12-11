/**
 * The haus's tool belt: the one belt (belt.js) with what only a haus has. Since 2026-12-03 every
 * Bloob Haus page wears the same belt (Leon: "i am confused why the tool belt looks different on
 * bloob haus and everywhere"); this file only mounts it for a haus page.
 *
 * What a haus adds:
 *   - a "Reading" tool: the visitor's own settings for this site, kept in their browser only.
 *     A setting is on or off (stored as "on"/"off"); while off, <html> carries the class <key>-off.
 *   - the sky as auto, day or night, written to <html data-sky> (the theme's tokens follow it)
 *   - where notes go: the page's #bh-belt-config ({ "feedbackUrl": … }, from the site's settings)
 *   - who is signed in: bloob.haus asks itself (viz/mine.json), every other haus asks the post
 *     office (/api/me), which tells Leon's own sites the visitor's name and nothing more. Either way
 *     the account card can sign you in, and brings you back to this page.
 *
 * settingsFrom and readConfig are pure; startToolbelt is the browser part.
 */
import { mountBelt, sendNote } from "./belt.js";

export const SETTINGS = [
  { key: "bh-peek", label: "Peek first", line: "Links open over this page, so you can look before you go.", start: false },
  { key: "bh-peek-eyes", label: "Peek eyes", line: "A small eye beside links: click it to peek at the page without leaving.", start: true },
];

const DEFAULT_URL = "https://post-office.bloob.haus/api/feedback";
const OUR_SITE = "bloob.haus";
const LOCKERS = "https://post-office.bloob.haus/counter/history";
const POST_OFFICE = "https://post-office.bloob.haus/counter";
const WHO = "https://post-office.bloob.haus/api/me";
const LOGIN = "https://post-office.bloob.haus/login";

/** Whether each setting is on: the visitor's own choice ("on"/"off"), else the setting's start. */
export function settingsFrom(read) {
  const out = {};
  for (const s of SETTINGS) {
    let v = null;
    try { v = read(s.key); } catch { /* no storage */ }
    out[s.key] = v === "on" ? true : v === "off" ? false : s.start;
  }
  return out;
}

/** The page's belt settings, from its JSON; a missing or broken one means the defaults. */
export function readConfig(text) {
  let c = {};
  try { c = JSON.parse(text || "{}") || {}; } catch { c = {}; }
  const url = typeof c.feedbackUrl === "string" && /^https:\/\//.test(c.feedbackUrl) ? c.feedbackUrl : DEFAULT_URL;
  return { feedbackUrl: url };
}

/** The account card's links: the post office's lockers, or the way to it when there are none yet (Leon, 5b6c048f). */
export function accountLinks({ lockers } = {}) {
  const post = typeof lockers === "number" && lockers === 0
    ? { label: "Write letters at the post office", href: POST_OFFICE }
    : { label: "Post Office Lockers", href: LOCKERS };
  return [{ label: "Your visualizers", href: "https://bloob.haus/viz/mine" }, post];
}

/** Where Sign in goes from a haus page, and back to it: only our own sites (the login checks too). */
export function signInFrom(origin, pathname) {
  const ours = /^https:\/\/([a-z0-9-]+\.)*bloob\.haus$/.test(String(origin));
  return ours ? `${LOGIN}?callbackURL=${encodeURIComponent(origin + pathname)}` : null;
}

const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>';

export function startToolbelt(root = document) {
  const html = document.documentElement;
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* this visit only */ } },
  };
  // The settings work from the first paint, whether or not the belt is ever opened.
  const on = settingsFrom(store.get);
  for (const s of SETTINGS) html.classList.toggle(`${s.key}-off`, !on[s.key]);

  const config = readConfig(root.getElementById?.("bh-belt-config")?.textContent);
  const here = location.hostname === OUR_SITE;
  const ours = signInFrom(location.origin, location.pathname);
  const me = !ours ? Promise.resolve(null)
    : fetch(here ? "/viz/mine.json" : WHO, { credentials: here ? "same-origin" : "include", cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

  const reading = {
    id: "reading",
    label: "Reading",
    icon: EYE,
    build(card) {
      const head = document.createElement("p");
      head.className = "bh-belt__heading";
      head.textContent = "Reading this site";
      card.append(head);
      for (const s of SETTINGS) {
        const row = document.createElement("label");
        row.className = "bh-belt__check";
        const box = document.createElement("input");
        box.type = "checkbox";
        box.checked = on[s.key];
        box.addEventListener("change", () => {
          on[s.key] = box.checked;
          store.set(s.key, box.checked ? "on" : "off");
          html.classList.toggle(`${s.key}-off`, !box.checked);
        });
        const words = document.createElement("span");
        const b = document.createElement("b");
        b.textContent = s.label;
        words.append(b, document.createElement("br"), s.line);
        row.append(box, words);
        card.append(row);
      }
      const line = document.createElement("p");
      line.className = "bh-belt__line";
      line.textContent = "Kept in this browser only.";
      card.append(line);
    },
  };

  let signIn = ours, links = accountLinks();
  me.then((j) => {
    if (j && typeof j.signIn === "string" && /^https:\/\//.test(j.signIn)) signIn = j.signIn;
    if (j && j.signedIn) links = accountLinks({ lockers: j.lockers });
  });

  return mountBelt({
    who: () => me.then((j) => (j && j.signedIn ? { name: j.name || "", email: j.email || "" } : null)),
    signIn: () => signIn,
    get links() { return links; },
    send: (body) => sendNote(config.feedbackUrl, body),
    route: () => location.href,
    sky: {
      choices: ["auto", "day", "night"], fallback: "auto",
      apply: (c) => { if (c === "auto") html.removeAttribute("data-sky"); else html.setAttribute("data-sky", c); },
    },
    tools: [reading],
  });
}
