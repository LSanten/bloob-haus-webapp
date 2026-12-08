# Bloob Haus — Development Guide

This file is read automatically by Claude Code at session start. It contains development rules and practices.

## IMPORTANT: Read these files before doing any work

**These are NOT optional — read them before writing or modifying any code:**

1. **`docs/CLAUDE_CONTEXT.md`** — architecture overview, graph.json schema, build pipeline, what's working. May be outdated; check the "Last Updated" date and ask the user if the status section looks stale.
2. **`docs/TECH-DEBT.md`** — known debt to avoid making worse
3. **THE SHAPE TRINITY — read ALL THREE, ALWAYS, before ANY shape work.**
   **`docs/architecture/ontology.md`** + **`docs/architecture/shapes.md`** + **`docs/architecture/visualizers.md`**

   > **Reading only one of these is the single most reliable way to get shape work wrong.**
   > They are not three views of the same thing — each owns a different layer, and a change
   > that looks correct in one layer routinely violates a rule stated in another.

   | File | Owns | Read it for |
   |---|---|---|
   | `ontology.md` | **What a shape *is*** — the concept | The core rules (top of all three), the two states, placement-as-backlink, the context stack, metabolism, graceful degradation, sent and kept things, the lens that runs both ways |
   | `shapes.md` | **The shape *contract*** — rules every shape obeys | Container-contents policy (override/preserve), what a room allows, editing together, locking, template shapes, authoring conventions, current shape status |
   | `visualizers.md` | **How a shape is *drawn*** — in any host | Pure-renderer standard, the four files, the hosts, one home for drawing code, appear whole, the engine, tokens, `schema.md` |

   The trinity holds only what is true for every visualizer, including ones that ship without this
   repo's site builder (the compass). **When shape work touches the site builder**, also read
   **`docs/architecture/site-builder-visualizers.md`**: activation methods, `data-vis-raw`, layout
   selection order (and the `index.md` → `base.njk` exception), `default_shape`, unknown-shape fallback,
   `shape_settings`, identity resolution, comments, per-page asset loading + `detect` (moved there
   2026-12-02).

   **"Shape work" means any of:** `lib/visualizers/**` · a `layout.njk` or `manifest.json` · `bloob-shape:` /
   `default_shape` / layout-selection logic in `scripts/preprocess-content.js` · a theme's `page.njk`/`article.njk`/
   `folder-index.njk` · nesting one shape inside another · a shape's `styles.css`.

   **This rule exists because it was violated on 2026-07-27.** Two core shapes (`collection`, `article`) were
   reworked after reading *only* `visualizers.md`. Consequences: the `page`-shaped folder-index bug was
   misdiagnosed for far longer than needed even though the docs spelled out the exact layout-selection
   order and the `index.md` → `base.njk` exception; and a nested-shape styling collision shipped that
   `shapes.md`'s container-contents section would have prompted a check for. **Read all three first —
   it is minutes, and it is cheaper than the rework.**
4. **`docs/architecture/themes.md`** — before touching `themes/` or CSS tokens. Contains the **required CSS token contract** — every theme's `main.css` must declare `--accent-color`, `--bg-color`, `--text-color`, `--border-color`, `--card-bg`, `--font-body`, `--font-heading`, and `--pagefind-ui-*` so all shared visualizers pick up the right colors. Missing tokens = visualizers fall back to warm-kitchen defaults silently.
5. **`docs/architecture/settings-registry.md`** — before adding any new per-page frontmatter or site-wide setting to any theme. This is the authoritative list of all settings across all themes (universal vs theme-specific).
6. **`docs/architecture/security-by-obscurity.md`** — **READ THIS** before doing or advising on *anything* that makes content "private", "unlisted", "client-only", "hidden", "not on Google", "share by link", or "just for one client". It defines the obscured-path + `unlisted` convention, the mandatory user-facing flag (this is security by obscurity — as safe as a Google "anyone with the link" share, **not** access control), and the **mandatory pre-ship dependency scan** an AI must run on every file that will be hosted.

The session checklists below are a reminder for the END of the session.

## Project Quick Start
- This file (CLAUDE.md) contains development rules and practices
- `docs/next-steps.md` — **start here.** What's active, next, and blocked
- `docs/CLAUDE_CONTEXT.md` — project status and architecture overview
- `docs/TECH-DEBT.md` — a reminder list of things that are (or might still be) wrong. Verify a row
  before acting on it; delete the row when it's fixed
- `docs/settings-backlog.md` — settings not built yet, shared with `../bloob-haus-cloud` (account
  settings, the one-setting-several-doors rule)

## Sibling Repo: Planning Vault
The product vision, values, room concepts, and engineering reports live in a separate Obsidian vault at `../bloobhaus-notes/` (see its `CLAUDE.md`). If you need context on *why* things are designed a certain way, check there. This repo is the source of truth for *how* — technical architecture, build pipeline, and implementation plans.

## Keep the Obsidian Plugin in Sync
The Obsidian plugin (`../bloob-haus-obsidian-plugin`, `LSanten/bloob-haus-obsidian-plugin`) re-implements
parts of this builder so it can act inside a vault with no build: **"Copy link"** computes a note's public
URL, and it writes the frontmatter conventions the builder reads. **Any change here to one of these must be
mirrored in the plugin in the same piece of work** — otherwise copied links 404 or the plugin writes what the
builder no longer reads:

| Builder (this repo) | Plugin mirror |
|---|---|
| `scripts/utils/slug-strategy.js` (slug functions) | `modules/bloob-url-core.ts` (`slugifyLower` / `slugifyPreserve`) |
| `scripts/utils/date-prefix.js` (date regex, keep/strip/none) | `modules/bloob-url-core.ts` (`stripDatePrefix`, `buildUrlPath`) |
| `scripts/utils/file-index-builder.js` (URL derivation, folder indexes) | `modules/bloob-url-core.ts` (`buildUrlPath`) |
| `scripts/utils/bloob-settings-reader.js` (`url:` block, legacy keys) | `modules/bloob-url-core.ts` (`parseUrlSettings`) |
| frontmatter conventions (`date_created`, `date_updated`, `bloob-shape`, `tags`) | `modules/frontmatter.ts`, the plugin's CLAUDE.md "Conventions" |

**Check it:** `node scripts/check-plugin-sync.js` runs a grid of tricky filenames × every `url.case` /
`url.date_prefix` through both and must report 0 mismatches. Then cut a plugin release (its CLAUDE.md has the
checklist). Spec for URLs: `docs/architecture/urls-and-ids.md`. This rule exists because the date-prefix logic
drifted (2026-11-10): the builder and the plugin disagreed about `date_prefix: none` and about a space after
the date.

## Drawing code is copied into the post office
This repo is the one home of all drawing code (decided 2026-11-16, `../bloob-haus-cloud/docs/DECISIONS.md`).
The post office's deploy copies a shape's pure files in as they are; `lib/visualizers/letter/`
(`renderer.js`, `paper.js`, `styles.css`) is the first. Keep those files free of imports from this repo
and typed with JSDoc, and put anything only this repo needs in the shape's `index.js`. Details:
`docs/architecture/visualizers.md` → "One home for drawing code".

## Cross-Platform Compatibility (Mac + Windows)
All scripts and `package.json` commands must work on both Mac/Linux and Windows. Key rules:
- **Never use `VAR=value node ...` inline env syntax in `package.json` scripts** — this fails on Windows. Pass values as CLI args instead (e.g. `node scripts/foo.js --site=x`).
- **Never use `cross-env` unless already a dependency** — prefer CLI args or `process.env` set inside the script itself.
- **Use `path.join` / `path.resolve` for all file paths** — never string-concatenate with `/` or `\`.
- When shelling out with `execSync`, pass env vars via the `env` option object, not inline shell syntax.
- **For a script's "run directly" guard, use `isMainModule(import.meta.url)` from `scripts/utils/is-main.js`** — never `import.meta.url === \`file://${process.argv[1]}\``. The naive form silently fails on Windows paths (backslashes / drive letters never match), disabling the script's standalone entry there. See TECH-DEBT #25.

## Development Principles
1. **Don't build infrastructure for users you don't have yet** — build what makes current sites better today
2. **Implement when needed, not when designed** — avoid over-architecture
3. **Rule of Three** — don't abstract until you've built the same thing 3 times
4. **Feature flags** — every toggleable feature is a `features:` key. `sites/*.yaml` may hold its default; the content repo must be able to set it too (rule 6)
5. **Build time is a first-class metric** — investigate if it crosses 30s, alarm at 60s
6. **The content repo can set it** (Leon, 2026-12-08). Anything a site owner might want to change (a
   feature on or off, a page's frame, what a shape shows) must be settable from the content repo:
   `_bloob-settings.md` for the whole site, frontmatter for one page. A theme or `sites/*.yaml` may give
   the default; the content repo wins. Never add a setting that only someone with access to the builder
   can change. **Reuse a switch before inventing one:** a page drops its frame with the universal
   `hide_nav` / `hide_footer` (marbles-pouch: `hide_banner`), not a new word. List every setting in
   `docs/architecture/settings-registry.md`. Where this is heading: a content repo that uses the builder
   without touching it, carrying its own theme files and visualizers (`docs/implementation-plans/IDEAS.md`).

## Multi-Site / Holistic Change Rule
**Any change to shared infrastructure affects ALL sites.** Before touching `scripts/`, `eleventy.config.js`, `lib/`, or `themes/_base/`, explicitly ask: "does this change break or degrade any existing site (marbles, buffbaby, or any future theme)?"

- Changes to `preprocess-content.js`, `assemble-src.js`, `publish-filter.js`, or any pipeline script must be **backwards compatible** — new behavior should only activate when a site/theme opts in
- Theme-specific work (new layouts, partials, assets) goes in `themes/[theme-name]/` — never in `themes/_base/` unless it is genuinely universal
- If a fix is needed for one theme, check whether the same bug affects other themes and fix it once at the right level
- Do not hardcode site names, URLs, or content paths in shared scripts — use `process.env.SITE_NAME`, `siteConfig`, or CLI args

## Session Checklist (start of session)

**Read exactly two files. Everything else is reference — consult it on demand, not up front.**

1. **`docs/next-steps.md`** — what's active, what's next, what's blocked. This is the steering doc
   and the only one guaranteed current. It is a set of *pointers into the implementation plans*,
   not a task tracker; there is nothing to check off.
2. **`docs/CLAUDE_CONTEXT.md`** — architecture orientation, if you aren't already familiar.

Consult on demand, when the work actually calls for it:

| File | Read it when |
|---|---|
| `docs/TECH-DEBT.md` | You're **choosing** what to work on. It's a reminder list, not a ledger — every row carries a *How to check*. **Run it before planning any work against a row.** |
| `docs/CHANGELOG.md` | You need history on a specific piece of work |
| `docs/implementation-plans/ROADMAP.md` | You need the long arc / phase shape. Changes a few times a year |
| `docs/architecture/` | You're making an architectural change (and see the SHAPE TRINITY rule above) |
| `docs/implementation-plans/IDEAS.md` | You're looking for parked ideas, or parking one |

## Verify Before Fixing

**Do not write a fix for a bug you have not reproduced in the current session.** If a doc, plan, or
debt row describes a bug, treat that as a *claim with a date on it*, not a fact — bugs get fixed
incidentally, and a stale bug report reads exactly like a live one.

- Reproduce first. If it doesn't reproduce, delete the claim from the doc and move on.
- If a doc says "unverified" or "needs a real-browser check", **that is an instruction to verify,
  not a licence to design a more elaborate fix.**
- If you can't drive the interaction yourself (drag, hover, a real device), **ask Leon to click it.**
  That takes him a minute and is the cheapest step available.

**This rule exists because it was violated across three sessions.** The melt scene-nav builder plan
carried B1/B2 as open bugs from S63 to S67, accumulating ever more detailed rewrite designs —
including a full marquee-overlay rewrite — for bugs that a single browser check on 2026-07-28
showed were **already fixed**. Every one of those sessions read "unverified" and wrote more plan
instead of asking.

## Session Checklist (end of session)
- [ ] Update `docs/CHANGELOG.md` with session summary
- [ ] Add any new decisions to `docs/implementation-plans/DECISIONS.md`
- [ ] Update `docs/CLAUDE_CONTEXT.md` if project structure or status changed
- [ ] Update `docs/TECH-DEBT.md` if new debt was introduced or old debt resolved
- [ ] Update `docs/architecture/` if new architectural patterns were introduced
- [ ] **If new per-page or site-wide settings were added to any theme:** update `docs/architecture/settings-registry.md` — add a row under the correct theme (or Universal if it applies to all). This is the single source of truth for all settings.
- [ ] **If new features or settings were added:** manually update the "All Possible Settings" table in `_bloob-settings.md` in both vault repos (`bloob-haus-marbles` and `buffbaby`). This is handwritten until a magic machine automates it.
- [ ] Run tests: `npm test`

## Code Quality Rules
- Run `npx depcheck` before adding dependencies — keep the tree lean
- When fixing a bug: write a regression test FIRST, then fix
- Co-located tests: visualizers and modular packages carry their own `.test.js`
- Central tests: pipeline utilities go in `tests/`
- Never hardcode site-specific values in shared infrastructure (`eleventy.config.js`, `scripts/`)
- Feature flags: check `siteConfig.features.X` before enabling per-site behavior

## Documentation Rules
- New architectural decisions → `docs/implementation-plans/DECISIONS.md` (date + rationale)
- New feature ideas → `docs/implementation-plans/IDEAS.md` (don't clutter ROADMAP)
- Session work → `docs/CHANGELOG.md`
- Technical debt → `docs/TECH-DEBT.md` (always with a *How to check*; **delete the row when fixed** —
  no "✅ Done" rows, the history belongs in CHANGELOG)
- What to do next → `docs/next-steps.md` (pointers into plans; nothing to check off)
- Project status → `docs/CLAUDE_CONTEXT.md`
- Architecture patterns → `docs/architecture/` (visualizers, magic-machines, search, etc.)
- New or changed settings (any theme) → `docs/architecture/settings-registry.md`
- Privacy / unlisted / client-facing-by-obscurity → `docs/architecture/security-by-obscurity.md`
- **Per-tool decisions** → `lib/magic-machines/[name]/DECISIONS.md` or `lib/visualizers/[name]/DECISIONS.md`. Use these for browser quirks, non-obvious implementation choices, and debugging war stories specific to one tool. Global cross-cutting decisions still go in `docs/implementation-plans/DECISIONS.md`.

## File Identity Convention
- Files are identified by filename (slug). URLs derive from filenames, not titles.
- If a file is renamed, its URL changes. This is the current design tradeoff.
- UUID-based file identity is deferred to Phase 3+ (noted in IDEAS.md)

## Build Pipeline Architecture
Both dev and prod use the same orchestration steps via `scripts/dev-local.js` and `scripts/build-site.js`:
1. **Preprocess** (`preprocess-content.js`) — filter private content, copy attachments, resolve links
2. **Assemble** (`assemble-src.js`) — copy theme files, generate favicons
3. **Bundle visualizers** (`bundle-visualizers.js`)
4. **Eleventy** — build or serve

**Do not add new dev-only script chains in `package.json`.** All dev commands go through `dev-local.js`. This keeps dev/prod behavior identical and prevents bugs from env var differences.

## Private Content Safety Rules
- `publish-filter.js` reads `blocklist_tag` from the vault's `_bloob-settings.md` — **never from env vars alone**
- `preprocess-content.js` loads site config itself; callers don't need to pre-set env vars
- `blocklist_tag` accepts both `tag` and `#tag` formats — the `#` is stripped at filter entry
- **Any change to publish filtering must be tested with actual private-tagged files**

## Client-Facing / Unlisted Content (security by obscurity)
**Trigger:** any request to make content private, unlisted, client-only, hidden, "not on Google",
"share by link", or "for one client" → **read `docs/architecture/security-by-obscurity.md` first.**
- This convention *publishes* content at an **unguessable URL** (random-token folder) + marks rendered
  pages `unlisted` (`visibility: unlisted` → universal `noindex,nofollow` + excluded from sitemap/RSS/
  search/collections). It is the opposite of `blocklist_tag`, which *removes* content from the build.
- **Always flag to the user:** this is security by obscurity — as safe as a Google "anyone with the
  link" share, **not** access control. Anyone who obtains the URL has permanent access.
- **Always run the pre-ship dependency scan** (in that doc) on every file that will be hosted: active
  third-party scripts/analytics/embeds leak the secret URL and defeat obscurity. Raw `.html` files are
  copied verbatim — the builder cannot add `noindex` or strip trackers for you.

## Key Commands
```bash
npm run build             # Full build (defaults to buffbaby)
npm run dev               # Dev server with hot reload + file watching
npm run dev:marbles       # Dev server for marbles site
npm run dev:buffbaby      # Dev server for buffbaby site
npm test                  # Run all tests
npm run test:watch        # Watch mode
```

## Dev Server Rule
**Stop the dev server before editing any files, then restart it after.** Never leave a dev server running in the background while making edits. Kill it first (`Ctrl+C` or `pkill -f "dev-local.js"`), make the changes, then start it again.

## Git Remotes — depends on which clone/machine

**Run `git remote -v` first. The remote layout differs by machine — do not assume the fork setup.**

- **Leon's personal MacBook** (hostname `leons-mbp.lan` — this is where Leon himself runs it): `origin` → `LSanten/bloob-haus-webapp` directly, and there is **no `upstream` remote**. Push shared work straight to `origin main`. There is no AE fork on this machine — the "AE fork clone" rules below do NOT apply here.
- **AE fork clone**: `origin` → `altron-alters/bloob-haus-webapp`, `upstream` → `LSanten/bloob-haus-webapp`. The fork workflow below applies.

How to tell which you're on: `git remote get-url origin` (`LSanten/...` = Leon's MacBook, push to origin normally; `altron-alters/...` = AE fork). Either way, **pushing to `LSanten/bloob-haus-webapp` is always safe/intended** — it is Leon's own repo. **Never** run `git push upstream main` from the AE fork clone (it would overwrite Leon's repo with AE-specific commits); from Leon's MacBook there is no `upstream` to worry about.

### AE fork clone workflow

On the AE fork clone, two remotes are set:

| Remote | Repo | Purpose |
|--------|------|---------|
| `origin` | `altron-alters/bloob-haus-webapp` | AE's fork — primary push target |
| `upstream` | `LSanten/bloob-haus-webapp` | Leon's personal repo — sync shared fixes |

**Never run `git push upstream main`** — it overwrites Leon's personal repo with AE-specific commits.

### Commit hygiene: keep shared and AE-specific changes in SEPARATE commits

**This is the rule that makes upstreaming possible.** When a piece of work touches both shared infrastructure and AE-specific files, split it into separate commits — never mix the two in one commit:

- **Shared / bloob-haus-wide** (`lib/**`, `scripts/**`, `eleventy.config.js`, `tests/**`, `themes/_base/**`) → their own commits. These are the ones eligible to cherry-pick upstream.
- **AE-specific** (`themes/alter-engineers/**`, `sites/alter-engineers.yaml`, `.github/workflows/`, generated content stubs) → separate commits. These stay on the fork forever.

If shared and AE changes land in one commit, the eventual cherry-pick becomes manual diff surgery. Separating them up front means a future shared feature (e.g. the `collection` shape) can be cherry-picked upstream in one clean batch. See `docs/implementation-plans/2026-06-17_collection-shape-unified-search.md` → "Upstreaming strategy".

### Pushing a shared fix upstream (cherry-pick workflow)

Only cherry-pick **shared pipeline commits** (scripts, lib, eleventy.config.js, tests). Never cherry-pick AE-specific commits (sites/alter-engineers.yaml, .github/workflows/, themes/alter-engineers/).

```bash
git checkout -b upstream-sync upstream/main
git cherry-pick <hash>
git push upstream upstream-sync:main
git checkout main
git branch -d upstream-sync
```

### Pulling improvements from upstream into the fork

```bash
git fetch upstream
git merge upstream/main
git push
```

Enable the ours merge driver once per clone: `git config merge.ours.driver true`

**Warning — workflow deletion bug:** `merge=ours` in `.gitattributes` protects `.github/workflows/` against conflicting *modifications* but NOT upstream *deletions*. If upstream deletes a file that exists only in the fork, the merge silently drops it. After every upstream merge, verify the AE deploy workflow is still present:

```bash
ls .github/workflows/
# Must include: deploy-alter-engineers.yml
```

If it was deleted, restore it:
```bash
git show HEAD~1:.github/workflows/deploy-alter-engineers.yml > .github/workflows/deploy-alter-engineers.yml
git add .github/workflows/deploy-alter-engineers.yml
git commit -m "chore(ci): restore AE deploy workflow deleted by upstream merge"
git push
```

## Debugging and Testing the Pipeline

### Per-site src directories
Each site gets its own generated `src-*/` directory. The subdomain from `site.url` determines the name:
- `leons.bloob.haus` → `src-leons/`
- `buffbaby.bloob.haus` → `src-buffbaby/`
- `melt.bloob.haus` → `src-melt/`

The mapping is in `scripts/utils/get-src-dir.js`. Check `ls src-*/` from the project root to see all current per-site directories.

### What to look for in `src-*/`
After running a dev build, `src-leons/` (for example) should contain:
- `favicon.png` and `apple-touch-icon.png` — generated by `generate-favicons.js`
- `.favicon-hash` — MD5 of the source image; used to skip regeneration
- `media/` — vault attachments copied at vault-relative paths
- `_includes/layouts/` and `_includes/partials/` — theme templates
- `_data/site.js` — generated site data (logo URL, feature flags, etc.)
- `assets/` — theme CSS/JS

If `favicon.png` is missing but `.favicon-hash` exists, the cache is stale — delete `.favicon-hash` and rebuild.

### Testing a single pipeline script in isolation
Run a script directly without a full dev build. Useful for debugging one step:
```bash
# Test favicon generation for marbles without running the full build
SITE_NAME=marbles node -e "
import('./scripts/utils/config-loader.js').then(async ({ loadSiteConfig }) => {
  const config = await loadSiteConfig('marbles', { contentDir: '../bloob-haus-marbles' });
  process.env.SRC_DIR = '/path/to/bloob-haus-webapp/src-leons';
  const { generateFavicons } = await import('./scripts/generate-favicons.js');
  await generateFavicons({ config });
}).catch(console.error);
"
```

The pattern: import the config loader, build the config with the real content dir, set `SRC_DIR` to the per-site src directory, then import and call the specific function.

### Checking running dev servers
```bash
lsof -i :8080 -i :8082 -i :8083   # Check which ports are in use
pkill -f "eleventy --serve"         # Kill all Eleventy instances
pkill -f "dev-local.js"             # Kill dev orchestrators
```

### Useful one-off checks
```bash
# Does a specific file exist after a build?
ls src-leons/favicon.png src-leons/.favicon-hash

# What logo/media files exist in a site's src?
find src-leons/media -name "*.png" | grep -v optimized | head -20

# What does the generated site data say about the logo URL?
node -e "import('./src-leons/_data/site.js').then(m => console.log(m.default.logo))"

# Which ports are used by which process?
lsof -i :8080
```

### Three-tier test strategy (from DECISIONS.md)
1. `npm test` — pure unit tests, no build needed, fastest feedback
2. `node -e "..."` isolated script invocation — test one pipeline step against real vault data without starting Eleventy
3. `npm run dev:marbles` full build — needed for end-to-end verification (template rendering, passthrough copies, Eleventy transforms)
