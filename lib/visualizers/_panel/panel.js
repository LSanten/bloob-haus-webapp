/**
 * panel.js: the one sidebar for every visualizer, wherever the note lives.
 *
 * Three parties, and each knows only its own half:
 *   a visualizer's `panel` (lib/visualizers/<name>/panel.js) says what can be done. Data and small functions, no page, no app.
 *   the host (Obsidian, the Bloob Haus page, a one-page editor) holds the note and its files.
 *   this file draws the sidebar and carries changes from one to the other.
 * The note is the only truth: every control changes a line in it, and the sidebar is drawn again from what it says.
 *
 * A panel: { name, title, what, size: [w, h], read(md), files(block), load(url, type), draw(ctx, part, files), fit?(root), groups(ctx), more?, addPart?, start(look) }
 *   read(md)     → [{ start, end, title, parts: [{ from, to, title }] }], the blocks in a note and their pages, as note lines
 *   groups(ctx)  → [{ id, title, open, items: [{ id, kind, … }] }], the controls. Kinds are the keys of MAKE, below.
 *   an item's set(value) → a change: { note: (lines, block) => lines, part? } or { look: (look) => void }
 *
 * A host: { note(): string | null, write(md), line?(): number | null, insert?(text), url(name): Promise<{ url, type, key } | null>, pick({ kinds, many }): Promise<string[]>,
 *           look(name): the usual look, lookChanged(name), actions?: [{ id, label, main, run(ctx, say) }], css: { [name]: string }, note form: send(body), about(), issues? }
 *
 * Product copy: no em dashes. A note to the makers never carries what someone wrote (ui-principles 33).
 */
import { KINDS, noteBody } from "../_engine/belt.js";

/* ---------- pure parts ---------- */
/** The block and page a note line is in. */
export function whereIs(blocks, line) {
  const at = blocks.findIndex((b) => line >= b.start && line <= b.end);
  if (at < 0) return null;
  let part = 0; blocks[at].parts.forEach((p, i) => { if (line >= p.from - 1) part = i; });
  return { at, part };
}
/** The one stretch of text that differs, so a host replaces only that and keeps undo, folds and the cursor. */
export function smallestEdit(old, now) {
  if (old === now) return null;
  let a = 0; while (a < old.length && a < now.length && old[a] === now[a]) a++;
  let z = 0; while (z < old.length - a && z < now.length - a && old[old.length - 1 - z] === now[now.length - 1 - z]) z++;
  return { from: a, to: old.length - z, text: now.slice(a, now.length - z) };
}
/** What goes along with a note to the makers: which visualizer, which kind of page, which app. Never the note. */
export function contextLines(panel, block, part, about) {
  return [panel ? `visualizer: ${panel.name}` : "visualizer: none open", block ? `page: ${part + 1} of ${block.parts.length}, ${block.parts[part]?.title}` : "", ...about].filter(Boolean);
}

/** A note with what its sender wrote added under it, only when they ticked the box. The inbox takes 4000 characters, so the longest posts are shortened. */
export function withWritten(text, written) {
  const t = text.trim(); if (!written) return t;
  const head = `${t}\n\nWhat I wrote:\n`, room = 4000 - head.length, cut = "\n(shortened)";
  return room < 40 ? t : head + (written.length <= room ? written : written.slice(0, room - cut.length) + cut);
}

/* ---------- the sidebar ---------- */
const el = (tag, cls = "", attrs = {}, ...kids) => {
  const n = document.createElement(tag); if (cls) n.className = cls.split(" ").map((c) => "bh-panel__" + c).join(" ");
  for (const [k, v] of Object.entries(attrs)) { if (k === "on") for (const [ev, fn] of Object.entries(v)) n.addEventListener(ev, fn); else if (k === "text") n.textContent = v; else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : v); }
  n.append(...kids); return n;
};
const button = (cls, text, click, attrs = {}) => el("button", cls, { type: "button", ...attrs, text, on: { click } });
const press = (b, on) => b.setAttribute("aria-pressed", String(!!on));
const busy = (n) => n.ownerDocument.activeElement === n;

/** One drawing, scaled to its box and shielded from the app's own styles. */
class Stage {
  constructor(box, css, size) {
    this.box = box; this.size = size;
    const root = box.shadowRoot || box.attachShadow({ mode: "open" }); root.innerHTML = "";
    const style = document.createElement("style"); style.textContent = `${css}\n:host{position:relative;display:block;overflow:hidden;aspect-ratio:${size[0]}/${size[1]}}.fit{position:absolute;top:0;left:0;transform-origin:0 0;text-align:left}:host(.still) *{animation:none!important}`;
    this.inner = document.createElement("div"); this.inner.className = "fit"; root.append(style, this.inner);
    this.ro = new ResizeObserver(() => this.scale()); this.ro.observe(box);
  }
  draw(html, fit) { if (html !== this.html) { this.inner.innerHTML = html; this.html = html; } this.scale(); return fit ? fit(this.inner) : null; }
  scale() { this.inner.style.transform = `scale(${this.box.clientWidth / this.size[0]})`; }
  end() { this.ro.disconnect(); }
}

/* Every kind of control. Each gets `act` (carry out a change) and returns { el, set(item) }; set runs on every redraw. */
const MAKE = {
  words(act) {
    let it; const label = el("label"), input = el("input", "input", { type: "text", on: { input: () => act(it.set(input.value.trimEnd())) } });
    const row = el("label", "row", {}, label, input); label.className = "bh-panel__name";
    return { el: row, set(i) { it = i; label.textContent = i.label; input.placeholder = i.hint || ""; if (!busy(input)) input.value = i.value || ""; } };
  },
  choice(act) {
    let it, was = ""; const name = el("span", "name"), sel = el("select", "input", { on: { change: () => act(it.set(sel.value)) } });
    return { el: el("label", "row", {}, name, sel), set(i) { it = i; name.textContent = i.label; const k = JSON.stringify(i.options); if (k !== was) { was = k; sel.replaceChildren(...i.options.map(([v, t]) => el("option", "", { value: v, text: t }))); } sel.value = i.value; } };
  },
  chips(act) {
    let it, was = ""; const name = el("span", "name"), box = el("div", "chips", { role: "group" });
    return { el: el("div", "row", {}, name, box), set(i) { it = i; name.textContent = i.label; const k = JSON.stringify(i.options); if (k !== was) { was = k; box.replaceChildren(...i.options.map(([v, t]) => button("chip", t, () => act(it.set(v))))); } i.options.forEach(([v], n) => press(box.children[n], v === i.value)); } };
  },
  dial(act) {
    let it; const name = el("span"), val = el("output"), r = el("input", "range", { type: "range", on: { input: () => act(it.set(Number(r.value))) } });
    return { el: el("label", "row", {}, el("span", "name split", {}, name, val), r), set(i) { it = i; name.textContent = i.label; r.min = i.min; r.max = i.max; r.step = i.step; if (!busy(r) || Number(r.value) !== i.value) r.value = i.value; val.textContent = `${i.value}${i.unit || ""}`; } };
  },
  color(act) {
    let it; const name = el("span"), c = el("input", "color", { type: "color", on: { input: () => act(it.set(c.value)) } });
    return { el: el("label", "row split", {}, name, c), set(i) { it = i; name.textContent = i.label; if (!busy(c)) c.value = i.value; } };
  },
  swatches(act) {
    let it, was = ""; const name = el("span", "name"), box = el("div", "swatches", { role: "group" }), any = el("input", "color", { type: "color", "aria-label": "Pick any color", title: "Pick any color", on: { input: () => { hex.value = any.value; }, change: () => act(it.set(any.value)) } });
    /* any color at all: pick it, or type or paste its hex */
    const typed = () => { const m = hex.value.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i); hex.setAttribute("aria-invalid", String(!m && !!hex.value.trim())); if (m) act(it.set("#" + (m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1]).toLowerCase())); };
    const hex = el("input", "input hex", { type: "text", spellcheck: "false", maxlength: 7, placeholder: "#a9c6de", "aria-label": "Color as hex", on: { change: typed, keydown: (e) => { if (e.key === "Enter") typed(); } } });
    return { el: el("div", "row", {}, name, box, el("div", "any", {}, any, hex, el("span", "name", { text: "any color" }))), set(i) {
      it = i; name.textContent = i.label; const k = JSON.stringify(i.options);
      if (k !== was) { was = k; box.replaceChildren(...i.options.map(([v, color, t]) => { const b = button(color ? "swatch" : "chip", color ? "" : t, () => act(it.set(v)), { "aria-label": t, title: t }); if (color) b.style.background = color; return b; })); }
      i.options.forEach(([v], n) => press(box.children[n], v === i.value)); if (!busy(any)) any.value = i.shown || "#888888"; if (!busy(hex)) { hex.value = i.shown || ""; hex.removeAttribute("aria-invalid"); }
    } };
  },
  /* choices shown as they will look: fonts */
  samples(act) {
    let it, was = ""; const name = el("span", "name"), box = el("div", "samples", { role: "group" });
    return { el: el("div", "row", {}, name, box), set(i) {
      it = i; name.textContent = i.label; const k = JSON.stringify(i.options);
      if (k !== was) { was = k; let group = null; box.replaceChildren(...i.options.flatMap((o) => { const b = button("sample", "", () => act(it.set(o.value)), { "data-v": o.value }), big = el("b", "", { text: o.text, style: o.style }); b.append(big, el("small", "", { text: o.name })); const head = o.group !== group ? [el("span", "sub", { text: o.group })] : []; group = o.group; return [...head, b]; })); }
      for (const b of box.querySelectorAll("button")) press(b, b.dataset.v === i.value);
    } };
  },
  /* choices drawn small with the note's own content */
  cards(act, ui) {
    let it; const name = el("span", "name"), box = el("div", "cards", { role: "group" }), made = new Map();
    return { el: el("div", "row", {}, name, box), end() { for (const m of made.values()) m.stage.end(); }, set(i) {
      it = i; name.textContent = i.label;
      for (const o of i.options) {
        let m = made.get(o.value);
        if (!m) { const b = button("card", "", () => act(it.set(o.value))), t = el("span", "thumb"); b.append(t, el("span", "", { text: o.name })); if (o.what) b.title = o.what; box.append(b); t.classList.add("still"); m = { b, stage: new Stage(t, ui.css(), ui.size()) }; made.set(o.value, m); }
        press(m.b, o.value === i.value); ui.later(() => { const r = o.draw(); if (r) m.stage.draw(r.html, r.fit); });
      }
    } };
  },
  files(act, ui) {
    let it, playing = ""; const name = el("span", "name"), pick = button("button", "", async () => { const names = await ui.host.pick({ kinds: it.kinds, many: !!it.many }); if (names && names.length) act(it.set(names)); }), said = el("span", "said"), drop = button("link", "Take away", () => act(it.clear())), audio = el("audio", "audio", { controls: true });
    return { el: el("div", "row", {}, name, el("div", "files", {}, pick, said, drop), audio), set(i) {
      it = i; name.textContent = i.label || ""; name.hidden = !i.label; pick.textContent = i.button; said.textContent = i.said || ""; drop.hidden = !(i.clear && i.names.length);
      const song = i.play ? i.names[0] || "" : ""; audio.hidden = !song;
      if (song !== playing) { playing = song; audio.removeAttribute("src"); if (song) void ui.host.url(song).then((f) => { if (playing !== song) return; if (f) audio.src = f.url; else { audio.hidden = true; said.textContent = `Can’t find ${song} here.`; } }); }
    } };
  },
  /* something a page can have: what it does in one sentence, and the line it writes, so the note gets easier to write by hand */
  add(act, ui) {
    let it; const box = el("input", "", { type: "checkbox", on: { change: () => act(it.set(box.checked)) } }), name = el("b"), what = el("span"), code = el("code"), inner = el("div", "inner"), kids = new Kids(inner, act, ui);
    return { el: el("div", "add", {}, el("label", "", {}, box, el("span", "addtext", {}, name, what, code)), inner), end: () => kids.end(), set(i) { it = i; box.checked = !!i.on; name.textContent = i.label; what.textContent = i.what; code.textContent = i.line; kids.set(i.on && i.items ? i.items : []); inner.hidden = !(i.on && i.items?.length); } };
  },
  button(act) { let it; const b = button("button", "", () => act(it.set())); return { el: b, set(i) { it = i; b.textContent = i.label; if (i.quiet) b.classList.add("bh-panel__link"); } }; },
  tip() { const p = el("p", "tip"); return { el: p, set(i) { p.textContent = i.text; } }; },
  /* the whole language of a visualizer, line by line */
  lines() { let was = ""; const dl = el("dl", "lines"); return { el: dl, set(i) { const k = JSON.stringify(i.rows); if (k === was) return; was = k; dl.replaceChildren(...i.rows.flatMap(([line, what]) => [el("dt", "", {}, el("code", "", { text: line })), el("dd", "", { text: what })])); } }; },
};
/* a list of controls that keeps the ones it already made, so typing and dragging are never interrupted */
class Kids {
  constructor(box, act, ui) { this.box = box; this.act = act; this.ui = ui; this.made = new Map(); }
  set(items) {
    const want = new Set(items.map((i) => i.id));
    for (const [id, m] of this.made) if (!want.has(id)) { m.end?.(); m.el.remove(); this.made.delete(id); }
    items.forEach((i, n) => {
      let m = this.made.get(i.id);
      if (!m || m.kind !== i.kind) { m?.end?.(); m?.el.remove(); m = { kind: i.kind, ...MAKE[i.kind](this.act, this.ui) }; m.el.dataset.item = i.id; this.made.set(i.id, m); }
      if (this.box.children[n] !== m.el) this.box.insertBefore(m.el, this.box.children[n] || null);
      m.set(i);
    });
  }
  end() { for (const m of this.made.values()) m.end?.(); }
}

/** Puts the sidebar in `root`. `panels` is every visualizer it can help with. Returns { refresh(follow), open(), end() }. */
export function mountPanel(root, panels, host) {
  let blocks = [], at = 0, part = 0, panel = null, stage = null, token = 0, files = {}, light = {}, jobs = [], timer = 0, ended = false, loading = Promise.resolve(), update = () => {};
  const media = new Map(), film = [];
  const box = el("div"); box.className = "bh-panel"; root.replaceChildren(box);
  const look = () => host.look(panel.name), block = () => blocks[at] || null, ctx = () => ({ block: block(), at, part, look: look(), files, light });

  /* nothing open: what there is to make */
  const empty = el("div", "empty"); empty.append(el("h3", "", { text: "What would you like to make?" }));
  for (const p of panels) empty.append(el("div", "offer", {}, el("b", "", { text: p.title }), el("span", "", { text: p.what }), ...(host.insert ? [button("button main", "Start one in this note", () => { host.insert(p.start(host.look(p.name))); refresh(true); })] : [])));
  empty.append(el("p", "tip", { text: "Or type ::: on a new line in your note. Put your cursor in one to see it here." }));

  const main = el("div", "main"), which = el("div", "chips"), filmBox = el("div", "film", { role: "group", "aria-label": "Pages" }), stageBox = el("div", "stage"), hint = el("p", "hint", { "aria-live": "polite" }), acts = el("div", "actions"), groupsBox = el("div", "groups"), groups = new Map();
  main.append(which, filmBox, stageBox, hint, acts, groupsBox);
  for (const a of host.actions || []) { const b = button(a.main ? "button main" : "button", a.label, async () => { b.disabled = true; const was = b.textContent; try { await settled(); await a.run({ ...ctx(), panel }, (t) => { b.textContent = t; }); } finally { b.disabled = false; b.textContent = was; } }); b.dataset.action = a.id; acts.append(b); }
  box.append(empty, main, feedback());

  const ui = { host, css: () => host.css[panel.name] || "", size: () => panel.size, later: (fn) => jobs.push(fn) };
  function act(change) {
    if (!change) return;
    if (change.look) { change.look(look()); host.lookChanged(panel.name); }
    if (change.note) {
      const md = host.note(); if (md == null) return;
      const lines = md.split("\n"), here = panel.read(md)[at]; if (!here) return;
      const next = change.note(lines, here).join("\n"); if (next !== md) host.write(next);
      if (change.part !== undefined) part = change.part;
    }
    refresh();
  }
  function go(a, p) { at = a; part = p; refresh(); }

  /** Reads the note again. `follow`: show the page the cursor is in. */
  function refresh(follow = false) {
    if (ended) return;
    const md = host.note(), found = md == null ? [] : panels.flatMap((p) => p.read(md).map((b) => ({ ...b, panel: p }))).sort((a, b) => a.start - b.start), line = follow && host.line ? host.line() : null, here = line == null ? null : whereIs(found, line);
    /* `at` counts within one visualizer, so its own writer finds the same block */
    const pick = here ? found[here.at] : found.filter((b) => b.panel === panel)[at] || found[0] || null;
    empty.hidden = !!pick; main.hidden = !pick; if (!pick) { blocks = []; update(); return; }
    if (pick.panel !== panel) { panel = pick.panel; stage?.end(); stage = new Stage(stageBox, ui.css(), panel.size); for (const g of groups.values()) { g.kids.end(); g.el.remove(); } groups.clear(); dropFilm(); }
    blocks = found.filter((b) => b.panel === panel); at = blocks.indexOf(pick); if (here) part = here.part; part = Math.max(0, Math.min(part, pick.parts.length - 1));
    which.hidden = found.length < 2; which.replaceChildren(...(found.length < 2 ? [] : found.map((b, n) => { const c = button("chip", `${n + 1} · ${b.title}`, () => { if (b.panel !== panel) { panel = null; } at = found.filter((x) => x.panel === b.panel).indexOf(b); part = 0; if (!panel) { panel = b.panel; stage?.end(); stage = new Stage(stageBox, ui.css(), panel.size); groupsBox.replaceChildren(); groups.clear(); dropFilm(); } refresh(); }); press(c, b === pick); return c; })));
    draw(); update(); loading = loadFiles();
  }
  /* a button that uses the files waits until the ones still opening are there */
  async function settled() { let l; do { l = loading; await l; } while (l !== loading); }
  function draw() {
    jobs = []; const c = ctx(), b = block(), r = panel.draw(c, part, files);
    const fit = stage.draw(r.html, r.fit ? panel.fit : null);
    hint.textContent = panel.message ? panel.message(c, r, fit) : ""; hint.hidden = !hint.textContent;
    drawFilm(b);
    const want = panel.groups(c), ids = new Set(want.map((g) => g.id));
    for (const [id, g] of groups) if (!ids.has(id)) { g.kids.end(); g.el.remove(); groups.delete(id); }
    want.forEach((g, n) => {
      let m = groups.get(g.id);
      if (!m) { const sum = el("summary"), inner = el("div", "items"), d = el("details", "group", {}, sum, inner); d.open = !!g.open; m = { el: d, sum, kids: new Kids(inner, act, ui) }; d.dataset.group = g.id; groups.set(g.id, m); }
      if (groupsBox.children[n] !== m.el) groupsBox.insertBefore(m.el, groupsBox.children[n] || null);
      m.sum.textContent = g.title; m.kids.set(g.items);
    });
    /* the small pictures wait until you pause */
    clearTimeout(timer); const todo = jobs; timer = setTimeout(() => { for (const j of todo) j(); }, 140);
  }
  function dropFilm() { for (const f of film.splice(0)) f.stage.end(); filmBox.replaceChildren(); }
  function drawFilm(b) {
    const n = b.parts.length, more = panel.more || [];
    if (film.length !== n) {
      dropFilm();
      for (let i = 0; i < n; i++) { const t = el("span", "thumb"), name = el("span"), f = button("frame", "", () => go(at, i)); f.append(t, name); t.classList.add("still"); film.push({ f, name, stage: new Stage(t, ui.css(), panel.size) }); filmBox.append(f); }
      for (const m of more) { const f = button("frame more", "", () => act({ note: (l, here) => panel.addPart(l, here, m.text), part: block().parts.length })), t = el("span", "thumb plus", { text: "+" }); f.append(t, el("span", "", { text: m.label })); f.title = m.what || ""; filmBox.append(f); }
    }
    film.forEach((f, i) => { press(f.f, i === part); f.name.textContent = `${i + 1} · ${b.parts[i].title}`; ui.later(() => { const r = panel.draw(ctx(), i, light); f.stage.draw(r.html, r.fit ? panel.fit : null); }); });
  }
  async function loadFiles() {
    const my = ++token, b = block(), next = {}, small = {}; let fresh = false;
    for (const name of panel.files(b)) {
      const f = await host.url(name); if (my !== token || ended) return;
      if (!f) continue;
      if (!media.has(f.key)) { media.set(f.key, panel.load(f.url, f.type).catch(() => ({ broken: true }))); if (media.size > 24) { const [k] = media.keys(); media.delete(k); } }
      const m = await media.get(f.key); if (my !== token || ended) return; if (!m || m.broken) { next["?" + name] = true; continue; }
      next[name] = m; small[name] = m.light || m;
    }
    const a = Object.keys(next), c = Object.keys(files); fresh = a.length !== c.length || a.some((k) => files[k] !== next[k]);
    if (fresh) { files = next; light = small; draw(); }
  }

  /* a note to the people who make this, the same one every Bloob Haus page sends */
  function feedback() {
    let kind = "idea"; const text = el("textarea", "input", { rows: 4, placeholder: "What happened, or what would you like?" }), mail = el("input", "input", { type: "email", placeholder: "Your email, if you want an answer" }), said = el("p", "tip", { "aria-live": "polite" }), also = el("p", "tip");
    const kinds = KINDS.map(([id, t]) => { const b = button("chip", t, () => { kind = id; show(); }); b.dataset.kind = id; return b; }), show = () => kinds.forEach((b) => press(b, b.dataset.kind === kind)); show();
    /* off unless they ask for it, and they see exactly what goes */
    const tick = el("input", "", { type: "checkbox" }), shown = el("pre", "written"), along = el("div", "add", {}, el("label", "", {}, tick, el("span", "addtext", {}, el("b", "", { text: "Send what I wrote along" }), el("span", "", { text: "Helps us see what you see. Only the part between ::: and :::, not the rest of your note." }))), shown);
    const written = () => { const b = tick.checked && !main.hidden ? block() : null, md = b && host.note(); return md ? md.split("\n").slice(b.start, b.end + 1).join("\n") : ""; };
    text.addEventListener("input", () => { said.textContent = ""; }); tick.dataset.id = "along"; tick.addEventListener("change", () => upd());
    const upd = update = () => { along.hidden = main.hidden; const w = written(); shown.hidden = !w; shown.textContent = w; also.textContent = `Sent along: ${about().join("; ")}.${w ? "" : " Nothing from your note."}`; };
    const about = () => contextLines(panel && !main.hidden ? panel : null, main.hidden ? null : block(), part, host.about ? host.about() : []);
    const send = button("button main", "Send", async () => {
      if (!text.value.trim()) { said.textContent = "Write a few words first."; text.focus(); return; }
      send.disabled = true; said.textContent = "Sending…";
      try { await host.send(noteBody({ kind, text: withWritten(text.value, written()), email: mail.value, route: host.where || "", context: about() })); text.value = ""; tick.checked = false; upd(); said.textContent = "Thank you. It’s on its way."; }
      catch (e) { said.textContent = `${e?.message || "That didn’t go through."} Your words are still here.`; }
      finally { send.disabled = false; }
    });
    const row = el("div", "actions", {}, send); if (host.issues) row.append(button("link", "Post it on GitHub instead", () => host.issues({ kind, text: text.value, about: about() })));
    const d = el("details", "group feedback", { on: { toggle: upd } }, el("summary", "", { text: "Something broke, or an idea?" }), el("div", "items", {}, el("div", "chips", {}, ...kinds), text, mail, along, row, said, also));
    return d;
  }

  refresh(true);
  return { refresh, get ctx() { return panel && block() ? { ...ctx(), panel } : null; }, end() { ended = true; clearTimeout(timer); stage?.end(); dropFilm(); for (const g of groups.values()) g.kids.end(); root.replaceChildren(); } };
}
