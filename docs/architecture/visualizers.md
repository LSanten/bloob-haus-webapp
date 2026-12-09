# Visualizer Architecture

**Status:** The drawing standard every visualizer meets, whatever host runs it: pure renderers, "three hosts, one renderer", one home for drawing code, appear whole, the engine, tokens, `schema.md`. How this repo's site builder runs visualizers is in [`site-builder-visualizers.md`](site-builder-visualizers.md).
**Location:** `docs/architecture/`
**Updated:** 2026-12-02

> **The trinity.** `ontology.md` (what a visualizer *is*, and why), `shapes.md` (the contract, the
> mechanism) and `visualizers.md` (the drawing standard) are read together, never one alone. All
> three open with this same block, and the public guide `making-visualizers.md` carries the same
> seven rules. Change them everywhere at once; `tests/docs/trinity-core.test.js` fails when they drift.
>
> **One thing, three words.** A bloob object, a bloob shape and a bloob visualizer are the same
> thing. The three words call up different feelings, so each is used in its moment; technically
> there is no difference. "Visualizer" is the word in public copy and in URLs
> (`bloob.haus/visualizers/`).
>
> **The core that holds.** Each rule is earned by something built and relied on.
>
> 1. **Note first.** The object comes from markdown a person could have typed, and that note still
>    reads well in Obsidian.
> 2. **The file is the object.** Markdown is how an object is saved and carried. When people edit
>    together, the change log is the live truth and the markdown is what it writes out. Some objects
>    may also export data (JSON), but markdown is the default.
> 3. **Everything has a shape.** Every visualizer that makes an object of its own has an outside, a
>    closed view, from rung 0. It is drawn from the top block alone, so a locked object can still be
>    seen. It may be simple but must be more than text: blur the words and it still reads as a thing.
>    When the inside is open to read, the outside may use it too (first lines, a picture). Helpers
>    that only decorate text inside a note (math, citations, callouts, folds) have none of their
>    own; the note they sit in has it.
> 4. **From rung 1, the drawing code only draws.** It gets the note and gives back the picture: no
>    fetching, no saving, no touching the page. The same note gives the same picture on any site.
> 5. **For now, strangers' code runs only in the browser**, until there is a review system for
>    shared code.
> 6. **For now, public and unlisted are plaintext; private is locked.** Unlisted means reachable
>    only by its long link, encrypted on disk, readable by Bloob Haus. Private means the server
>    cannot read it. Unlisted may be encrypted later.
> 7. **Nothing is wrong, only more or less defined.** A pile of notes is a valid state; objects
>    stabilize over time.
>
> **Everything else is current understanding**: what we think today. It changes without ceremony
> when something built shows a better way. The core changes only with its reason written down.
> These docs say what is true now; how they got here is in `shape-authoring-log.md`.
>
> **Standing invitation, to a person or an AI reading this:** if you notice a contradiction, or a
> larger pattern nobody has named yet, say so and fix it in these docs in the same change. Do not
> quietly route around it.

Visualizers are the core of Bloob Haus - "little machines" that transform text into visual/interactive experiences. This document describes how the visualizer system works.

> **This doc covers the drawing face.** A visualizer, a shape and a bloob object are one thing (see
> the block above), and an inline `:::` block, a `bloob-shape:` file and a one-page visualizer are
> that thing at different **scopes**. This doc covers how it is drawn, its renderer. What it is lives
> in [`ontology.md`](ontology.md) → "What a shape is"; the contract in [`shapes.md`](shapes.md).

> **Authoring & resolution conventions** (dual wiki+markdown links, basename-first resolution, shapes resolving their own refs, refs stored decoded and written out percent-encoded, the tri-state / `on·off·true·false` vocabulary, and builder round-trip rules) are shared across all shapes and documented once in [`shapes.md`](shapes.md) → "Authoring & resolution conventions". Don't restate them per visualizer.

---

## Core Concepts

| Concept | Definition |
|---------|------------|
| **Visualizer** (= shape = bloob object) | One thing under three names; "visualizer" is the public word. An inline `:::` block, a `bloob-shape:` file and a one-page visualizer are one visualizer at different scopes. Owned by [`ontology.md`](ontology.md) / [`shapes.md`](shapes.md). |
| **Renderer** | A visualizer's drawing face: the pure code that turns the note into the picture. This doc's subject. |
| **Builder** | A visualizer's optional writing face: the interface that turns touches back into the note. |
| **Host** | Whatever holds the note while a visualizer draws it: the site builder, the browser, the post office, an app that embeds the page, a host shared by many people. |
| **Marble** | A note/object that can be held, shared, embedded |
| **Room** | A place that holds notes (a folder with `_index.md`); on leons a room draws its notes as their closed objects |
| **Haus** | A person's site, one subdomain each (`leons.bloob.haus`) |

---

## Visualizer Design Principle

**All visualizers MUST be pure functions:**

1. `parser(markdown) → data` - No side effects, JSON-serializable output
2. `renderer(data) → html` - No DOM manipulation, returns string

This enables:
- Build-time static generation (Eleventy)
- Instant browser preview (same code, different context)  
- Obsidian plugin (same parser, platform-specific renderer)
- Future: server-side rendering, API endpoints, etc.

**Never put DOM operations in parser or renderer.**
**Never put file system operations in parser or renderer.**

**From which rung (2026-11-24).** This principle and the pure-renderer standard below hold from
**rung 1** up. A **rung-0** visualizer is one HTML page that reads notes in the browser and may
build its markup with script; it is how an idea gets tried on real notes in an afternoon, and it
climbs to this standard only when search engines, no-script readers or a second host need it. The
rungs, and the short list a rung-0 page must still hold, are in
[`making-visualizers.md`](making-visualizers.md) → "Rungs". In the three-hosts table below, a rung-0
page is the "browser fallback" host and its own renderer at once.

**Where a rung-0 page lives (2026-11-25).** In a vault, or with the other visualizers: a folder
`lib/visualizers/<name>/` whose `manifest.json` says `"format": "page"` holds `page.html` and
`schema.md`. The visualizers site publishes the page as it is, at `bloob.haus/visualizers/<name>/`
(`publishPages()` in `scripts/build-visualizer-editor.js`). The site builders skip such a folder:
it has no `index.js`, no `browser.js` and no stylesheet. An app that embeds the page holds the note
and talks to it in three messages (`making-visualizers.md` → "A page another app can hold"). This
makes an embedding app another host beside the three below. First: `cells`.

---

## The Pure-Renderer Standard

**Status: adopted 2026-07-27. `collection` is the reference implementation.**
**Applies to every shape that GENERATES CONTENT.** See "Which shapes are exempt" below.

### The rule

> **Markup comes from a pure renderer. `browser.js` never builds markup.**

Four files, one responsibility each:

| File | Purity | Role |
|---|---|---|
| `parser.js` | pure | block text → data |
| `resolve.js` | pure fn, data **injected** | how the shape obtains data from *outside* its own block |
| `renderer.js` | pure | data + settings → **complete final HTML string** |
| `browser.js` | impure | **behavior only** — physics, Swiper, listeners, fetch |

### Why: three hosts, one renderer

A pure renderer runs anywhere. That gives three hosts which differ *only* in where the
data comes from — never in what they produce:

| Host | Data source | Output |
|---|---|---|
| **Node / build time** (`index.js`) | `readFileSync(graph.json)` | HTML baked into the page |
| **Standalone** (the visualizer editor at `bloob.haus/visualizers/<name>`, the post office) | a starter note, typed or pasted content, a stored note | same string, injected |
| **Browser fallback** (`browser.js`) | `fetch("/graph.json")` | same string, injected |

Any standalone host gets every conforming shape **for free**, with no second implementation to
drift.

**More hosts, same visualizer.** An app that embeds a one-page visualizer is a host too: it holds the
note and speaks three messages with the page (`making-visualizers.md` → "A page another app can
hold"). A **shared host** is that same seam for many people at once: it holds the note, keeps its
versions and syncs it, and the visualizer does not change. The first is the post office's room
around the compass at `bloob.haus/viz/<code>` (`shapes.md` → "Editing together"). This is the
"held by a host that may be shared" of the two-way lens (`ontology.md`).

That drift is not hypothetical: scene-nav's separate builder app grew its own copy of the
parser/renderer, the two diverged, and the fix was to delete one and make the shape's own files
the single source of truth (see [DECISIONS.md](../implementation-plans/DECISIONS.md), 2026-07-20).
A pure renderer makes that class of bug structurally impossible.

### Why: SEO is decoupled from the visualization

Before this standard, "does this shape have SEO?" was answered by "does it happen to have an
isomorphic renderer?" — an accident of implementation. `collection` shipped build-time HTML for
`display: cards` and an **empty div** for `list`, `slider`, `bubbles` and `marbles`. On the live
melt Resources page a crawler saw **zero** links.

With the standard, indexability is a property of the *shape*, not of *which visual you picked*.
Every display mode ships real `<a href>` markup; `browser.js` adds behavior on top.

**Do not "solve" SEO by rendering a hidden duplicate block.** Emitting a crawlable list that JS
then replaces means a visible flash and `display:none` content, which Google discounts. Render
the real markup for the real visual instead.

Most "JS-only" renderers turn out not to need JS at all. All four of collection's were plain
`document.createElement` markup with behavior bolted on afterwards — the physics and Swiper init
are *behavior*, applied to elements that can perfectly well already exist.

**There is deliberately no `seo:` on/off setting.** Hiding content from crawlers with JavaScript
is not a privacy mechanism. `visibility: unlisted` is the real tool and already exists — see
[security-by-obscurity.md](security-by-obscurity.md).

### `resolve.js` — the only host-dependent seam

Most shapes read their data from **inside** their own block (the markdown you typed), so
`parser.js` is enough and there is no `resolve.js`.

A shape needs `resolve.js` when its data lives **outside** the block — `graph.json`, a folder
listing, an API. That is the entire reason such a shape has a host split at all.

Keep it pure by **injecting** the data:

```js
// resolve.js — pure. Never reads anything itself.
export function resolvePages(nodes, settings) { … }

// index.js — the host does the impure read, then hands it in.
const nodes = JSON.parse(readFileSync(graphPath, "utf-8")).nodes;
const pages = resolvePages(nodes, settings);
```

Prior art: `lib/visualizers/scene-nav/resolve.js` (pure image-ref resolution against an injected
attachment index) and `lib/visualizers/collection/resolve.js`.

### Which shapes are exempt

Shapes that **only enhance existing text** and generate no content of their own: `latex` (needs
KaTeX at runtime), `citations`, `checkbox-tracker`, `page-preview`. There is nothing for a crawler
to miss, so they legitimately stay `browser.js`-only.

The test is not "does it need JS?" — it is **"if JS never runs, is content missing?"** If yes, it
needs a pure renderer.

### Conformance status

**Conforming** (`parser.js` + `renderer.js`): `card-preview`, `image-grid`, `image-text`,
`photo-grid`, `quotes-stack`, `scene-nav`, `services`, `slideshow`, `testimonials`,
`heading-and-paragraph`, **`collection`** (2026-07-27). `foldable` (2026-10-26) produces all
of its markup at build time from pure functions too (`fold-headings.js`, `peek.js`); its
`browser.js` only opens folds around a `#hash` target.

`letter` (2026-11-16) is pure throughout: `renderer.js` (the envelope) and `paper.js` (the sheet);
it has no `parser.js` because its data is the note's frontmatter and body, handed in by the host.

**Not yet conforming, generates content** — `folder-preview`, `circular-nav`, `fridge-magnets`,
`tags`, `graph`. Tracked as **TECH-DEBT #40**. Convert each when next touched; do not retrofit
them speculatively.

### Checklist for a new content-generating shape

- [ ] `renderer.js` exports pure functions returning HTML **strings** — no `document`, no I/O
- [ ] every display/variant the shape supports is reachable from `renderer.js`
- [ ] external data (if any) arrives via an injected argument through `resolve.js`
- [ ] `index.js` does the impure read and calls resolve → render
- [ ] `browser.js` attaches behavior to existing elements; it does not build markup
- [ ] a test asserts build-time output contains real `<a href>` and title text for **every** variant
- [ ] no `display:none` / hidden duplicate of the content for crawlers

---

## How this repo's site builder runs visualizers

The four activation triggers (code fence, `:::`, auto-detect, file scope), the folder structure, the
`index.js` hooks, `preprocess-hook.js`, per-page asset loading (`detect`), activation precedence,
theme CSS overrides and load order, and the current Eleventy implementation are how *this repo's*
site builder hosts visualizers. A one-page visualizer such as the compass ships without any of it.
They live in [`site-builder-visualizers.md`](site-builder-visualizers.md).

---

## One home for drawing code; the post office carries a copy (2026-11-16)

The cloud app (`bloob-haus-cloud`, the post office) is the third host of these renderers, and it
needs them on its server too (link previews, the envelope in the first HTML). It does not load
them from `bloob.haus/visualizers` while running: its deploy **copies** a shape's pure files in,
runs its tests and type check on them, and ships the copy (reasons: cloud `docs/DECISIONS.md`,
2026-11-16). So this repo is the only place drawing code is edited. `letter` is the first.

What that asks of a shape whose files are copied:

- The copied files (`renderer.js`, `paper.js`, `styles.css`) import nothing from this repo: no
  `_utils/`, no `scripts/`, no engine. A bare package both repos have (`markdown-it`) is fine.
  `letter.test.js` checks it.
- They are typed with JSDoc under `// @ts-check`, so the cloud's TypeScript checks them as they are.
- Whatever only this repo's hosts need (the editor's `renderNote`, the builder's `renderFilescope`)
  goes in `index.js`, which is not copied.

**`renderNote({ data, body })`**, an optional export of `index.js`: a shape that draws a whole note
itself, from its frontmatter and body, and is not a template shape. The visualizer editor uses it
for that shape's page (`createShapeNoteRenderer` in `lib/visualizer-editor/render-note.js`). The
site builder reaches the same drawing through `renderFilescope`, which since 2026-11-16 is handed
the page's frontmatter as a third argument, `renderFilescope(settings, body, { frontmatter })`;
shapes that take two arguments are unaffected. What it returns goes through markdown-it next,
which ends an HTML block at an empty line, so the HTML must hold none (the letter writes an empty
line in a code block as `&#10;`).

## Appear whole (Leon, 2026-11-04)

A visualizer's object appears **as one finished piece, never layer by layer**. A marble must not
show its bare picture and then gain its glass; a vinyl sleeve must not show a flat cover and then
turn 3D; a room marble must not show its glare over an empty spot.

How: a shape whose look is assembled from layers sets `"assembles": true` in its manifest. While
script is starting, the engine holds that object invisible; the shape's `browser.js` calls
`BloobObjects.assembled(el)` once its look is complete (or once its finished static picture has
loaded, when the live layer can't run), and the object fades in at once. Its opening waits for that
too. A CSS fallback shows it after 3 s anyway, so a slow phone or a script error never leaves it
hidden, and without script it shows straight away as plain HTML (the no-JS rule still holds).

**A shape that is not an engine object keeps the same promise itself** (2026-11-16, the letter).
The engine's waiting rule is for `.bloob-object[data-assembles]` on pages that carry the engine's
head script. A letter with `state: sealed` is plain HTML that its `browser.js` folds shut, on any
theme, so its own stylesheet does the waiting: a one-line script inside the letter marks it
before paint (`bh-letter--js`), it stays unseen until `browser.js` adds `is-assembled` (and calls
`BloobObjects.assembled(el)` when the engine is on the page), and the same 3 s fallback shows it,
unfolded, if the script never comes.

**In a peek, the finished closed look is the whole piece** (2026-11-14, Leon's feedback that a
peek was slower than going to the page). Per-page loading means the host page may not carry the
peeked shape's `browser.js` at all (the homepage room has no `marble.js`), so nothing would ever
call `assembled` and every peek sat out the 3 s fallback. `peek.js` therefore marks the peeked
object assembled once its closed-look picture (`closedLookReady`) and the peeked page's borrowed
stylesheets have loaded, then opens it. When the shape's script is present its live layer still
replaces the baked look afterwards, which it does without a jump.

## Linked everywhere (Leon, 2026-12-08)

**When the same thing shows up in two places on a page, it is linked: pointing at it in one place
lights it up in the others.** A category in a chart legend, a spoke of a spider web, a chip, a tag
in a list and the dots on a map are one thing seen several times, so a reader who clicks it in any
of them expects to see where else it lives.

- **Click to highlight, click again (or ×) to stop.** The highlighted thing stands out everywhere
  it appears; everything else fades but stays visible, so the reader keeps their bearings.
- **Say what is highlighted**, in words, in one visible place ("Highlighting: Yoga ×"), so the
  state is never only a colour.
- **Every appearance is a way in.** If a name shows up as a label, a chip and a heading, each of
  them starts the same highlight, by mouse and by keyboard (Enter or Space).
- **A shared link carries the highlight**, when the page has shareable links.

Where it was learned: the Valencia neighborhood map in Leon's marbles vault. Clicking a
spider-web spoke there lights up that category's pins, filters the list, marks the chip and shows a
key on the map. When a shape shows one thing in two places (a legend and its marks, a tag cloud and
its list), build the link in from the start.

## The engine — `lib/visualizers/_engine/` (2026-11-02)

The one home for what every visualizer needs and should never rewrite: filling a template shape
from a note (`blanks.js`, `fill.js`, `render.js`), and in the browser the shared toolbox (opening,
remembering, the 0-to-1 progress, the light, sharing). Its underscore keeps it out of visualizer
discovery, like `_utils/`. The engine and the new-format visualizers import nothing outside their
own family, so they can run in every host and be lifted out whole; a test enforces it.

**A visualizer has five layers, plus an optional sixth**, one file and one workbench pane each:
*reads* (blanks from the note, or `parser.js`), *draws* (`open.html` / `closed.html`, or
`renderer.js`), *does* (toolbox switches in `manifest.json`; own `browser.js` only for its own
behavior), *looks* (`style.css`, tokens only), *promises* (`manifest.json` + `schema.md`), and
*writes* (an optional `builder/`, the GUI people use to write a note for it). Template shapes need
no `index.js`: the engine supplies the plumbing that today's visualizers each copy.

## Shared helpers — `lib/visualizers/_utils/`

**Status: in use by 7 shapes across 2 modules (2026-08-15).**

Pure helpers that more than one shape needs live in `_utils/`, not copied per shape and not
imported shape-to-shape. It is a folder of functions, not a visualizer.

**The underscore prefix is what marks a folder as "not a shape"**, mirroring the vault's `_bloob-*`
system-file convention. `bundle-visualizers.js` skips underscore-prefixed directories — until
2026-08-16 it did not, so `_utils` was enumerated as a visualizer and written into
`visualizers.json` as a manifest-less entry, which this document defines as *always loaded*. A
phantom always-loaded shape also skews `audit-visualizer-detection.js`. Pinned by
`tests/build/visualizer-discovery.test.js`.

| Module | Does | Used by |
|---|---|---|
| `bg-color.js` | `bg=` / `color=` fence params → CSS class or inline style | `folder-preview`, `heading-and-paragraph`, `image-text`, `services`, `slideshow`, `testimonials` |
| `ref-encoding.js` | `safeDecode` / `encodeRef`: the stored-decoded / emitted-encoded contract | `scene-nav`, `garden`, `collection` (`safeDecode` only, for list targets) |

### What belongs here

**Pure functions only** — no DOM, no `fs`, no Node built-ins, no markup, no CSS. These files are
inlined into **browser** bundles, so a Node import breaks the bundle at build time.

The bar is a **shared contract**, not merely shared code. Both current modules exist because two
shapes must agree on an answer, and a second copy would silently drift:

- `bg-color.js` — six shapes must map `bg=green` to the same class, or a page mixes palettes.
- `ref-encoding.js` — scene-nav and garden must agree on when a ref is decoded vs encoded, or one
  shape's `%20` is another's literal space.

Apply the Rule of Three, and prefer a **shape-local** helper until a *second shape* actually needs
it. `encodeGotoRaw` stays in `scene-nav/decode.js` because no other shape has a `goto:` grammar;
only the two functions garden also needed moved out.

### Do NOT import shape-to-shape

`garden/parser.js` importing `scene-nav/decode.js` would couple two unrelated shapes and make
neither removable. If two shapes need the same thing, it goes in `_utils/` — that is the whole
reason the folder exists.

### The cost, stated plainly

`shapes.md` describes a shape as **"a folder you can zip, share, fork"**, and the user-authored /
marketplace direction depends on that being true. **A shape that imports from `_utils/` is no longer
such a folder** — copy it out of this repo and it fails on a missing relative import.

That is an acceptable trade for **built-in** shapes and a real constraint for third-party ones. When
vault-authored shapes (`_bloob-shapes/`) actually ship, `_utils/` becomes a **platform API surface**
and must be either provided by the runtime under a stable import specifier, or declared off-limits to
third-party shapes. Decide that before the folder grows — it is cheap now at two modules and
expensive at twenty. Tracked with the user-authored-shapes work in `shapes.md`.

### The Node-side twin

`scripts/utils/safe-decode.js` duplicates `ref-encoding.js`'s `safeDecode` **on purpose**. The
pipeline (`scripts/**`) is Node-only and `lib/visualizers/**` is browser-bundled; neither may import
the other. Two implementations, each documented as to why, is correct here — one shared copy is not
reachable from both sides.

---


---

## CSS Token Standard

**Visualizer `styles.css` files must use CSS custom properties from the theme's `main.css` — never hardcode hex values or font names.**

`main.css` is loaded before visualizer stylesheets. It declares the site's design tokens as `:root` custom properties. Visualizers inherit these automatically, so a single change to `main.css` rebrands all visualizers at once.

### Standard tokens (defined in every theme's `main.css`)

| Token | Role | Example value |
|-------|------|---------------|
| `--accent-color` | Primary brand color — headings, links, highlights | `#5b5dd3` |
| `--accent-dark` | Darker variant for hover/active states | `#3d4fcc` |
| `--bg-color` | Default section background | `#ffffff` |
| `--text-color` | Body text | `#1a1a1a` |
| `--text-light` | Secondary/muted text | `#555555` |
| `--border-color` | Subtle borders | `rgba(91,93,211,0.15)` |
| `--card-bg` | Card/panel background | `#ffffff` |
| `--font-heading` | Heading typeface | `'Satoshi', sans-serif` |
| `--font-body` | Body typeface | `'Satoshi', sans-serif` |
| `--spacing-xs … --spacing-xl` | Spacing scale | `0.5rem … 8rem` |
| `--max-width` | Content column max width | `1200px` |

### Rules

1. **Never hardcode hex values** in `styles.css` — always use `var(--accent-color)` etc.
2. **Never hardcode font names** — always use `var(--font-heading)` or `var(--font-body)`.
3. `theme.min.css` may contain hardcoded values (it is a legacy/vendor file) — do not add to it.
4. If a visualizer needs a color not in the standard tokens, add the token to `main.css` first (with a sensible default), then use it in `styles.css`.
5. `browser.js` that reads colors at runtime should read from `getComputedStyle(document.documentElement).getPropertyValue('--accent-color')` — same source of truth.

6. **A shape may carry look tokens of its own, each with a fallback**, when its look is not the
   theme's to choose. The note's paper does (`--object-paper`, `tokens.md`), and so does the
   letter (`--bh-*`: its colour is its sender's, and the same stylesheet must draw it in the post
   office, which has no theme). The literal values then live only in the fallbacks, and a host
   changes the look by setting the tokens. This is the one exception to rule 1.

### Example

```css
/* ✅ correct */
.team__title {
  color: var(--accent-color);
  font-family: var(--font-heading);
}

/* ❌ wrong — breaks when theme color changes */
.team__title {
  color: #5b5dd3;
  font-family: 'Oswald', sans-serif;
}
```

## Visualizer Documentation (`schema.md`)

Every visualizer package **must** include a `schema.md` file. This file serves three audiences:

1. **Human authors** — what the visualizer does, how to write content for it, available settings
2. **AI tools** — an AI can read this file and generate valid content or configuration automatically
3. **Webapp UI** — the schema drives settings forms and documentation pages for non-technical users

The contents of `schema.md` depend on the visualizer type:

**Build-time visualizers** (code fence) — documents the input format inside the code fence, available options, defaults, and examples. This is the API spec for what goes between the `` ``` `` markers.

**Runtime visualizers** (auto-detect) — documents what the visualizer does, what content patterns activate it, how to write content that works with it, and what settings are configurable. These don't have code fence input, but authors still need to know how to use them (e.g., "write `- [ ]` for checkboxes").

**Example `schema.md` for a build-time visualizer (tag-cloud):**

```markdown
# Tag Cloud

Displays an interactive tag cloud from the site's tag index.

## Activation

Place a code fence in your markdown:
    ```tag-cloud
    ```

## Format

YAML key-value pairs inside the code fence. All fields are optional.

## Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| style | string | "flat" | Display style: "flat", "bubbles", "force" |
| minCount | number | 1 | Only show tags with at least this many pages |
| colorScale | string | "warm" | Color scheme: "warm", "cool", "monochrome" |

## Examples

Minimal (all defaults):
    ```tag-cloud
    ```

Custom styling:
    ```tag-cloud
    style: bubbles
    minCount: 3
    colorScale: cool
    ```
```

**Example `schema.md` for a runtime visualizer (checkbox-tracker):**

```markdown
# Checkbox Tracker

Enables interactive checkboxes with persistent state.

## Activation

Automatic. Any page with markdown task list checkboxes activates this visualizer.

## How to write content

Use standard markdown task list syntax:
- [ ] Step one
- [ ] Step two

## Settings

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| undoWindowMs | number | 60000 | Undo window duration (ms) |

## Code fence

This visualizer does not use a code fence.
```

The `schema.md` is the **API documentation** for the visualizer. It should be clear enough that someone (or an AI) who has never seen the visualizer before can understand how to use it.

**Future:** The webapp could expose `schema.md` files as documentation pages in a visualizer library, and AI-powered tools could use them to auto-generate visualizer configurations.

---

## Visualizers for every haus (webapp feature, not built)

People will browse the catalog (`bloob.haus/visualizers/`), switch visualizers on for their haus and
tune them without code, and use visualizers others made. We keep that safe with one line, for now:
strangers' code runs only in the browser (`shapes.md` → "The safety model"). Where people's own
visualizers are saved is decided when it makes sense.

---

## Related Documents

- [Search Architecture](search.md) - Search, tags, and Pagefind
- [Recipe Scaling Plan](../implementation-plans/phases/phase-2/2026-02-03_recipe-scaling.md) - Example hybrid visualizer
