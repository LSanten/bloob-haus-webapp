# Visualizer Architecture

**Status:** The drawing standard every visualizer meets (pure renderers, "three hosts, one renderer", appear whole, tokens), followed by how this repo's Eleventy site builder runs visualizers.
**Location:** `docs/architecture/`
**Updated:** 2026-12-02

> **The trinity.** `ontology.md` (what a visualizer *is*, and why), `shapes.md` (the contract, the
> mechanism) and `visualizers.md` (the drawing standard) are read together, never one alone. All
> three open with this same block; change it in all three at once.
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
> 3. **The outside can always be drawn without the inside.** A closed view needs only the top block,
>    so a locked object can still be seen. When the inside is open to read, the outside may use it
>    too (first lines, a picture), the way the notes and marbles on leons do.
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
> in [`ontology.md`](ontology.md) → "What a shape is"; the contract in [`shapes.md`](shapes.md). The
> "four types" and "file-scope" headings below are **activation triggers / scopes** (where and how a
> visualizer runs), not distinct species.

> **How this doc is laid out.** Sections true in every host: the design principle, the pure-renderer
> standard and its hosts, one home for drawing code, appear whole, the engine, shared helpers, the CSS
> token standard, `schema.md`. Sections on how this repo's Eleventy site builder runs visualizers:
> the four types, folder structure, the two `index.js` hooks, `preprocess-hook.js`, the manifest,
> activation methods, build process, auto-detection, `:::` activation, current implementation.
> Whether the second group moves to its own pipeline doc is open (Q1 on the trinity review page,
> `docs/superpowers/specs/2026-12-01-trinity-review.html`).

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

### Per-page asset loading — the `detect` block

**Status: shipped 2026-07-27. Enabled on `melt` and `marbles`.**

Every page used to load every visualizer's CSS and JS. A shape can now declare
how to tell it is present, and pages load only what they use.

```jsonc
// lib/visualizers/<shape>/manifest.json
"detect": { "selectors": [".collection-visualizer"] }

// or, for shapes whose markup is not theirs to emit:
"detect": { "always": true, "reason": "attaches to Pagefind results created at runtime" }
```

Detection runs on the page's **rendered HTML** in an Eleventy transform, so it
works for every activation route — fence, `:::`, `bloob-shape:`, or a theme
partial dropping a shape into the nav. Themes emit
`<!--bloob:visualizer-css-->` / `<!--bloob:visualizer-js-->` markers that the
transform fills.

Enable per site: `features.per_page_visualizers: true` in `sites/<name>.yaml`.
Off (the default) reproduces the old behavior exactly.

**A shape with no `detect` block is always loaded.** Opt-in, not opt-out — a
wrong guess silently breaks a page, so the default must be safe.

#### Declaring a selector is not enough — run the audit

```bash
npm run dev:<site>                                       # leave it running
node scripts/audit-visualizer-detection.js --src=src-<name>
```

Checking "does my shape emit this class?" misses the real failure mode: **a
stylesheet can own classes something else renders.** `article/styles.css` owns
`.share-bar` / `.share-btn`, which `themes/_base/partials/share-bar.njk` puts on
ordinary pages — so detecting only `.article-page` silently stripped the share
bar's styling from 33 melt pages. Screenshots showed it only as a 5px height
change.

The audit loads each page with all CSS present, disables exactly what detection
would drop, and compares every element's geometry. It groups pages by detection
signature, so a 1159-page site audits in seconds. **Enable the flag on a new site
only after a clean audit run.**

#### Sometimes the right fix is to move the CSS, not to add a selector

Adding `.share-bar` to `article`'s `detect` made the symptom go away, but it left a
shape stylesheet owning classes the shape does not render. **If a stylesheet owns
markup that lives in a `_base` partial — something several unrelated hosts include —
it does not belong in a shape at all.** Its mechanics go in
`themes/_base/assets/css/base.css`, which every theme loads unconditionally, and the
per-page question disappears instead of being answered.

That is what happened to the share bar on 2026-07-28: `.share-bar` was **removed**
from `article`'s selectors when its CSS moved to `base.css`. Bonus, and the reason to
prefer this direction: `base.css` loads *before* each theme's `main.css`, so a theme
overrides with a plain class selector, where a shape stylesheet (which loads *after*
`main.css`) forces themes to climb a specificity ladder to override it.

Ask in this order: **(1)** is this markup mine to own? If no → `base.css`. **(2)** if
yes, what classes does my stylesheet own? Those are the `detect` selectors — never
"what does my renderer emit".

Two things the audit deliberately ignores, both learned the hard way:
- **zero-size elements**, stripped before measuring — a dropped shape's JS is
  dropped with its CSS, so runtime-injected `display:none` scaffolding
  (fridge-magnets' hidden modal) can never appear in a real per-page build.
- **rAF-animated elements**, excluded via a control measurement — marble float
  changes geometry between frames and would otherwise read as a regression.

### Checklist for a new content-generating shape

- [ ] `renderer.js` exports pure functions returning HTML **strings** — no `document`, no I/O
- [ ] every display/variant the shape supports is reachable from `renderer.js`
- [ ] external data (if any) arrives via an injected argument through `resolve.js`
- [ ] `index.js` does the impure read and calls resolve → render
- [ ] `browser.js` attaches behavior to existing elements; it does not build markup
- [ ] a test asserts build-time output contains real `<a href>` and title text for **every** variant
- [ ] no `display:none` / hidden duplicate of the content for crawlers

---

## Four Types of Visualizers

These are four **activation triggers** — how and where a shape's renderer runs — not four kinds of thing. What differs is *what triggers rendering* (code fence, `:::` container, auto-detect) and *where the code runs* (build-time Node vs. runtime browser). All four are shapes at different scopes; see the framing note at the top of this doc.

### Build-time Visualizers
Run during preprocessing (Node.js). Parse custom markdown syntax into data, then render to HTML.

**Key decision:** Build-time parsers run in the **preprocessor** (before markdown-it), not in Eleventy's `addTransform` (after). This ensures parsers receive raw markdown, so the same parser code works in Eleventy, browser preview, and Obsidian plugins. See [DECISIONS.md](../implementation-plans/DECISIONS.md) for full rationale.

**Embedding syntax: Fenced code blocks.** Visualizers are placed in content using markdown fenced code blocks with the visualizer name as the language identifier:

````markdown
```tag-cloud
style: bubbles
minCount: 2
colorScale: warm
```
````

The preprocessor finds these blocks in raw markdown, passes the content inside the fence to the visualizer's `parser.js`, and replaces the entire block with the rendered HTML output. This happens *before* markdown-it runs, so the code fence never reaches the markdown parser.

**Why code fences:**
- Standard markdown syntax — every markdown parser understands fenced code blocks
- Obsidian compatibility — renders as a code block (readable, not broken). A future Obsidian plugin could render live previews (same pattern as Mermaid)
- Structured config — the content inside the fence can be YAML, JSON, plain text, or any format the visualizer's parser expects
- Graceful degradation — in any renderer without the visualizer, it just shows as a code block
- Code sharing — the preprocessor parses raw markdown, so the same parser works in Eleventy, browser preview, and Obsidian plugins

**A code fence with no content is valid** — the visualizer uses its defaults:

````markdown
```search-bar
```
````

**Note:** Code fences must span multiple lines. Inline placement (`` ```tag-cloud``` `` on a single line) is not possible — markdown treats that as inline code. For block-level widgets like search bars, tag clouds, and timelines, this is fine. If inline widget placement is ever needed, a different syntax (like custom directives or `@syntax{}`) would be required.

```
raw markdown with ```tag-cloud block
    ↓ parser.js (during preprocess-content.js) → structured data
    ↓ renderer.js (data → HTML string)
modified markdown (code fence replaced with HTML)
    ↓ markdown-it renders remaining standard markdown
final HTML page
```

**Examples:** Tag cloud, search bar, timeline, yoga sequence, recipe card layout

**When to use:** When you need to parse custom markdown syntax or generate structured data for the page. The code fence is the standard way to say "place this visualizer here with this config."

### Runtime Visualizers
Run in the browser (JS + CSS). Enhance already-rendered HTML with interactivity.

```
rendered HTML in the DOM
    ↓ browser.js (DOM events, localStorage, etc.)
interactive experience
```

**Examples:** Checkbox tracker, link previews, graph visualization

**When to use:** When you need client-side interactivity, state persistence, or dynamic behavior. Standard markdown syntax (like `- [ ]` for checkboxes) is handled by markdown-it plugins, not by visualizers.

### Container (`:::`) Visualizers

**Status: Implemented — `image-grid` and `testimonials` are live. `card-preview`, `musings`, `slideshow` are next.**

Container visualizers are activated by `:::` fenced divs (via `markdownItContainer`, already configured). Unlike code fences which contain YAML config, `:::` containers contain **actual authored content** — images, links, tables, blockquotes. This makes them Obsidian-native: `![[image.jpg]]` shows a real preview, `[[wiki-link]]` is clickable and tracked in the backlink graph.

```markdown
::: image-grid
| Photo               | Name            | Title                    |
| ------------------- | --------------- | ------------------------ |
| ![[865A2882.jpg]]   | Shannon Allison | Principal, Mech. Design  |
| ![[865A2833-5.jpg]] | Stefan Gracik   | Principal, Bldg. Perf.   |
:::

::: card-preview limit=4 show_more=true
[[project-a]]
[[project-b]]
:::
```

**The critical pattern: `data-vis-raw`**

For the parser/renderer to be shareable across web, Obsidian plugin, and webapp (see Design Principle above), the raw markdown content of the `:::` block must be extracted **BEFORE markdown-it runs** and stored as a `data-vis-raw` attribute on the section element. The build-time transform then reads from `data-vis-raw` — not from the rendered inner HTML.

**How it is implemented (fully working as of 2026-03-23):**

1. **`scripts/utils/inject-container-raw.js`** — called from `preprocess-content.js` after link resolution. Scans processed markdown line-by-line for `:::` blocks, extracts the inner content, base64-encodes it, and injects `_raw="<base64>"` onto the `:::` opener info string.

2. **`scripts/utils/section-container.js`** (called by the `markdownItContainer` renderer in `eleventy.config.js`) — parses the info string (including `_raw`), deletes it from `data-vis-settings`, and emits it as a separate `data-vis-raw` attribute on the `<section>`. Escapes the class; keeps settings as single-quoted JSON with `' < > &` as `\u` escapes so the consumers' regex + `JSON.parse` keep working; drops (with a warning) a `_raw` that is not base64.

3. **`lib/visualizers/[name]/index.js`** — reads `data-vis-raw`, base64-decodes to raw markdown, passes to `parser.js`.

```
Raw markdown with ::: testimonials time=3s
  ↓
  inject-container-raw.js (called from preprocess-content.js)
    scans for ::: blocks, extracts inner content
    injects _raw="base64..." onto opener info string
  ↓
  preprocessor resolves [[wiki-links]] → absolute paths
  ↓
  markdown-it + markdownItContainer renders ::: as:
    <section class="testimonials" data-vis-settings='{"time":"3s"}' data-vis-raw="base64...">
      (rendered inner HTML — ignored by build-time transform)
    </section>
  ↓
  Eleventy addTransform → index.js build-time transform:
    reads data-vis-raw, base64-decodes to raw markdown
    parser.js(raw) → [{quote, name, role}, ...]
    renderer.js(data, settings) → Swiper carousel HTML
    (replaces the entire <section>)
```

**Why `data-vis-raw` matters — shared code contract:**

| Context | What the parser receives |
|---------|--------------------------|
| Web build | `data-vis-raw` extracted from raw markdown before markdown-it |
| Obsidian plugin | Raw markdown content of the `:::` block (direct vault read) |
| Webapp live editor | Raw markdown typed by the user |

The enricher is the only context-specific part:
- **Web build / webapp:** enricher looks up slugs in `graph.json` (always available)
- **Obsidian plugin:** enricher reads files directly from the vault — simpler, richer

**Settings** go on the opening line, parsed from the info string (everything after `:::`):

```markdown
::: card-preview limit=4 show_more=true style=rotate-sides
```

Parsed as `{ limit: 4, show_more: true, style: "rotate-sides" }`.

For color sequences (e.g. musings card colors), declare as a comma-separated value:

```markdown
::: musings colors=red,white,green,white
```

If no colors declared, the theme CSS cycles through a default palette via `nth-child`. The color sequence is a theme-level CSS custom property — authors only override when they want a specific sequence.

**When to use `:::` containers vs code fences:**

| Use `:::` container | Use code fence |
|---------------------|----------------|
| Content IS the data (images, links, quotes) | Config/settings are the data (YAML options) |
| Obsidian preview of content is valuable | Content is purely structural or references |
| Author writes items inline with native syntax | Visualizer fetches data from graph.json/external |
| `![[images]]` and `[[links]]` should be live | YAML or structured config is natural |

Note: `card-preview` uses `:::` despite being data-fetching, because the project links are native Obsidian wikilinks that appear in the vault graph. The deciding factor is always: **does the author benefit from Obsidian rendering this inline?**

### Hybrid Visualizers
Some need both: build-time generates data or detects code fences/containers, runtime renders interactively.

A hybrid visualizer may have a **build-time transform** (`index.js`) *and* a **`preprocess-hook.js`** (reads vault settings at build time) *and* a **`browser.js`** (renders the visualization or adds interactivity at runtime). All three are auto-discovered — no changes needed to any other file.

**`browser.js` ownership convention:** If a hybrid visualizer uses a third-party library (e.g., Swiper), `browser.js` must own the initialization entirely. If `theme.min.js` already initialized the same library on the same element, `browser.js` must **destroy** that instance and **re-initialize** with the full config (including any options like autoplay). Attempting to reconfigure an already-initialized instance is fragile — reinitialize cleanly.

**Settings flow for `:::` container hybrid visualizers:**
Container settings (e.g., `time=3s`) are parsed at build time by `renderer.js` and baked into the DOM as `data-*` attributes (e.g., `data-slide-time="3000"`). `browser.js` reads these DOM attributes at runtime — this avoids duplicating settings parsing across the build/runtime boundary. Example:

```
::: testimonials time=3s
  → data-vis-settings='{"time":"3s"}' on <section>
  → renderer.js reads settings.time → data-slide-time="3000" on .testimonials__container
  → browser.js reads container.dataset.slideTime → Swiper autoplay.delay
```

**Current example — graph:**
- `preprocess-hook.js` reads `.bloob/graph.yaml` → writes `graph-settings.json`
- `index.js` replaces ` ```graph ` code fences with `<div class="graph-visualizer" data-graph-settings='…'>` (precise inline placement)
- `browser.js` fetches `graph.json` + `graph-settings.json` at runtime, renders a force-directed canvas graph

**Future examples:**
- Timeline: code fence parses timeline entries → JSON, runtime renders interactive timeline

---

### File-scope Shapes

**Status: Implemented — `rss-feed` is the first live shape (2026-05-31).**

This is the whole-page **scope**: instead of a code fence or `:::` block inside a page, the `bloob-shape:` frontmatter key makes the shape own the entire page. Same shape concept, page scope — and identity resolves from that same key (see the stale-note correction below and [`shapes.md`](shapes.md) → "How the preprocessor resolves identity").

A file-scope shape owns the *entire page*. Instead of a block inside a page, the shape IS the page. The file declares `bloob-shape: [name]` in frontmatter and configures the shape via a `::: settings` block at the top of the body.

```
markdown file with bloob-shape: rss-feed
    ↓ preprocess-content.js step 6e.3:
        - finds ::: settings block, parses YAML → shapeSettings
        - removes settings block from body
    ↓ preprocess-content.js step 6e.6:
        - imports lib/visualizers/rss-feed/index.js
        - calls renderFilescope(shapeSettings, body)
        - replaces entire body with returned HTML
    ↓ markdown-it passes HTML block through unchanged
final HTML page (in site chrome from theme layout)
```

**Authoring syntax:**

```markdown
---
bloob-shape: rss-feed
---
# Page Title

::: settings
rss: https://anchor.fm/s/xyz/podcast/rss
spotify: https://open.spotify.com/show/...
apple: [Podcast name](https://podcasts.apple.com/...)
:::
```

Key points:
- `# Page Title` in the body becomes the page title (picked up by file-index-builder). No need to set `title:` in frontmatter.
- The `::: settings` block is stripped from the body before `injectContainerRaw` runs — it never appears in rendered output.
- YAML values in `::: settings` can use markdown link syntax `[text](url)` — the extractor pre-quotes these before handing to js-yaml (YAML treats bare `[` as an inline sequence).
- The body text after the settings block is passed to `renderFilescope` as the second argument. Most shapes ignore it; some may use it for supplemental prose.
- `bloob-shape:` is the single forward-facing key: it drives rendering **and** identity (banner image, graph icon, display name). The preprocessor resolves identity from it via `resolveIdentityKey` (see [`shapes.md`](shapes.md) → "How the preprocessor resolves identity"). `bloob-type:` / `bloob-object:` remain accepted as **legacy identity aliases** and win when explicitly set, so a file may declare both — rendering as one shape while identifying as another.

**Shape module contract (`lib/visualizers/[name]/index.js`):**

```js
export const type = "file-scope";
export const name = "shape-name";

// Required: called by preprocess-content.js step 6e.6
export async function renderFilescope(settings, body, { frontmatter }) {
  // settings: parsed YAML from ::: settings block
  // body: remaining markdown body after settings block removed
  // frontmatter: the page's own frontmatter (2026-11-16), for a shape that draws from it
  // returns: HTML string that replaces the entire page body
}
```

**Settings parsing utilities:**
- `scripts/utils/extract-settings-block.js` — finds and removes `::: settings` block, returns `{ settings, body }`

**Live shape: `rss-feed`**
- Fetches a podcast RSS feed at build time, renders an episode list with platform badges
- Platform keys (`spotify:`, `apple:`, etc.) are auto-labelled — no nesting required
- See `lib/visualizers/rss-feed/` for implementation

---

## Folder Structure

```
lib/visualizers/                        ← Source of truth for all visualizer code
├── _utils/                             ← Shared pure helpers (see "Shared helpers" below)
│   ├── bg-color.js                     ← bg=/color= fence params → class or inline style
│   └── ref-encoding.js                 ← safeDecode / encodeRef for shapes carrying image refs
├── checkbox-tracker/                   ← Runtime visualizer (auto-detect)
│   ├── manifest.json                   ← Metadata, activation method, settings schema
│   ├── schema.md                       ← Human + AI readable input documentation
│   ├── index.js                        ← Module entry point (exports type, name, transform)
│   ├── browser.js                      ← Runtime: DOM events, localStorage (side effects)
│   └── styles.css                      ← Visualizer-specific CSS
├── page-preview/                       ← Runtime visualizer (auto-detect)
│   ├── manifest.json
│   ├── index.js
│   ├── browser.js
│   └── styles.css
├── graph/                              ← Hybrid visualizer (config-activated)
│   ├── manifest.json                   ← type: "hybrid", activation: "config"
│   ├── preprocess-hook.js              ← Auto-called by preprocessor: reads .bloob/graph.yaml → writes graph-settings.json
│   ├── index.js                        ← Build-time: replaces ```graph fences with positioned container divs
│   ├── browser.js                      ← Runtime: force-graph canvas render (CDN), local + global modal
│   ├── styles.css                      ← Graph container, modal overlay, CSS variable colors
│   └── graph.test.js                   ← Tests: manifest, transform, settings merge, hook exports
├── tag-cloud/                          ← (future) Build-time visualizer example
│   ├── manifest.json
│   ├── schema.md                       ← Documents what goes inside ```tag-cloud fences
│   ├── index.js
│   ├── parser.js                       ← Pure: markdown → structured data
│   ├── renderer.js                     ← Pure: data → HTML string
│   ├── browser.js                      ← Runtime interactivity (optional)
│   └── styles.css
└── ...

scripts/
├── preprocess-content.js               ← Orchestrates build-time visualizer parsers + hooks
├── bundle-visualizers.js               ← esbuild: bundles browser.js + copies CSS
└── utils/
    └── graph-builder.js                ← Pure function: perPageLinks → { nodes, links }

src/
├── _data/
│   └── visualizers.json                ← Generated manifest (auto-includes in templates)
├── assets/                             ← Generated by bundle-visualizers.js
│   ├── css/visualizers/
│   │   ├── checkbox-tracker.css
│   │   ├── page-preview.css
│   │   └── graph.css
│   └── js/visualizers/
│       ├── checkbox-tracker.js
│       ├── page-preview.js
│       └── graph.js                    ← Bundled browser.js (loads force-graph from CDN at runtime)
├── _includes/partials/
│   ├── head.njk                        ← Loops over visualizers data to include CSS
│   └── scripts.njk                     ← Loops over visualizers data to include JS

eleventy.config.js                      ← addTransform for post-render HTML modifications
```

**Adding a new visualizer = adding a new folder in `lib/visualizers/`.** No changes to any other file needed — the bundler auto-discovers folders, writes a manifest, and templates auto-include from that manifest. If the visualizer needs preprocessing, it exports `preprocessHook` from `preprocess-hook.js` and it is called automatically.

> **Dev workflow note:** `bundle-visualizers.js` only runs as part of the full build (`build-site.js`). After adding a new visualizer during a dev session, run `node scripts/bundle-visualizers.js` manually before expecting the JS bundle and `visualizers.json` manifest to be updated.

## Two optional hooks in `index.js` (2026-10-26)

Both added for the `foldable` shape; both are opt-in exports, so no other shape changes.

- **`export function markdownItPlugin(md, { siteConfig })`**: for a shape that changes how
  markdown itself renders rather than replacing a block. `eleventy.config.js` registers every
  visualizer that exports one, after its own plugins (footnotes, attrs, `:::` containers), and
  hands it the site config so a site can opt out with a feature flag. `foldable` uses it for
  `## > Heading`. Prefer it over a regex pass in the preprocessor whenever the syntax has to
  respect code blocks, blockquotes and `:::` boundaries: markdown-it has already parsed those.
- **`export const transformOrder = <number>`**: build-time transforms run in ascending order
  (default `0`, stable sort, so shapes without it keep their discovery order). Use it only when
  a transform reads markup another shape's transform writes: `foldable` (`100`) fills its peek
  row from the cards `collection` has drawn. Before this, transform order was `readdir` order,
  which is alphabetical on macOS but not guaranteed on Linux CI.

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

### Load order

```
theme.min.css                              ← legacy theme base (may contain hardcoded values)
main.css                                   ← :root { --accent-color: ...; --font-heading: ...; }
visualizers/image-grid.css                 ← uses var(--accent-color), var(--font-heading)
visualizers/folder-preview.css             ← shared baseline card layout
...
theme-visualizers/folder-preview.css       ← AE theme override (orange title, larger subtitle)
```

### Theme-specific visualizer CSS overrides

Each theme can ship per-visualizer CSS overrides that load **after** the shared visualizer stylesheet. Place them in:

```
themes/[theme-name]/assets/css/visualizers/[visualizer-name].css
```

**Pipeline flow (Step 6.5 in `assemble-src.js`):**
1. At assemble time, the script scans `themes/[theme]/assets/css/visualizers/` for `*.css` files.
2. Each file is copied to `src-*/assets/css/theme-visualizers/` in the generated source directory.
3. The list of names (without `.css`) is written to `src-*/_data/themeVisualizerCss.json`.
4. `themes/_base/partials/head.njk` loops over `themeVisualizerCss` and emits `<link>` tags **after** the shared visualizer stylesheets, so overrides win on equal specificity.

**Authoring rules:**
- File name must match the visualizer name exactly (e.g. `folder-preview.css` overrides `lib/visualizers/folder-preview/styles.css`).
- Use CSS tokens (`var(--accent-color)`, `var(--color-orange)` etc.) — no hardcoded hex values.
- Only add properties that differ from the shared baseline — keep overrides minimal.
- Document the override with a one-line comment at the top of the file identifying the theme.

**Example** (`themes/alter-engineers/assets/css/visualizers/folder-preview.css`):
```css
/* Alter Engineers — folder-preview visualizer overrides */
.fp-card__title {
  color: var(--color-orange);
  font-size: 0.8rem;
  letter-spacing: 0.06em;
}
.fp-card__subtitle {
  font-size: clamp(1rem, 2vw, 1.2rem);
  font-weight: 700;
  color: var(--text-color);
}
```

If no `visualizers/` directory exists in the theme, Step 6.5 is a no-op — no files are copied and `themeVisualizerCss.json` is written as an empty array `[]`.

---

## `preprocess-hook.js` Convention

Any visualizer that needs to run logic at build time (before Eleventy) can export a `preprocessHook` function from a file named `preprocess-hook.js` inside its folder. The preprocessor auto-discovers all such files via glob and calls them automatically.

```js
// lib/visualizers/my-visualizer/preprocess-hook.js
export async function preprocessHook({ contentDir, outputDir }) {
  // contentDir = path to the cloned content vault
  // outputDir  = path to src/ where build artifacts go
  // Write any files your browser.js will need to fetch at runtime
}
```

**Contract:**
- The function receives `{ contentDir, outputDir }` — same paths as the main preprocessor
- Called once per build, after all pages are processed
- Can read from the vault (`.bloob/` config, content files) and write to `outputDir`
- Failures are caught and logged as warnings; they do not abort the build

**Example — graph `preprocess-hook.js`:**
```js
export async function preprocessHook({ contentDir, outputDir }) {
  const settingsPath = path.join(contentDir, ".bloob", "graph.yaml");
  let parsed = {};
  if (await fs.pathExists(settingsPath)) {
    parsed = jsYaml.load(await fs.readFile(settingsPath, "utf-8")) || {};
  }
  const settings = mergeGraphSettings(parsed);  // pure merge fn — also exported for tests
  await fs.writeJson(path.join(outputDir, "graph-settings.json"), settings, { spaces: 2 });
}
```

The written `graph-settings.json` is then served at `/graph-settings.json` (via Eleventy passthrough copy), fetched by `browser.js` at runtime.

**Why this approach over a `scripts/utils/` helper:**
Keeping preprocessing logic inside the visualizer folder means the visualizer is fully self-contained. Dropping the folder in is enough — nothing in `scripts/` needs to be edited. The alternative (a shared utility manually imported in `preprocess-content.js`) would require two files in different locations to change in sync.

---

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

## Visualizer Manifest Format

Each visualizer declares its metadata:

```json
{
  "name": "checkbox-tracker",
  "type": "runtime",
  "version": "1.0.0",
  "description": "Enables clickable checkboxes with persistent state",
  "activation": {
    "method": "auto-detect",
    "pattern": "input[type=checkbox]"
  },
  "files": {
    "js": "checkbox-tracker.js",
    "css": "checkbox-tracker.css"
  },
  "settings": {
    "undoWindowMs": {
      "type": "number",
      "default": 60000,
      "description": "How long the undo window stays open (ms)"
    }
  }
}
```

---

## Activation Methods (with Precedence)

Visualizers can be activated in five ways. These serve different purposes and coexist:

| Precedence | Method | Scope | Purpose | Example |
|------------|--------|-------|---------|---------|
| 1 (highest) | **Code fence** | Exact position in content | Config-driven widget at a specific location | `` ```tag-cloud `` — YAML settings inside |
| 1 (highest) | **`:::` container** | Exact position in content | Content-restructuring widget — author writes data inline | `::: image-grid` — table/images/links inside |
| 2 | **Page frontmatter** | Single page | "This page uses these visualizers" | `visualizers: [timeline, graph]` |
| 3 | **Folder config** | All pages in folder | "All recipes get recipe-scaler" | `.bloob/visualizers.json` |
| 4 | **Auto-detection** | Pages matching pattern | "Any page with checkboxes gets tracker" | Checkbox tracker detects `- [ ]` |
| 5 (lowest) | **Global config** | Entire site | "Every page gets page-preview" | Webapp settings or site config |

**Code fences vs. `:::` containers:** Both provide exact placement. The difference is what goes inside: code fences contain YAML config (the visualizer fetches/generates its own data), `:::` containers contain the actual authored content (the visualizer restructures it). See the Container section above for the full decision table.

**Both vs. other methods:** Placement methods (1) say exactly where in the content a widget appears. Activation methods (2–5) say "this visualizer is active on this page" but the visualizer decides where/how it manifests.

**Example frontmatter:**
```yaml
---
title: My Timeline
visualizers:
  - timeline
  - graph
timeline:
  style: horizontal
---
```

**Example folder config (`.bloob/visualizers.json`):**
```json
{
  "visualizers": ["recipe-card"],
  "recipe-card": {
    "showScalingCalculator": true
  }
}
```

---

## Build Process Integration (Approach A - Chosen)

**Decision:** Resolve visualizers at build time, not runtime.

During preprocessing:
1. Scan all pages for frontmatter `visualizers` declarations
2. Scan all folders for `.bloob/visualizers.json` configs
3. Run auto-detection patterns across content
4. Check global config for site-wide visualizers
5. Generate `active-visualizers.json` manifest mapping pages → visualizers
6. Run build-time visualizers on relevant pages (code fence transform via `index.js`)
7. **Auto-discover and call `preprocess-hook.js`** — glob `lib/visualizers/*/preprocess-hook.js`, call any exported `preprocessHook({ contentDir, outputDir })` (currently: graph writes `graph-settings.json`)
8. Eleventy uses manifest to include only needed CSS/JS per page (or bundle all active ones)

**Why this approach:**
- Smaller page payloads (don't load unused visualizers)
- Build fails fast if visualizer is missing
- Clear audit trail of what's active where

**Alternative considered (Approach B - Runtime resolution):**
- Include ALL runtime visualizers on every page
- Each visualizer auto-detects if it should activate
- Simpler but doesn't scale (20 visualizers = bloated pages)

---

## Visualizers for every haus (webapp feature, not built)

People will browse the catalog (`bloob.haus/visualizers/`), switch visualizers on for their haus and
tune them without code, and use visualizers others made. We keep that safe with one line, for now:
strangers' code runs only in the browser (`shapes.md` → "The safety model"). Where people's own
visualizers are saved is decided when it makes sense.

---

## Auto-Detection Syntax

Auto-detection activates visualizers based on content patterns, without explicit opt-in from the author.

| Pattern | Visualizer | Notes |
|---------|------------|-------|
| `- [ ]` in content | checkbox-tracker | Current implementation |
| `.recipe-card-link` elements | page-preview | Current implementation |
| Code fences (`` ```visualizer-name ``) | varies | Standard embedding syntax (see Build-time Visualizers above) |

**Open question:** Should auto-detection require opt-in at folder/site level? To prevent unexpected behavior.

---

## `:::` Container Activation (Decided 2026-03-19)

`:::` fenced containers are the standard activation method for **content-restructuring visualizers** — those where the author writes the data inline (images, links, quotes) rather than referencing it via YAML config.

`markdownItContainer` is already configured with `validate: () => true`, so any `:::` fence renders as `<section class="name">`. No changes needed to add a new container visualizer.

**The Obsidian callout alternative** (`> [!type]`) was considered and rejected in favor of `:::` because:
- `:::` is standard markdown (CommonMark fenced container), not Obsidian-specific
- `:::` renders as a visible block in Obsidian without plugin support
- `:::` allows full markdown inside (tables, images, lists) — callouts are more constrained
- `:::` aligns with the existing `markdownItContainer` infrastructure already in use for `::: bg-dark` section styling

**See "Container (`:::`) Visualizers"** section above for the full `data-vis-raw` pattern and design rationale.

---

## Current Implementation (Phase 2 + container visualizers)

```
lib/visualizers/
├── checkbox-tracker/
│   ├── manifest.json       ← type: "runtime", activation: auto-detect
│   ├── index.js            ← exports type, name; no-op transform (runtime-only)
│   ├── browser.js          ← DOM: enables checkboxes, localStorage persistence, reset button
│   └── styles.css          ← Custom checkbox styling, floating reset button
├── page-preview/
│   ├── manifest.json       ← type: "runtime", activation: auto-detect
│   ├── index.js            ← exports type, name; no-op transform (runtime-only)
│   ├── browser.js          ← DOM: preview button + modal overlay via fetch()
│   └── styles.css          ← Preview button, modal overlay, responsive styles
├── graph/
│   ├── manifest.json       ← type: "hybrid", activation: "config" (sites/buffbaby.yaml)
│   ├── preprocess-hook.js  ← Reads .bloob/graph.yaml → writes graph-settings.json; exports GRAPH_DEFAULTS + mergeGraphSettings (pure, tested)
│   ├── index.js            ← Build-time transform: replaces ```graph fences with positioned container divs; HTML entity decode + YAML parse of inline settings
│   ├── browser.js          ← Runtime: loads force-graph (CDN), BFS local graph filter, full-graph modal, CSS var colors, settings ladder
│   ├── styles.css          ← Graph container, full-graph modal overlay, CSS variable color inheritance
│   └── graph.test.js       ← 25 tests: manifest shape, transform behavior, GRAPH_DEFAULTS, mergeGraphSettings deep merge
├── image-grid/             ← ::: container visualizer (alter-engineers theme)
│   ├── manifest.json       ← type: "build-time", activation: "container", trigger: "image-grid"
│   ├── schema.md           ← Pipe table syntax: | Photo | Name | Title |
│   ├── index.js            ← Build-time transform: reads data-vis-raw → parser → renderer
│   ├── parser.js           ← Pure: raw markdown pipe table → [{src, alt, name, role}]
│   └── renderer.js         ← Pure: [{src, alt, name, role}] + settings → .team section HTML
├── testimonials/           ← ::: container hybrid visualizer (alter-engineers theme)
│   ├── manifest.json       ← type: "hybrid", activation: "container", trigger: "testimonials"
│   ├── schema.md           ← Blockquote syntax: > quote\n> ~ name: ...\n> ~ role: ...
│   ├── index.js            ← Build-time transform: reads data-vis-raw + data-vis-settings → parser → renderer
│   ├── parser.js           ← Pure: raw markdown blockquotes → [{quote, name, role}]
│   ├── renderer.js         ← Pure: data + settings (time=Xs) → Swiper carousel HTML with data-slide-time
│   └── browser.js          ← Runtime: destroys theme.min.js Swiper, re-initializes with autoplay from data-slide-time
```

**`inject-container-raw.js` utility** (`scripts/utils/inject-container-raw.js`):
Called from `preprocess-content.js` (step 6e.5) after link resolution. Scans all processed markdown for `:::` blocks, extracts inner raw content, base64-encodes it, and appends `_raw="<base64>"` to each opener's info string. This is what makes `data-vis-raw` available on every `<section>` — the contract that all container visualizer parsers depend on.

**Settings ladder (lowest → highest precedence):**
```
GRAPH_DEFAULTS (preprocess-hook.js)
  ← .bloob/graph.yaml (read by preprocess-hook.js at build time → graph-settings.json)
  ← page frontmatter (graph: key → data-page-settings attribute on container)
  ← inline code fence (```graph YAML → data-graph-settings attribute)
```

**Build pipeline:**
1. `scripts/preprocess-content.js` — per-page link collection, writes `graph.json`; auto-discovers + calls `preprocess-hook.js` in each visualizer folder
2. `scripts/bundle-visualizers.js` — auto-discovers `lib/visualizers/*/`, bundles with esbuild, writes `src/_data/visualizers.json` manifest
3. `eleventy.config.js` — auto-loads visualizer modules, registers `addTransform` for build-time visualizers (code fence transforms); passthrough copy for `graph.json` + `graph-settings.json`
4. Nunjucks templates (`head.njk`, `scripts.njk`) — loop over `visualizers.json` to auto-include CSS/JS
5. `markdown-it-task-lists` plugin — converts `- [ ]` to `<input type="checkbox">`
6. `browser.js` — runtime enhancement (interactivity, persistence, graph rendering)

**What's working:**
- Checkbox tracker: styled checkboxes, click persistence, floating reset button with undo
- Page preview: eye icon button on recipe cards, tag pages, search results; modal overlay with fetched content
- Graph visualizer: force-directed canvas graph (local neighborhood + full-graph modal); ` ```graph ` code fence for inline placement with per-instance settings; `.bloob/graph.yaml` for vault-wide defaults
- Graph hover tooltip: `position:fixed` card on `document.body` follows mouse via `mousemove` on canvas (`clientX/Y`); shows OG preview image + page title; `node.image` sourced from `graph.json`
- `graph.json` always generated (bidirectional link graph, D3/force-graph compatible format); page nodes include `image` field when an OG image exists
- `preprocess-hook.js` convention: any visualizer can own its build-time preprocessing with zero changes to shared scripts
- Auto-discovery: new visualizer = new folder, no config changes needed anywhere
- Per-page CSS/JS loading: the `detect` block ("Per-page asset loading" above, 2026-07-27), switched on per site with `features.per_page_visualizers`
- esbuild bundling with sourcemaps in dev
- Auto-generated CSS/JS includes via `visualizers.json` data file

**Not yet implemented:**
- Per-page visualizer activation (frontmatter `visualizers:` field — currently graph is added to the page layout directly)
- Folder config (`.bloob/visualizers.json`)

---

## Related Documents

- [Search Architecture](search.md) - Search, tags, and Pagefind
- [Recipe Scaling Plan](../implementation-plans/phases/phase-2/2026-02-03_recipe-scaling.md) - Example hybrid visualizer
