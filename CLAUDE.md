# Bloob Haus — Development Guide

This file is read automatically by Claude Code at session start. It contains development rules and practices.

## What this repo is, and what it belongs to
This is the **website builder**: it turns a folder of markdown into a site. Leon and Odalys make their sites with it and
will keep doing so; who else it will be for, and for what, is still open. It is also the **one home of all drawing code**
for visualizers, and of what a shape *is*. Bloob Haus as a whole is bigger, and part of it is private.

- **This repo is public.** Nothing from the private repos, from calls or from anyone's notes goes in here: not in docs,
  commits, pull requests or examples.
- **On the team?** The map of the whole project is `docs/whole-project.md` in `LSanten/bloob-haus-cloud`: what lives where
  and what to read before a design decision. If it isn't loaded already, look for it at `../bloob-haus-cloud/`. Not there?
  Say so in one line, offer `gh repo clone LSanten/bloob-haus-cloud`, or read just that page:
  `gh api -H "Accept: application/vnd.github.raw" repos/LSanten/bloob-haus-cloud/contents/docs/whole-project.md`
- **Not on the team, or no access?** Everything you need to build a site or a visualizer is in this repo. Where a document
  points to a place you can't open, go on without it, and say what you couldn't check.
- **Paths that start with `../`** are other repos, expected beside this one. Computers differ, so look before you rely on
  one, and never guess what a missing file says.

## Read these first

**At the start of a session, exactly two files:**

- **`docs/next-steps.md`** — what's active, what's next, what's blocked. A set of *pointers into the
  implementation plans*, not a task tracker; there is nothing to check off.
- **`docs/CLAUDE_CONTEXT.md`** — architecture orientation, if you aren't already familiar.

**Before the kind of work it names, each of these. They are not optional when they apply:**

1. **THE SHAPE TRINITY — read ALL THREE, ALWAYS, before ANY shape work.**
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
2. **`docs/architecture/themes.md`** — before touching `themes/` or CSS tokens. Contains the **required CSS token contract** — every theme's `main.css` must declare `--accent-color`, `--bg-color`, `--text-color`, `--border-color`, `--card-bg`, `--font-body`, `--font-heading`, and `--pagefind-ui-*` so all shared visualizers pick up the right colors. Missing tokens = visualizers fall back to warm-kitchen defaults silently.
3. **`docs/architecture/ui-principles.md`** — before designing or changing **anything a person sees or
   touches**: a visualizer's look or behaviour, a theme, a page, a dialog, the editor, a standalone
   page in a vault. It holds Leon's interface principles, each marked firm, default, soft or open.
   A *default* may be broken on purpose, said out loud; never by accident.
4. **`docs/architecture/settings-registry.md`** — before adding any new per-page frontmatter or site-wide setting to any theme. This is the authoritative list of all settings across all themes (universal vs theme-specific).
5. **`docs/architecture/security-by-obscurity.md`** — **READ THIS** before doing or advising on *anything* that makes content "private", "unlisted", "client-only", "hidden", "not on Google", "share by link", or "just for one client". It defines the obscured-path + `unlisted` convention, the mandatory user-facing flag (this is security by obscurity — as safe as a Google "anyone with the link" share, **not** access control), and the **mandatory pre-ship dependency scan** an AI must run on every file that will be hosted.

**On demand, when the work calls for it:**

| File | Read it when |
|---|---|
| `docs/TECH-DEBT.md` | You're **choosing** what to work on, or changing something a row names. It's a reminder list, not a ledger — every row carries a *How to check*. **Run it before planning any work against a row**, and delete the row when it's fixed |
| `docs/settings-backlog.md` | Settings work: what isn't built yet, shared with `../bloob-haus-cloud` (account settings, the one-setting-several-doors rule) |
| `docs/CHANGELOG.md` | You need history on a specific piece of work |
| `docs/implementation-plans/ROADMAP.md` | You need the long arc / phase shape. Changes a few times a year |
| `docs/architecture/` | You're making an architectural change (and see the SHAPE TRINITY rule above) |
| `docs/implementation-plans/IDEAS.md` | You're looking for parked ideas, or parking one |

## Two parts of this repo have another half elsewhere
The rule for each comes up by itself when you open its files. Read it before you change them:
- **URLs, slugs, dates in filenames, the settings reader, frontmatter conventions** are written a second time in the
  Obsidian plugin: `.claude/rules/obsidian-plugin.md`. Change both, or copied links break.
- **Drawing code** (`lib/visualizers/`) is copied into the letters app: `.claude/rules/drawing-code.md`.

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

## End of a session
Run `/close-session`. It holds the whole checklist: tests, changelog, decisions, tech debt, settings, docs, and
what is uncommitted in the sibling repos.

## Code Quality Rules
- Run `npx depcheck` before adding dependencies — keep the tree lean
- When fixing a bug: write a regression test FIRST, then fix
- Co-located tests: visualizers and modular packages carry their own `.test.js`
- Central tests: pipeline utilities go in `tests/`
- Never hardcode site-specific values in shared infrastructure (`eleventy.config.js`, `scripts/`)
- Feature flags: check `siteConfig.features.X` before enabling per-site behavior

## Documentation Rules
- **Sign what you write** (Leon, 2026-12-25). A new document says at the top who wrote it and when, by GitHub name:
  `By LSanten, 2026-12-25`, or `By Claude for LSanten, 2026-12-25` when Claude wrote it. Adding to someone else's document?
  Sign your part, right where it is. `gh api user --jq .login` says whose computer this is; if it doesn't answer, ask.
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
All in `package.json`. Two defaults to know: `npm run build` builds buffbaby, `npm run dev` serves marbles.

## Dev Server Rule
**Stop the dev server before editing any files, then restart it after.** Never leave a dev server running in the background while making edits. Kill it first (`Ctrl+C` or `pkill -f "dev-local.js"`), make the changes, then start it again.

## Git Remotes: check which clone this is

Run `git remote get-url origin` first.

- **`LSanten/bloob-haus-webapp`** (the main repo, no `upstream`): `main` takes pull requests only, a GitHub rule.
  Work on a branch and open a pull request.
- **Anything else is a fork** (`altron-alters/...` is Alter Engineers'). Use the `working-on-a-fork` skill before
  you commit, sync or push. These hold always:
  - **Never run `git push upstream main`.** It would overwrite Leon's repo with the fork's own commits.
  - **Never cherry-pick fork-only commits upstream.**
  - **Shared and fork-only changes go in SEPARATE commits.** Shared: `lib/**`, `scripts/**`, `eleventy.config.js`,
    `tests/**`, `themes/_base/**`. Fork-only: the fork's own theme and site file (`themes/alter-engineers/**`,
    `sites/alter-engineers.yaml`), `.github/workflows/`, generated content stubs.

## Debugging the build
Use the `debug-site-build` skill: what `src-*/` should hold after a build, how to run one pipeline script alone,
how to find stray dev servers, and which of the three test levels to use.
