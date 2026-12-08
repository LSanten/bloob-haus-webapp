# Ideas Parking Lot

Features and ideas that came up but aren't prioritized yet. Add ideas here to capture them without committing to implementation.

---

## Unprioritized Ideas

### Site Features
- [x] RSS feed generation (done — Session 5, `/feed.xml`)
- [x] Sitemap generation (done — Session 5, `/sitemap.xml`)
- [x] Search (done — Pagefind with tag filtering at `/search/`)
- [ ] **Vault index.md homepage** — if vault root has `index.md`, use its content as the homepage body. Design options:
  - **Option A (recommended):** Preprocessor detects `index.md` at vault root → copies it without modification into `src/`. Theme's `index.njk` checks `collections.vaultIndex` (a special collection); if found, renders its content. Shortcodes `{% search %}` and `{% tags %}` let users inline the search bar and tag cloud from their markdown.
  - **Option B:** If vault `index.md` has `permalink: /`, it overrides theme's `index.njk` entirely. Requires assemble-src.js to suppress theme's `index.njk` when vault index exists (to avoid conflict).
  - **Shortcodes needed:** `eleventyConfig.addShortcode("search", ...)` → renders Pagefind widget HTML; `eleventyConfig.addShortcode("tags", ...)` → renders tag cloud. These shortcodes would work in any `.md` file (not just index).
  - No existing standard for inline search or tags yet — this would establish it.
- [ ] Multi-language support
- [ ] Version history / revision tracking
- [ ] Scheduled publishing
- [ ] A/B testing for content

### Infrastructure / Safety
- [ ] Reserved root folder validation — prevent user vault folders from colliding with system directories (`assets/`, `og/`, `_data/`, `_includes/`). Becomes more important with multi-user/multi-vault support.
- [x] **Bloob-shapes unification (`_bloob-types.md` → `_bloob-shapes.md`)** — DONE 2026-07-20: reader `_bloob-shapes.md` + `bloob-shape`-column support (legacy files still read), the `_bloob-*` publish-filter fix, melt as a clean reference, the `_base` scaffold, and the doc reconciliation all shipped. Plan (now in `_completed/`): [`_completed/2026-07-03_bloob-shapes-unification.md`](_completed/2026-07-03_bloob-shapes-unification.md).
  - [ ] **Deferred follow-up — per-shape behavior gating (steps 3–4).** `fastcomments` / `showvisitorcount` are now *parsed* into the registry, but templates don't *consume* them yet: `partials/comments.njk` isn't gated on the shape's `fastcomments`, and GoatCounter stays site-wide. A template-only change when wanted (registry data is already exposed); touches all four themes' `page.njk` + the comments partial (Multi-Site-rule change). No current vault needs it.

### Ecosystem / Integrations
- [ ] **Automated GoatCounter provisioning (magic-machine)** — today a site owner creates their own GoatCounter site and pastes the `<script>` into the `goat-counter-tracking` fence (see Session 54 snippet-injection work). A future magic-machine could use the [GoatCounter API](https://www.goatcounter.com/help/api) to auto-create a counter per Bloob site and inject the code automatically, so users get analytics with zero setup. Raw-snippet path stays as the manual fallback.
- [ ] Theme marketplace
- [ ] **Bloob-shapes marketplace** — users author shapes in `_bloob-shapes/`, test them, publish, and *reuse anyone's already-published shape* (core "reuse what already exists" value). Safety model + naming settled 2026-07-07: see `docs/architecture/shapes.md` → "User-authored shapes & the marketplace" and phase-3 doc → "The extensibility & user-authored-code model". Client-side-only + public-PR approval is the V1 gate; full build-time sandboxing is a future TODO (TECH-DEBT #35).
- [ ] **Magic-machine marketplace** — same idea for frontmatter-automation machines (`ken-burns`, `scene-nav`, GoatCounter-provisioning). ken-burns/scene-nav are client-side; approval via public GitHub PR so all machine code stays public/auditable.
- [ ] **"Upload your little client-side app → your subdomain, fast"** — a fast path to host a pure client-side HTML/JS app at `username.bloob.haus/...`. Technically low-risk (client-side only, no backend access); residual risk is abuse/reputation/legal → needs CSP + ToS/AUP + DSA takedown before any public (non-friends) launch. Depends on early subdomain provisioning (now a phase-3 spike milestone).
- [ ] **Generative-visual ("TouchDesigner-flavored") shape** — realtime GPU visuals in `browser.js` via WebGL/WebGPU/shaders/Three.js/p5.js/Hydra/cables.gl. Prime *killer-visualizer* territory; already supported by the runtime-shape model (no arch change). TouchDesigner itself can't be hosted (desktop app) — author there, export, host the output.
- [ ] **Autopoiesis horizon** — shapes affecting each other, generating new shapes, shape "DNA" propagating across users/vaults. Years out; the `_bloob-shapes/` folder is the first step. See conceptual doc "The horizon: autopoiesis (not now)".
- [ ] Obsidian plugin for Bloob Haus sync (push/pull with GitHub)
- [ ] Obsidian plugin for Cooklang syntax preview
- [ ] VS Code extension
- [ ] CLI tool (`bloob publish`)
- [ ] Webhook integrations (Zapier, IFTTT)

### Recipe-Specific
- [ ] Ingredient database / linking (`@rice` → ingredient page)
- [ ] Timer visualizer (`~{5%minutes}` becomes clickable timer)
- [ ] Nutrition calculation from ingredients
- [ ] Shopping list generation from recipes

### Deferred from the melt scene-nav builder (S68, 2026-07-28)
Plan archived at [`_completed/2026-07-22_melt-builder-next-round.md`](_completed/2026-07-22_melt-builder-next-round.md)
— every bug in it is fixed and browser-verified. These are the parts Leon chose not to build:
- [ ] **Undo / redo in the scene-nav builder (was F1)** — a visible "↶ Undo" button + `⌘Z` / `⌘⇧Z`.
  Implementation sketch is written out in the archived plan's F1 section: an undo stack of
  `structuredClone(scene)` snapshots pushed at each mutation boundary (drag end, handle end,
  number-field change, add/remove, bulk edit); undo pops → re-apply to DOM → `renderPanel()` +
  `wireCanvas()`; cap ~50; redo stack. **Snapshot the pre-resolution scene** (raw refs) — the
  builder edits that object, not the resolved one.
- [ ] **melt: `h3` colour should be `#f1dbff`** — currently `var(--color-accent-2)` (`#7a3f9e`).
  Leon asked for this in S66 and it has stayed open since.
- [ ] **Light/dark theme toggle for themes (was Q2)** — Leon flagged it lower-priority himself.
  The related Q1 (bright background + dark text) is done.
- [ ] **melt mobile `aspectRatio 9/16`** — decide keep-portrait-and-tune vs drop so mobile mirrors
  desktop. The builder's state chip already flags it as an untuned divergence.
- [ ] **`dev-local.js --clean` flag** — wipe the per-site `src-*` dir on startup. Repeated dev
  restarts can leave a stale processed `_index.md` that looks like a duplicate scene;
  `rm -rf src-melt _site` is the manual fix today.

### Visualizer Ideas
- [ ] PDF viewer visualizer
- [ ] Code playground visualizer
- [ ] Map/location visualizer
- [ ] Audio player visualizer
- [ ] Thesis visualizations (communication mapping, systemic sensing, community gardens)

---

## How to Use This Document

1. **When ideas come up:** Add them here with a checkbox
2. **When planning a phase:** Review this list for candidates
3. **When prioritizing:** Move items to the appropriate phase in ROADMAP.md
4. **Include source:** Note where the idea came from (user request, session, etc.)

---

## Recently Added

| Date | Idea | Source |
|------|------|--------|
| 2026-02-03 | Obsidian plugin for Bloob Haus sync | Session 4 planning |
| 2026-02-03 | Obsidian plugin for Cooklang syntax preview | Session 4 planning |
| 2026-02-03 | Ingredient database / linking | Recipe scaling discussion |
| 2026-02-03 | Timer visualizer | Cooklang research |
| 2026-02-09 | Reserved root folder validation | Duplicate image bug fix — OG images moved to `/og/` |
| 2026-02-19 | UUID-based file identity for tracking files across renames/moves | Engineering review discussion |
| 2026-02-19 | Demo reel / showcase on bloob.haus index page | Engineering review — could be another Obsidian-powered site |
| 2026-02-19 | `npm run lint` script with depcheck and other hygiene checks | Engineering review |
| 2026-02-19 | CI-integrated depcheck as a workflow step | Engineering review |
| 2026-02-19 | Git sparse checkout for subfolder-only cloning (save bandwidth/time) | Marbles site build discussion |
| 2026-02-19 | User-editable vault customization (themes/CSS/visualizer config in Obsidian vault root) | Marbles folder structure discussion |
| 2026-12-08 | **A content repo that stands on its own** (Leon: wanted in upstream soon). The content repo carries its own theme files and its own visualizers next to its notes, and the builder becomes a standalone tool it runs: no access to the builder repo, no change to it. First candidate: alterengineers.com, whose `alter-engineers` theme would move into its content repo. Builds on the 2026-02-19 row above and on rule 6 in `CLAUDE.md` (the content repo can set it). Open: the folder names in the vault, how a vault theme extends `_base` and a builder theme, how vault visualizers are trusted and bundled, and what Obsidian should ignore. | Vinyl sleeve on alterengineers.com session |
| 2026-02-19 | Webapp places visualizer folders into GitHub repo/Obsidian vault | Future UX for user plugin management |
| 2026-02-28 | Vault index.md to control homepage content + search/tags shortcodes | User session — marbles homepage |
| 2026-02-28 | `folder-contents` visualizer — ` ```folder-contents ``` ` code fence renders a list of pages in a folder (sort: recent/alpha, limit, filter by tag). Would replace the Nunjucks for loop in index.md entirely, making index.md pure markdown with no Nunjucks. | User session — marbles index.md UX |
| 2026-02-28 | Magic machine to auto-update `_bloob-settings.md` config table when theme features change — GitHub API workflow that edits vault file, user pulls | User session — settings reference table |
