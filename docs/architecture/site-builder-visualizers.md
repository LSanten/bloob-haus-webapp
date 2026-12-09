# How the site builder runs visualizers

> This repo's Eleventy site builder is **one host** of visualizers (`visualizers.md` → "three hosts,
> one renderer"). Everything here is how *it* finds, activates, lays out and loads them. A visualizer
> that ships without it needs none of this: the compass is one page at
> `bloob.haus/visualizers/compass/` and is edited together at `bloob.haus/viz/<code>`. What every
> visualizer is and must hold lives in the trinity: [`ontology.md`](ontology.md),
> [`shapes.md`](shapes.md), [`visualizers.md`](visualizers.md). These sections moved out of
> `visualizers.md` and `shapes.md` on 2026-12-02 (Leon; `docs/implementation-plans/DECISIONS.md`),
> word for word except for pointers.

**Visualizers in the build:** the four activation triggers · folder structure and the `index.js`
hooks · per-page asset loading (`detect`) · `preprocess-hook.js` · the manifest, activation
precedence and build process · auto-detection · `:::` activation · current implementation · theme CSS.

**Shapes in the build:** conversion checklists · layouts and the preprocessor (layout selection,
identity, `default_shape`, `shape_settings`) · comments · `_base` partials · unknown-shape fallbacks ·
rss-feed and converting one shape at a time.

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

For the parser/renderer to be shareable across web, Obsidian plugin, and webapp (see `visualizers.md` → "Visualizer Design Principle"), the raw markdown content of the `:::` block must be extracted **BEFORE markdown-it runs** and stored as a `data-vis-raw` attribute on the section element. The build-time transform then reads from `data-vis-raw` — not from the rendered inner HTML.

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

This is the whole-page **scope**: instead of a code fence or `:::` block inside a page, the `bloob-shape:` frontmatter key makes the shape own the entire page. Same shape concept, page scope — and identity resolves from that same key (see the stale-note correction below and "How the preprocessor resolves identity" (this doc)).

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
- `bloob-shape:` is the single forward-facing key: it drives rendering **and** identity (banner image, graph icon, display name). The preprocessor resolves identity from it via `resolveIdentityKey` (see "How the preprocessor resolves identity" (this doc)). `bloob-type:` / `bloob-object:` remain accepted as **legacy identity aliases** and win when explicitly set, so a file may declare both — rendering as one shape while identifying as another.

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
├── _utils/                             ← Shared pure helpers (see `visualizers.md` → "Shared helpers")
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


## Per-page asset loading — the `detect` block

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

### Declaring a selector is not enough — run the audit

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

### Sometimes the right fix is to move the CSS, not to add a selector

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


## Theme CSS for visualizers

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


---

## Conversion checklist per shape type

### Inline-only shapes (`build-time`, `runtime`, or `hybrid` used only as `:::`)

These are already valid shapes. Remaining gaps are documentation only:

- [ ] `manifest.json` exists with correct `type`
- [ ] `schema.md` exists with settings table and examples

No `layout.njk` needed — ever.

### Layout-only shapes (no body renderer — pure layout wrapper)

The simplest file-scope pattern: the shape provides a `layout.njk` template and optional `styles.css`, but does NOT replace the body. The user's markdown content renders normally inside the layout. `article` is the canonical example.

Checklist:
- [ ] `manifest.json` has `"type": "layout"` and `"defaultLayout": "layouts/[name].njk"`
- [ ] No `index.js` — there is no `renderFilescope` and no `transform()`
- [ ] `layout.njk` inherits from `layouts/base.njk`; renders `{{ content | safe }}` inside its chrome
- [ ] `styles.css` uses only CSS token contract variables (see `shapes.md` → "Token-based `styles.css`")
- [ ] `schema.md` documents settings and activation
- [ ] User only needs `bloob-shape: [name]` in frontmatter — no `layout:` required

Layout resolution for layout-only shapes: the preprocessor derives the layout name directly from the shape folder name (`bloob-shape: article` → `layouts/article.njk`). This path does **not** read `manifest.defaultLayout` — that field is only used by `assemble-src.js` to know which file to copy (Step 2b.5), and by `renderFilescope` shapes to inject the layout via `shapeManifestLayout`. See the manifest.defaultLayout asymmetry note in DECISIONS.md 2026-06-05.

### renderFilescope shapes (`file-scope` type, or `hybrid` used as a full-page shape)

These shapes actively replace the page body with a custom renderer. `folder-preview` is the canonical example.

Checklist:
- [ ] `manifest.json` has `"type": "file-scope"` (or `"hybrid"` if also used inline)
- [ ] `manifest.json` has `"filescope": true`
- [ ] `manifest.json` has `"defaultLayout": "layouts/[name].njk"`
- [ ] `index.js` exports `renderFilescope(settings, body)` returning inner HTML
- [ ] `layout.njk` exists — inherits from `layouts/base.njk`, renders `{{ content | safe }}`
- [ ] `schema.md` documents settings and activation
- [ ] User only needs `bloob-shape: [name]` — no `layout:`, `title:`, `folder:`, or `permalink:` required (all auto-injected by preprocessor)

## How layout.njk gets into the build

`assemble-src.js` Step 2b.5 scans all `lib/visualizers/*/layout.njk` files and copies each one to `src-*/_includes/layouts/[defaultLayout filename]` **before** `_base` and theme layouts run. The override chain is:

```
shape layout.njk   (lowest priority — shape's own default, always present)
_base layouts      (can override shape default)
theme layouts      (highest priority — always wins)
```

Themes that want custom folder chrome create their own `layouts/folder-index.njk`. Themes that don't get the shape's default for free.

## Two shape variables in the preprocessor

The preprocessor maintains two distinct variables for shape resolution:

| Variable | Source | Purpose |
|----------|--------|---------|
| `bloobShape` | `frontmatter["bloob-shape"]` — explicit only | Drives **body rendering** (`renderFilescope`) and `::: settings` extraction. Never set from the site default. |
| `effectiveShape` | `bloobShape ?? siteConfig.default_shape` | Drives **layout selection** only. Falls back to the site-wide default when no shape is declared in frontmatter. |

This distinction matters: if `default_shape: marble` is configured and the `marble` shape later gains a `renderFilescope` renderer, regular pages won't have their bodies replaced — only pages with an explicit `bloob-shape: marble` declaration get that treatment.

## Site-wide default shape

Set `default_shape` in `_bloob-settings.md` to apply a shape's layout to all pages that don't declare one explicitly:

```yaml
default_shape: marble
```

- Only influences layout selection — body rendering never fires from the default
- If the named shape has no `lib/visualizers/[name]/` folder yet, it silently falls through to `page.njk` — safe to declare a future shape name in advance
- Documented in `docs/architecture/settings-registry.md` → Shapes

## How the preprocessor selects the layout

The preprocessor resolves the layout in this priority order (highest wins):

1. Explicit `layout: layouts/…` in the file's frontmatter
2. Layout from the shape registry's optional `layout` column (`_bloob-shapes.md`, or legacy `_bloob-types.md` / `_bloob-objects.md`). The forward-facing `_bloob-shapes.md` omits this column — layout is the shape's job (step 3/4 below)
3. `bloobShapeLayout` — set when shape has no `renderFilescope` (layout-only shapes: `bloob-shape: article` → `layouts/article.njk`)
4. `shapeManifestLayout` — read from `manifest.json.defaultLayout` when the shape has `renderFilescope` (e.g. `folder-preview` → `layouts/folder-index.njk`)
5. Default: `layouts/page.njk` (or `layouts/base.njk` for `index.md` files)

Steps 3 and 4 use `effectiveShape` — so both an explicitly declared shape and the site's `default_shape` can supply a layout through these steps.

**A user only needs `bloob-shape: folder-preview`** — no `layout:` required. The preprocessor reads the manifest and injects the correct layout automatically. For index.md files the preprocessor also auto-injects `folder`, `folder_display`, and `title` from the directory name when the user hasn't provided them.

## How the preprocessor resolves identity

Layout is one face of a shape; **identity** (banner image, banner text, icon, display name) is the other. Both now resolve from the same forward-facing key, `bloob-shape:`. The preprocessor calls `resolveIdentityKey(frontmatter)` (`scripts/utils/bloob-objects-reader.js`), which picks the identity key in precedence order:

1. `bloob-type:` — legacy explicit identity key (wins when set)
2. `bloob-object:` — oldest legacy alias
3. `bloob-shape:` — the single forward-facing key; used as the identity fallback so a note that declares **only** `bloob-shape:` still resolves its identity from the registry (`_bloob-shapes.md`, keyed by the shape name)

The resolved name is looked up in the shape registry for banner/icon metadata. The legacy keys win when present, so a note can still render as one shape but identify as another. See `ontology.md` → "What a shape is" for why identity and rendering are two faces of one shape.

## The `shape_settings` mechanism

Shape layouts can read per-page configuration values that the user authors in a `:::settings` block in the page body — without polluting the user's frontmatter with shape-internal options.

**How it works:**

1. User writes a `:::settings` block in the body:
   ```
   :::settings
   share_bar: false
   :::
   ```
2. `preprocess-content.js` calls `extractSettingsBlock()` on the raw body whenever `bloob-shape` is declared in frontmatter
3. The parsed key/value pairs are written to `outputFrontmatter.shape_settings` (only if non-empty and `bloob-shape` is present)
4. The shape's `layout.njk` reads them via `{{ shape_settings.key }}`

**A shape can give the starting values** (2026-12-09). A template shape's `manifest.json` lists its
settings in the form every visualizer's manifest uses (`settings: { key: { type, default, description } }`).
Each `default` is where a page of that shape starts, and the page's `:::settings` block wins key by
key (`shapeSettingsWithDefaults`, `scripts/utils/template-shapes.js`). The vinyl sleeve hides the
article's date pills this way (`show_date_created` / `show_date_updated` default `false`).

**Example — article shape's share bar toggle:**
```njk
{% if shape_settings.share_bar !== false %}
  {% include "partials/share-bar.njk" %}
{% endif %}
```
The default is "on" (include renders unless explicitly opted out). Users opt out with `share_bar: false` in a `:::settings` block.

**Why `:::settings` instead of direct frontmatter keys:**
- Shape-internal options shouldn't compete with standard page frontmatter keys
- The `:::settings` block is strip-parsed at build time — it never appears in rendered output
- Layout templates read from a single `shape_settings` object, making it obvious which keys come from shape config vs page metadata
- See DECISIONS.md 2026-06-05 for the full rationale


## Comments — a shape behavior

Whether a page shows comments, and *where* the comment thread sits, is a **shape decision** —
not a global one. This realizes the `commentable?` behavior named in [`ontology.md`](ontology.md)
(Q1, "What is a marble?").

**Mechanism.** The reusable partial `themes/_base/partials/comments.njk` renders the site's
`fast-comments-embed` snippet (authored in `_bloob-settings.md`). A shape:

- **opts in** by including the partial in its `layout.njk`, at whatever position it wants;
- **opts out** by simply not including it.

```njk
{# article shape places the thread right after the body #}
</article>
{% include "partials/comments.njk" %}
```

Key properties:

- **Placement is the shape's choice.** The partial is position-agnostic — a shape can put
  comments at content-bottom, in a sidebar slot, above a footer, etc. A container shape could
  even place them per-region.
- **Commentable = include the partial; not commentable = omit it.** Reading shapes (`article`,
  and the default `page.njk`) include it; index/utility shapes (`folder-preview`, `rss-feed`)
  omit it. The default `page.njk` is commentable so the "undefined pile" (see ontology) gets
  comments before any shape is declared.
- **The partial self-guards** — it renders nothing unless the site has a `fast-comments-embed`
  snippet *and* the page hasn't set `comments: false`. Including it is always safe (no-op when
  the site has no comments configured).
- **Per-page override:** `comments: false` in frontmatter suppresses comments on any one page.
- **Never on embed fragments:** the embed layout does not include the partial, so `/slug/embed/`
  versions never carry comments.
- The `{{ page_id }}` token inside the snippet resolves to the canonical page ID (and honors the
  `bloob-page-id:` override) — see [`urls-and-ids.md`](urls-and-ids.md).

**How commentability resolves (the fallback chain).** A page's commentability follows the
**effective shape**, resolved in this order:

1. **Explicit `bloob-shape:`** whose layout includes (or omits) the comments partial.
2. **The vault's `default_shape`** (declared in `_bloob-settings.md`) — the fallback shape for
   any page that doesn't declare one. Its layout's choice applies.
3. **`page.njk`** — the ultimate fallback when the effective shape has no built layout (as with
   the `page` and `video` names, and with the template shapes `marble` and `note` on a theme that
   has not opted into them, `scripts/utils/template-shapes.js`). It is commentable by default,
   so the "undefined pile" gets comments before any shape is built.
4. **Per-page `comments: false`** always wins — it suppresses comments on that page regardless
   of shape.

So a vault steers undefined pages by its `default_shape`, and once that shape is built its layout
(or, later, its manifest flag) decides commentability. Until then the `page.njk` fallback is
commentable, which is the desired default for the current vaults.

**Future formalization (deferred).** Per the three-tier declaration model, a shape could declare
`commentable: true/false` (and a default placement) in its `manifest.json`, read by the layout —
the natural home for this behavior, and the clean way for a vault's `default_shape` to turn
undefined-page comments on or off without touching `page.njk`. Not needed yet: every current
vault wants its default (`page.njk`) pages commentable.


## `_base` partials in shape layouts

Shape `layout.njk` files can reference `_base` partials directly:
```njk
{% include "partials/share-bar.njk" %}
```
This works because `assemble-src.js` copies `themes/_base/partials/` into `src-*/_includes/partials/` before Eleventy runs — those partials are available to all themes and all shape layouts.

**Caveat:** If a `_base` partial uses a JS querySelector to target the body content (e.g., `share-bar.njk` for heading anchor links), the new shape's body class must be added to that selector. When `article` was introduced, `share-bar.njk` needed `.article-body` added alongside `.marble-content` and `.page-body`.

## Unknown shape names — fallback behaviour

When `effectiveShape` names a shape with no `lib/visualizers/[name]/` folder:
- If the shape was **explicitly declared** in frontmatter → logs a warning, falls back to the default layout
- If the shape came from **`default_shape`** → silent, falls back to the default layout

> ⚠️ **"the default layout" is NOT always `page.njk`.** It is `page.njk` for ordinary pages but
> **`layouts/base.njk` for `index.md` / `_index.md`** — see step 5 of "How the preprocessor selects
> the layout" above. `base.njk` is bare chrome: **no content column and no `<h1>` render.**
>
> This bites hard, because the preprocessor strips a leading `# Heading` from the body on the
> assumption that `page.njk` will re-render it as the title. On an index file that fell through to
> `base.njk`, the title is consumed into frontmatter and then **never displayed** — the page silently
> loses both its column and its heading.
>
> Real case (2026-07-27): melt's `Resources/_index.md` declared `bloob-shape: page`. There is no
> `lib/visualizers/page/`, so it fell through to `base.njk` and rendered untitled and full-bleed,
> while `about-melt.md` — the same declared shape, an ordinary page — rendered correctly via
> `page.njk`. The console warning even said *"falling back to page.njk"*, which was wrong for that
> file. **If a page's title vanishes and its column is gone, check the resolved `layout:` first.**

This means content files can use `bloob-shape: note` today even though `lib/visualizers/note/` doesn't exist yet — the build won't crash. When the `note` shape is eventually built and its folder appears, those files will automatically pick up its layout.

## Deferred: body-only shape declaration

Authoring goal: a `folder-preview` code fence in the body (no `bloob-shape:` in frontmatter) should implicitly set the page's bloob-shape and inherit its `defaultLayout`. This requires the preprocessor to detect code-fence types in the body before deciding on layout — a two-pass dependency. Current position: `bloob-shape:` in frontmatter is canonical; code fences in body work via Eleventy `addTransform` but don't influence layout selection. See DECISIONS.md 2026-06-05.


## The next file-scope shape to convert: rss-feed

`rss-feed` is the only other declared `file-scope` shape. It currently works because users write `layout: layouts/page.njk` explicitly in their frontmatter. Converting it to a proper shape means:

1. Add `layout.njk` to `lib/visualizers/rss-feed/` (inheriting from `base.njk`)
2. Add `"defaultLayout": "layouts/rss-feed.njk"` to its `manifest.json`
3. Add `"filescope": true` to its `manifest.json`
4. Write `schema.md`
5. Users can then drop the `layout:` line from their frontmatter

## Rule: do not convert visualizers wholesale

Convert one shape at a time, starting with shapes that are actively being used as file-scope pages. Inline-only shapes need no conversion beyond documentation gaps. Attempting to convert all shapes at once risks breaking existing content.

---
