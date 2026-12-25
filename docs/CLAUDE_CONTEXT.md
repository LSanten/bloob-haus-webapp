# Bloob Haus - Claude Code Context

**Purpose:** architecture orientation for the site builder. What's active and what's next is in `docs/next-steps.md`;
history is in `docs/CHANGELOG.md`; the working rules are in `CLAUDE.md` (loaded by itself).
**Last Updated:** 2026-12-24 (cut to what the code and the other docs don't already say)

---

## Sites

**LIVE SITES:**
- https://buffbaby.bloob.haus (Buff Baby Kitchen)
- https://leons.bloob.haus (Leon's Marbles — Cloudflare project name: `leons`, content repo: `LSanten/bloob-haus-marbles`)

**IN DEVELOPMENT:**
- melt site (`sites/melt.yaml`, theme `themes/melt/`) — Whitney & Vicki's massage collective. Content repo at `../melt-website/`. Dev command: `npm run dev:melt` (port 8083). Circular nav (`circular-nav` visualizer), search visualizer fully wired (sticky input, ID pills, iframe preview, WASM prewarm). Folder index pages use parent folder name as slug + `is_folder: true` flag.
- alter-engineers site (`sites/alter-engineers.yaml`, theme `themes/alter-engineers/`) — All homepage sections are content-driven from `index.md`. Live: hero, projects (`card-preview`), team (`image-grid`), heading-and-paragraph, services, slideshow (partners logos), image-text (solutions), `quotes-stack` (testimonials carousel), testimonials, folder-preview (articles slider-cards). Redirect support active. Content repo at live ACE Drive vault. Dev command: `npm run dev:alter-engineers`
- Remaining for alter-engineers launch: deploy pipeline (Cloudflare Pages + GitHub Actions), project images, DNS cutover.
- `ken-burns-zoom-builder` magic machine — working video export (WebCodecs + self-hosted mp4-muxer). Served at `/magic-machine/ken-burns-zoom-builder/` on sites with `features.magic_machines: true`. Disabled on alter-engineers.

---

## What This Project Is

Bloob Haus transforms Obsidian markdown vaults into hosted static websites using Eleventy.

**Current state:** buffbaby.bloob.haus is live with Leon's recipes from a private GitHub repo, powered by Eleventy 3.x with a templatized multi-site builder, modular visualizer architecture, backlinks, interactive link graph, RSS feed, sitemap, and optimized images. The builder supports multiple sites via YAML config + pluggable themes.

---

## What's Working

- Full preprocessing pipeline (Obsidian → Eleventy-ready markdown)
- Eleventy 3.x site with warm color theme
- Auto-deployment via GitHub Actions → Cloudflare Pages
- Content repo push triggers builder via `repository_dispatch`
- Custom domain with HTTPS (Cloudflare SSL)
- Git-based date tracking
- Comment stripping for privacy
- Clickable recipe cards
- Auto-generated navigation
- Interactive checkboxes with localStorage persistence
- Backlinks (static list of pages that link here, per-page)
- `/graph.json` — site-wide bidirectional link graph API (always generated)
- `/graph-settings.json` — vault-wide graph settings from `.bloob/graph.yaml`
- Interactive force-directed graph visualizer on every page (local neighborhood + full-graph modal, hover tooltip with OG image preview)
- RSS feed (`/feed.xml`)
- Sitemap (`/sitemap.xml`)
- robots.txt
- Custom 404 page
- Image optimization (WebP + JPEG at 600w/1200w, lazy loading)
- **File-scope shapes** (`bloob-shape:` frontmatter key) — a page's entire body is rendered by the named shape's `renderFilescope(settings, body)` function. Config declared in a `::: settings` block at the top of the body. Dispatch wired in `preprocess-content.js` steps 6e.3 + 6e.6. First live shape: `rss-feed` (fetches podcast RSS at build time, renders episode list). See `docs/architecture/visualizers.md` for full type documentation.
- **`article` is the canonical page/post shape** (consolidated 2026-07-27) — a layout-only shape that ships its own `layout.njk`, so it works in every theme. Carries title/subtitle/banner/author/byline, **both date-pill conventions** (comma form *and* separate-key + list form; latest list entry wins — `scripts/utils/date-field.js`), share bar, comments, opt-in visitor count, responsive media embeds (YouTube/Vimeo 16:9), tables. **The share bar's CSS is NOT article's** — it lives in `themes/_base/assets/css/base.css` (2026-07-28), because the markup is a `_base` partial that marbles-pouch's `page.njk` and `_base/pages/embed-pages.njk` also include; mechanics in base.css, skin in each theme's `main.css`. Tuned per theme via `--article-*` tokens. **melt runs entirely on it**; its own `page.njk` is now just an alias. `bloob-shape: page` is NOT a shape — prefer `article`.
- **Nested shapes govern their own presentation.** A `preserve` container (like `article`) must let a nested shape style itself, but CSS has no notion of a shape boundary, so a container's prose rules leak in and win by specificity accident. Convention: a nested shape scopes its rules to its own container root. Guarded by `tests/shape-nesting.test.js`. Open decision: cascade layers vs `@scope` — see `shapes.md`.
- **Pure-renderer standard** (adopted 2026-07-27) — every content-generating shape must produce its complete markup from a pure `renderer.js`; `browser.js` is behavior-only, and external data enters via a pure `resolve.js`. Makes indexability a property of the shape rather than of which visual was picked, and lets the future standalone playground reuse every conforming shape with no second implementation. `collection` is the reference; retrofit of `folder-preview`/`circular-nav`/`fridge-magnets`/`tags`/`graph` is TECH-DEBT #40. See `docs/architecture/visualizers.md`.
- **`collection` shape** — all five display modes (cards/list/slider/bubbles/marbles) render crawlable HTML at build time, including file-scope use. Search filter styled from the shared `--sv-*` token contract so it matches the site-wide search bar in any theme.
- **Per-page visualizer loading** (`features.per_page_visualizers`, 2026-07-27) — pages load only the visualizer CSS/JS they use; detection runs on rendered HTML and shapes opt in via `detect` in `manifest.json`. Live on melt, marbles and buffbaby (24 assets → 11–13/page); **off only for alter-engineers and odalys**. Always run `node scripts/audit-visualizer-detection.js --src=src-<name>` before enabling on a new site.
- Modular visualizer architecture with auto-discovery
- `:::` container visualizers (image-grid, photo-grid live; `markdownItContainer` parses key=value settings → `data-vis-settings`)
- `photo-grid` visualizer: `cols: N` uniform or `layout: 1,3,1` mixed-row grids; `ratio`/`gap`/`padding` params; PhotoSwipe lightbox automatic; columns preserved on mobile
- PhotoSwipe 5 lightbox: shared via `themes/_base/partials/photoswipe-{head,scripts}.njk`; enabled in melt + marbles-pouch; hover zoom-in icon; no upscaling for low-res images
- CSS Token Standard: all visualizer `styles.css` use `var(--accent-color)` etc. from `main.css` — documented in `docs/architecture/visualizers.md`
- **`themes/_base/assets/css/base.css`** — universal stylesheet loaded before `main.css` in all theme `head.njk` files. Home for styles that apply across all themes regardless of feature (e.g. `overflow-wrap: break-word` on links). Theme styles override freely.
- **`markdown-it` `linkify: true`** — bare `https://` URLs in content auto-link without markdown syntax
- **Pandoc-style footnotes** (`[^label]` / `[^label]: text`) — rendered via `markdown-it-footnote` plugin; styled by `lib/visualizers/citations/` (CSS-only, no JS)
- **`default_shape` in `_bloob-settings.md`** — site-wide default shape applied to pages with no explicit `bloob-shape:` frontmatter. Only influences layout selection; body rendering never fires from the default. Unknown/future shape names fall back silently to `page.njk`. See `docs/architecture/shapes.md`.
- **Shape fallback hardening** — `bloob-shape:` values with no matching `lib/visualizers/[name]/` folder no longer crash the build; they log a warning and fall through to `page.njk`
- `| md` and `| mdinline` Nunjucks filters for rendering markdown frontmatter strings
- alter-engineers theme: hero partial, Satoshi font via Fontshare CDN, correct brand color tokens
- Templatized builder: themes in `themes/`, site config in `sites/*.yaml`
- Config-driven builds with `--site=` flag
- Configurable URL slug strategy per site ("slugify" or "preserve-case")
- Per-file `exclude_files` list in site YAML config
- Multi-site build isolation (src/ cleaned between builds, repo-switch detection)
- Reserved directory filtering (media, assets, etc. excluded from section nav)
- Dated filenames (`2026-11-07 My Note` / `2026-11-07-my-note`): date fills a missing `date_created`; `url.date_prefix` keep/strip decides the URL; `url.date_redirect` 301s the other form (`_redirects`)
- Test suite: Vitest, with co-located visualizer tests
- Validation report with `--strict` flag for CI (fails build on broken links)

**Build pipeline:**
```bash
npm run build                             # Full build (defaults to buffbaby)
npm run build:buffbaby                    # Explicit buffbaby build
npm run dev                               # Eleventy dev server with hot reload
npm run dev:alter-engineers               # Dev server for alter-engineers site
npm run dev:alter-engineers -- --page=projects/my-page.md  # Build only one file (fast visualizer testing)
npm run dev:magic-machine ken-burns-zoom-builder  # Standalone magic machine server (port 8090, no Eleventy)
node scripts/test-ken-burns-export.js [url]       # Playwright headless export test
```

**Deployment (GitHub Actions → Cloudflare Pages):**
- Push to `buffbaby` repo → triggers `deploy-buffbaby` workflow → builds → deploys to Cloudflare
- Push to `bloob-haus-webapp` repo → `deploy-buffbaby` + `rebuild-all` workflows fire
- Manual: `workflow_dispatch` from GitHub Actions tab

---

## Key Features

### URL Structure
- **Slugs from FILENAME** - Stable URLs even when titles change
- **Folder-based URLs** - `/recipes/challah/`, `/resources/guide/`
- **Slugified paths** - Spaces → hyphens, lowercase (`/lists-of-favorites/`)
- **Titles from first `#` heading** - Display only, preserves formatting

### Publishing Model (Dual Mode)
| Mode | Behavior | Config |
|------|----------|--------|
| **blocklist** (Leon's) | Publish all EXCEPT `#not-for-public` | Current setup |
| **allowlist** | Only publish if `publish: true` | Alternative |

### Link Resolution
- `[[Wiki Links]]` → Resolved to folder-based URLs
- `[text](file.md)` → Resolved to folder-based URLs
- Broken links → `<span class="broken-link">` (doesn't crash build)

### Visualizer Architecture
- Self-contained packages in `lib/visualizers/<name>/`
- Auto-discovery: add a folder → auto-bundled and loaded
- Three types: `runtime` (browser-only), `build-time` (HTML transform only), `hybrid` (both)
- Pure function design: `parser(md) → data`, `renderer(data) → html`
- Co-located tests: each visualizer carries its own `<name>.test.js`
- See `docs/architecture/visualizers.md` for full details

### Graph API
- `/graph.json` — always generated at build time regardless of visualizer activation
  - `nodes: [{ id, title, section, type, image?, bloobIcon? }]`
    - `id` — page URL path (e.g. `/projects/campbell-library/`)
    - `image` — OG image URL, only present if page body contains an image (auto-extracted from first image in markdown body, NOT from frontmatter)
    - `bloobIcon` — 24×24 icon path for the page's shape (`bloob-shape:`, or legacy `bloob-type:`/`bloob-object:`); absent if the shape has no registry image
    - `excerpt` / `description` — NOT in graph.json nodes; only in tag index (`_data/tagIndex.json`)
  - `links: [{ source, target }]` — bidirectional, deduplicated, anchors stripped
- `/graph-settings.json` — vault-wide settings from `.bloob/graph.yaml`, defaults applied
- Graph **differs from backlinks**: backlinks = incoming-only static list per page; graph.json = full bidirectional site map served as a public JSON endpoint
- **`folder-preview` uses graph.json**: its browser.js reads all nodes, filters by `node.section`, renders a list. Currently renders plain `<ul>` list only — no card/image support yet.

### Graph Hover Tooltip
- Hovering a node shows a floating card (150px) above the cursor: OG preview image (if page has one) + page title
- Implemented as `position:fixed` div on `document.body` — follows mouse via `mousemove` on canvas using `e.clientX/Y`
- This avoids coordinate-space issues: `graph2ScreenCoords()` returns viewport coords, not element-relative; `position:fixed` + `clientX/Y` are both viewport coords, so no math needed
- `node.image` comes from `graph.json` (written by `graph-builder.js` when page has `image` frontmatter)

### Graph Visualizer Settings (`.bloob/graph.yaml`)
```yaml
only_if_linked: true   # hide if page has no connections (default: true)
depth: 2               # local neighborhood hops (default: 2)
show_full_graph: true  # "Full graph" button for modal (default: true)
colors:                # all optional — inherits CSS variables by default
  node: "#d2691e"
  node_current: "#8b4513"
  link: "#e8dcc4"
  text: "#666666"
  bg: "#fffaf0"
```
Per-page override: frontmatter `graph: { depth: 1 }`. Inline positioning: ` ```graph\ndepth: 1\n``` `.

### Image Optimization
- `@11ty/eleventy-img` via `addTransform` on rendered HTML
- Generates WebP + JPEG at 600w and 1200w
- `<picture>` elements with `loading="lazy"` and `decoding="async"`
- Original 48MB → ~6MB optimized

### OG Image Filename Encoding Rule
- **Disk filenames use raw characters** (`@`, spaces, etc.) — never `%`-encoded on disk
- **URLs use `encodeURIComponent`** — frontmatter `image` field stores `/og/{encoded}-og.{ext}`
- Single normalization point in `preprocess-content.js`: `decodeURIComponent` incoming path (normalize) → `encodeURIComponent` for URL storage
- `generate-og-images.js` decodes frontmatter URL back to raw name before writing to disk
- Downstream consumers (templates, graph.json node `image` field) use the URL as-is; disk operations always decode first

### Transclusion (`![[file.md]]`)
`scripts/utils/transclusion-handler.js` embeds the target page's markdown body inline (with cycle detection, recursive expansion, heading bump). `showIndicators` flag (default `true`) wraps the embed in `<div class="transclusion-embed">`; when `false`, content flows seamlessly with no wrapper. Controlled via `transclusion_indicators:` frontmatter (per-page) or `features.transclusion_indicators:` in `_bloob-settings.md` (site-wide). Heading/block slice (`![[Page#Heading]]`) is not yet implemented — full page is embedded.

---

## Environment Variables

```bash
# Required in .env.local (local) and GitHub Actions secrets (production)
GITHUB_TOKEN=ghp_xxx              # GitHub PAT with repo scope (secret, not in YAML)

# Optional overrides (these are now in sites/*.yaml)
SITE_NAME=buffbaby                # Which site config to load (default: buffbaby)
SITE_URL=https://buffbaby.bloob.haus  # Override URL from config
```

Most configuration has moved to `sites/buffbaby.yaml` (content repo, publish mode, theme, features, etc.). Only secrets remain as env vars.

---

## Build Pipeline Flow

```
1. Load site config (sites/buffbaby.yaml)
    ↓
2. Assemble src/ from theme (assemble-src.js)
    ├─ Copy themes/_base/ → src/_includes/
    ├─ Copy themes/warm-kitchen/ → src/_includes/, src/assets/, src/*.njk
    └─ Generate src/_data/site.js from config
    ↓
3. Clone content repo (clone-content.js)
    ↓ GitHub → content-source/
4. Preprocess content (preprocess-content.js)
    ├─ Strip comments (%% %% and <!-- -->)
    ├─ Filter (#not-for-public)
    ├─ Build index (filename → URL)
    ├─ Resolve [[wiki-links]] and [text](file.md)  ← collects per-page outgoing links
    ├─ Resolve images → /media/
    ├─ Handle transclusions
    ├─ Extract tags and git dates
    ├─ Add layout: layouts/page.njk
    ├─ Build + write src/graph.json (nodes+links, always)
    ├─ Read .bloob/graph.yaml → write src/graph-settings.json
    └─ Build + write src/_data/tagIndex.json
    ↓ content → src/
5. Convert GIFs to MP4 (optimize-gifs.js)  ← Step 5.8
    ├─ Glob srcDir/**/*.gif
    ├─ Skip if .mp4 counterpart already exists (dev cache)
    ├─ Run ffmpeg-static: yuv420p, faststart, even-dimension scale
    ├─ Delete original .gif from srcDir (keeps assets under CF Pages 25MB limit)
    └─ Opt-out: media.convert_gif_to_mp4: false in _bloob-settings.md
    ↓
6. Generate OG images (generate-og-images.js)
7. Bundle visualizers (bundle-visualizers.js)
    ↓ JS + CSS → src/assets/
7. Eleventy build
    ├─ markdown-it + task-lists plugin
    ├─ Collections (recipes, notes, backlinks)
    ├─ Image optimization transform
    └─ Visualizer transforms (build-time)
    ↓ → _site/
8. Pagefind search index
    ↓
9. Deploy to Cloudflare Pages (via wrangler in GitHub Actions)
    ↓
buffbaby.bloob.haus (via Cloudflare CDN)
```

---

## Key Technical Decisions

- **Templatized builder** — themes in `themes/`, site config in `sites/*.yaml`, `src/` entirely generated
- **`assemble-src.js`** — copies theme + base into `src/` before content preprocessing
- **Config fallback chain** — `sites/{name}.yaml` in builder repo; secrets stay as env vars
- **Eleventy 3.x with ESM** — `"type": "module"`, `export default async function`
- **`setUseGitIgnore(false)`** — generated content dirs are gitignored but must be processed
- **Visualizer parsers in preprocessor** — receive raw markdown, enabling code sharing with browser/Obsidian
- **`addTransform` for images** — post-render HTML modification, no preprocessor changes needed
- **Backlinks via `addCollection`** — reads source files from disk, not Eleventy internals
- **Feature flags in config** — backlinks, image optimization, search conditionally enabled per site

See `docs/implementation-plans/DECISIONS.md` for the full decision log.

