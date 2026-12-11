/**
 * ui.js — the live visualizer editor's page (catalog + editor).
 *
 * This is the HOST, not a shape, so it builds DOM freely. All visualizer markup
 * comes from the shapes' own transforms through createPageRenderer(), which
 * draws the note inside the article page, the way a marble's inside is drawn.
 *
 * The preview is a sandboxed iframe (allow-scripts, no same-origin): a note may
 * hold raw HTML and every shape's browser.js runs there, and none of it may
 * reach this page, its cookies, or a future signed-in workbench.
 *
 * Product copy: no em dashes.
 */
import { createPageRenderer, createObjectPageRenderer, createShapeNoteRenderer, parseFlatFrontmatter } from "./render-note.js";
import { aiCard } from "./ai-card.js";
import { mountBelt, sendNote } from "../visualizers/_engine/belt.js";
import { accountLinks } from "../visualizers/_engine/toolbelt.js";
import { openWithMotion, listenForReturns } from "../visualizers/_engine/opening.js";

const SWIPER = "https://cdn.jsdelivr.net/npm/swiper@11";
// The sandboxed preview has no storage of its own (no same-origin), and a shape's
// browser.js may use it (checkbox-tracker remembers ticks). Give it an in-memory
// stand-in, so the shape runs unchanged; nothing is kept between redraws.
const MEMORY_STORAGE = `<script>try{window.localStorage}catch(e){const m=new Map();const s={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>void m.set(k,String(v)),removeItem:k=>void m.delete(k),clear:()=>m.clear(),key:i=>[...m.keys()][i]??null,get length(){return m.size}};for(const n of["localStorage","sessionStorage"])Object.defineProperty(window,n,{value:s,configurable:true})}</script>`;
const SHELVES = [
  { shelf: "objects", title: "Objects", lead: "A whole note becomes an object. Name it at the top of the note, for example bloob-shape: marble." },
  { shelf: "always-on", title: "Always on", lead: "Writing rules. They work in every note, with nothing to switch on." },
  { shelf: "placed", title: "You place it", lead: "Ask for one with a block in your note. Each one sits inside a normal page." },
];

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "on") for (const [ev, fn] of Object.entries(v)) node.addEventListener(ev, fn);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? "" : v);
  }
  node.append(...children);
  return node;
};

/** The full document drawn inside the preview frame. */
function previewDocument({ html, root, modules }) {
  const css = modules.filter((m) => m.hasCss).map((m) => `<link rel="stylesheet" href="assets/${m.name}.css">`);
  const js = modules.filter((m) => m.hasBrowser).map((m) => `<script src="assets/${m.name}.js"></script>`);
  // Objects (note, marble) start closed in the preview, so clicking them plays the opening.
  const object = html.includes('class="bloob-object');
  const engineHead = object ? `<link rel="stylesheet" href="engine/stable/bloob-engine.css">` : "";
  const engineScript = object ? `<script src="engine/stable/bloob-engine.js"></script>` : "";
  return `<!doctype html><html${object ? ' class="bh-js" data-bh-initial="closed"' : ""}><head><meta charset="utf-8">
${MEMORY_STORAGE}
<base href="${root}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${SWIPER}/swiper-bundle.min.css">
<link rel="stylesheet" href="themes/base.css">
<link rel="stylesheet" href="themes/base-tokens.css">
<link rel="stylesheet" href="assets/article.css">
${engineHead}
${css.join("\n")}
</head><body>${html}
<script src="${SWIPER}/swiper-bundle.min.js"></script>
${engineScript}
${js.join("\n")}
</body></html>`;
}

// Every Bloob Haus page carries the one tool belt (belt.js; Leon, 2026-12-03: "i don't see why it
// shouldn't also be here on the visualizer page"): a note to us, the sky, your account.
const FEEDBACK_URL = "https://post-office.bloob.haus/api/feedback";
/** Who is signed in and what they made, asked once: bloob.haus/viz/mine.json (see yoursSection). */
let minePromise = null;
const mine = () => (minePromise ||= fetch("/viz/mine.json", { credentials: "same-origin", cache: "no-store" })
  .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }));
function startBelt() {
  let links = accountLinks(), signIn = null;
  const known = mine().then((j) => {
    if (j && typeof j.signIn === "string") signIn = bloobHref(j.signIn);
    if (j && j.signedIn) links = accountLinks({ lockers: j.lockers });
    return j;
  }, () => null);
  const html = document.documentElement;
  mountBelt({
    who: () => known.then((j) => (j && j.signedIn ? { name: j.name || "", email: j.email || "" } : null)),
    signIn: () => signIn,
    get links() { return links; },
    send: (body) => sendNote(FEEDBACK_URL, body),
    route: () => location.href,
    hide: ".yours",   // what you made, shown small: your words
    sky: {
      choices: ["auto", "day", "night"], fallback: "auto",
      apply: (c) => { if (c === "auto") html.removeAttribute("data-sky"); else html.setAttribute("data-sky", c); },
    },
  });
}

// ---- Outsides (2026-12-02): every object-making visualizer has an outside from its first day, more
// than text (Leon: "always have a shape"). A card shows the visualizer's outside, drawn by its own
// closed.js from a note, the way a room shows its notes closed; opening it grows into the open page
// (opening.js). Handed in by the build: { name: renderClosed }.
let OUTSIDES = {};
/** A visualizer's outside for a note, as an SVG string; null when it has none or it fails. */
function outsideOf(name, md) {
  const draw = OUTSIDES[name];
  if (typeof draw !== "function" || typeof md !== "string") return null;
  try {
    const { data, body } = parseFlatFrontmatter(md);
    const svg = draw(data, { md: body });
    return typeof svg === "string" && svg.startsWith("<svg") ? svg : null;
  } catch {
    return null;
  }
}
/** The card's picture: the outside, or (a broken or missing outside) just the name, as a safety net. */
function outsideThumb(name, md, title) {
  const thumb = el("div", { class: "thumb thumb--outside" });
  const svg = outsideOf(name, md);
  if (svg) thumb.innerHTML = svg; // the outside's own renderer escapes every word it draws
  else thumb.append(el("span", { class: "thumb__name" }, title));
  return thumb;
}
/** A catalog card: every one opens with a motion, its picture growing into what opens. */
function card(href, thumb, ...rest) {
  const a = el("a", { class: "card", href }, thumb, ...rest);
  openWithMotion(a, thumb);
  return a;
}

// ---- Your visualizers (1bbc576e, Leon 2026-12-02: "a real your visualizers section button here, not just a
// link, and it should show them in mini as a history"). The list comes from the post office through
// bloob.haus/viz/mine.json (the same site, so the session cookie goes along and no other site can read
// it). The newest ones show as their outsides, drawn from their own notes (2026-12-02; before, each
// was a live mini of its page).
const shortDay = (iso) => { try { return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }); } catch { return ""; } };
/** Only a Bloob Haus sign-in over https (the list's answer names it). */
function bloobHref(u) {
  try { const x = new URL(u); return x.protocol === "https:" && (x.hostname === "bloob.haus" || x.hostname.endsWith(".bloob.haus")) ? x.href : null; } catch { return null; }
}
function drawYours(body, j) {
  body.textContent = "";
  const lead = (t) => el("p", { class: "sec-lead" }, t);
  const button = (href, label) => el("a", { class: "yours__btn", href }, label);
  if (!j) {
    body.append(lead("The compasses you made and opened are kept with your Bloob Haus account."), button("/viz/mine", "Open your visualizers"));
    return;
  }
  if (!j.signedIn) {
    const signIn = bloobHref(j.signIn) || "/viz/mine";
    body.append(lead("Sign in to see the compasses you made and opened, newest first."), button(signIn, "Sign in"));
    return;
  }
  const items = Array.isArray(j.items) ? j.items : [];
  if (!items.length) {
    body.append(lead("Nothing yet. Make a compass, or open one someone sent you, and it shows here."), button("compass/", "Make a compass"));
    return;
  }
  body.append(lead("The ones you made and opened, newest first."));
  const picker = el("div", { class: "picker" });
  for (const it of items.filter((x) => typeof x.md === "string").slice(0, 6)) {
    if (!/^[A-Za-z0-9]{8,40}$/.test(it.code) || !/^[a-z0-9-]{1,40}$/.test(it.visualizer)) continue;
    const title = it.title || `Untitled ${it.visualizer}`;
    // The outside carries the title itself; the name line shows only when there is no outside.
    const thumb = outsideThumb(it.visualizer, it.md, title);
    picker.append(card(`/viz/${it.code}`, thumb,
      ...(thumb.querySelector("svg") ? [] : [el("span", { class: "nm" }, title)]),
      el("span", { class: "ct" }, `${it.made ? "Made by you" : "Opened"} · ${shortDay(it.last_seen)}`)));
  }
  body.append(picker, button("/viz/mine", items.length > 6 ? `All ${items.length} of your visualizers` : "All your visualizers"));
}
function yoursSection() {
  const body = el("div", { class: "yours__body" }, el("p", { class: "sec-lead" }, "Looking for the ones you made and opened…"));
  const sec = el("section", { class: "yours", "aria-labelledby": "yours-h" }, el("h2", { class: "sec", id: "yours-h" }, "Your visualizers"), body);
  mine()
    .then((j) => drawYours(body, j))
    .catch(() => drawYours(body, null));
  return sec;
}

function mountCatalog(app, { pages, onePages = [], renderFor, root, modules }) {
  const wrap = el("div", { class: "wrap" },
    el("header", { class: "top" },
      el("h1", {}, "Visualizers"),
      el("p", {}, "Each one turns a markdown note into something you can see. Open one to write with it live."),
      el("p", { class: "quiet" }, "Every visualizer has an AI card: give it to any AI chat and it can write notes for that visualizer. ",
        el("a", { href: "llms.txt" }, "All AI cards"), ". Making your own? ",
        el("a", { href: "making-a-visualizer.md" }, "Start here")),
    ),
    yoursSection(),
  );
  // One-page visualizers (rung 0): each is a whole page of its own; the card shows its outside,
  // drawn from the example note the page carries, and opens it.
  if (onePages.length) {
    const picker = el("div", { class: "picker" });
    for (const p of onePages) {
      picker.append(
        card(`${p.name}/`, outsideThumb(p.name, p.example, p.title),
          el("span", { class: "nm" }, p.title),
          el("div", { class: "tags" }, el("span", { class: "tag" }, "A page")),
          el("span", { class: "ct" }, p.description),
        ),
      );
    }
    wrap.append(el("section", {}, el("h2", { class: "sec" }, "Pages you open"), el("p", { class: "sec-lead" }, "A whole page that reads a note, edits it in place and gives it back as text."), picker));
  }
  for (const { shelf, title, lead } of SHELVES) {
    const items = pages.filter((x) => x.shelf === shelf);
    if (!items.length) continue; // a shelf with nothing listed is not shown
    const picker = el("div", { class: "picker" });
    for (const p of items) {
      const mini = el("iframe", { class: "mini", sandbox: "allow-scripts", tabindex: "-1", "aria-hidden": "true", loading: "lazy" });
      mini.srcdoc = previewDocument({ html: renderFor(p.name)(p.example), root, modules });
      picker.append(
        card(`${p.name}/`, el("div", { class: "thumb" }, mini),
          el("span", { class: "nm" }, p.title),
          el("div", { class: "tags" }, ...p.labels.map((l) => el("span", { class: "tag" }, l))),
          el("span", { class: "ct" }, p.blurb || p.description),
        ),
      );
    }
    wrap.append(el("section", {}, el("h2", { class: "sec" }, title), el("p", { class: "sec-lead" }, lead), picker));
  }
  app.append(wrap);
  listenForReturns();
}

function mountEditor(app, { pages, renderFor, root, modules, current }) {
  const p = pages.find((x) => x.name === current) || pages[0];
  const render = renderFor(p.name);
  const draftKey = `bloob-visualizer-draft:${p.name}`;

  const text = el("textarea", { class: "code", spellcheck: "false", "aria-label": "Markdown note" });
  text.value = localStorage.getItem(draftKey) ?? p.example;
  const frame = el("iframe", { class: "frame", sandbox: "allow-scripts", title: "Preview" });

  const draw = () => {
    frame.srcdoc = previewDocument({ html: render(text.value), root, modules });
  };
  let timer;
  text.addEventListener("input", () => {
    localStorage.setItem(draftKey, text.value);
    clearTimeout(timer);
    timer = setTimeout(draw, 200);
  });

  const picker = el("select", { class: "sel", "aria-label": "Visualizer", on: { change: (e) => (location.href = `../${e.target.value}/`) } },
    ...SHELVES.filter(({ shelf }) => pages.some((x) => x.shelf === shelf)).map(({ shelf, title }) => el("optgroup", { label: title },
      ...pages.filter((x) => x.shelf === shelf).map((x) => el("option", { value: x.name, selected: x.name === p.name }, x.title)))));
  const copy = el("button", { class: "btn primary", type: "button", on: { click: async () => {
    const card = await fetch("ai.md").then((r) => (r.ok ? r.text() : aiCard(p))).catch(() => aiCard(p));
    await navigator.clipboard.writeText(`${card}\n## My note so far\n\n\`\`\`\`markdown\n${text.value.trimEnd()}\n\`\`\`\`\n`);
    copy.textContent = "Copied";
    setTimeout(() => (copy.textContent = "Copy for AI"), 1500);
  } } }, "Copy for AI");
  const reset = el("button", { class: "btn", type: "button", on: { click: () => {
    text.value = p.example;
    localStorage.removeItem(draftKey);
    draw();
  } } }, "Start over");

  app.append(
    el("div", { class: "wrap" },
      el("header", { class: "top" },
        el("h1", {}, p.title),
        el("p", { class: "quiet" }, p.blurb || p.description),
      ),
      el("div", { class: "bar" },
        el("a", { class: "btn", href: "../" }, "All visualizers"),
        picker,
        el("span", { class: "grow" }),
        el("a", { class: "btn", href: "ai.md" }, "AI card"),
        copy, reset,
      ),
      el("main", { class: "bench" },
        el("section", { class: "pane" },
          el("div", { class: "pane-head" }, el("div", { class: "step" }, el("span", { class: "n" }, "1"), "Write a note")),
          el("p", { class: "pane-hint" }, "Markdown, like in Obsidian. Your draft stays in this browser."),
          text,
        ),
        el("section", { class: "pane" },
          el("div", { class: "pane-head" }, el("div", { class: "step" }, el("span", { class: "n" }, "2"), "See it")),
          el("p", { class: "pane-hint" }, "Drawn by the same code that builds the sites, inside a normal page."),
          el("div", { class: "surface", "data-bh-opens": "" }, frame),
        ),
      ),
    ),
  );
  draw();
}

/** Entry point, called by the generated bundle. */
export function start({ modules, pages, onePages = [], outsides = {} }) {
  OUTSIDES = outsides;
  const app = document.getElementById("app");
  const page = document.body.dataset;
  const root = new URL(page.root, location.href).href;
  const visualizers = modules.filter((m) => !m.object).map((m) => ({ name: m.name, ...m.module }));
  const pageRender = createPageRenderer({ visualizers });
  // A note or marble page draws its starter note as that object; every other page as an article.
  const objects = new Map(modules.filter((m) => m.object).map((m) => [m.name, createObjectPageRenderer({ visualizers, shape: m.object })]));
  // A shape that draws the whole note itself (the letter) does so through its own renderNote.
  const own = new Map(modules.filter((m) => typeof m.module?.renderNote === "function").map((m) => [m.name, createShapeNoteRenderer(m.module)]));
  const renderFor = (name) => objects.get(name) || own.get(name) || pageRender;
  const ctx = { pages, onePages, render: pageRender, renderFor, root, modules, current: page.visualizer };
  if (page.view === "editor") mountEditor(app, ctx);
  else mountCatalog(app, ctx);
  startBelt();
}
