# Next Steps

**This is the one file to read at the start of a session.** It is a set of *pointers* into the
implementation plans, not a task tracker — **there is nothing here to check off.** The plans hold
the actual work; this holds the links and says which ones currently matter. If an item is done, it
gets deleted from here, not ticked.

Everything else is reference you consult on demand: `docs/CHANGELOG.md` for history,
`docs/TECH-DEBT.md` when choosing what to work on, `docs/implementation-plans/ROADMAP.md` for the
long arc.

**Last updated:** 2026-12-24

---

## Immediate Next Steps

**A visualizer inventory table (ontology / shapes).** 25 visualizers exist in `lib/visualizers/` and
nothing lists them with their *type*. Leon, 2026-09-20: the docs "should probably start to make a
list of all visualizers and their types some time soon (I guess a table)." One table, in
`shapes.md` (mechanism) and referenced from `ontology.md` (concept), with at minimum: name, **leaf
or container**, scope it works at (inline `:::` / file / both), and whether it has a builder face.
The value is not the list — it is that filling in the "container" column will show, concretely, how
much of the unbuilt heart is still unbuilt. Current best guess: `garden`, `collection`,
`folder-preview` and `fridge-magnets` are the only ones near container behaviour.


**`.md` page templates — pattern established 2026-07-28, tags + folder-index migrated.** Builder-owned page templates are `.md` files that compose shapes, overridden per theme by basename (`pages/`) or filename (`templates/`). See DECISIONS 2026-07-28. Remaining:

1. **Folder indexes for folders that DO have an author `_index.md`** are untouched by all of this, by design. Only the fallback was templated. No action unless that changes.

**`_utils/` becomes a platform API when user-authored shapes ship.** A shape importing `_utils/` is no longer "a folder you can zip, share, fork" (`shapes.md`), which the marketplace direction depends on. Decide before the folder grows past a handful of modules: either the runtime provides it under a stable import specifier, or third-party shapes may not use it. Cheap now at 2 modules. See DECISIONS 2026-08-16.

**Shape architecture — decisions/work queued (see CHANGELOG S67):**
2. **Make `collection`'s `folder=` matching case-insensitive** — `graph.json`'s `section` is slugified, so `folder=Resources` renders empty *silently*. The generated template now passes `slugifyPath()` output so it can't hit this, but a hand-authored fence still can. **This trap has bitten three times.**
3. **Same layout fallback everywhere except the theme-owned root homepage** (`dir === "."`). Root must stay `base.njk` or marbles' homepage gets a narrow column and an `<h1>index</h1>`.
4. **DECIDE: CSS containment mechanism** — cascade layers vs `@scope` donut, **explainer + recommendation written up** in `docs/superpowers/specs/2026-07-27-collection-pure-renderer-design.md` → "OPEN follow-on decision" (covers what a cascade layer is, the unlayered-wins trap, and the `@scope` donut). Recommendation is `@scope` + a shared `.bloob-shape-root` marker. Currently convention + `tests/shape-nesting.test.js`.
5. **Retrofit shapes to the pure-renderer standard** (TECH-DEBT #40) — `folder-preview` first; it's collection's twin and the source of the `fp-*` collisions.

**Local thread — melt.** S70 cleared Leon's whole 2026-07-28 dev-notes batch (see the changelog, S70).
Two things it left open:

7. **DECIDE: is the date pill a theme standard or a shape concern?** (TECH-DEBT #45) marbles-pouch's
   `.marble-date` is a second implementation and did not get S70's glass treatment. Cheap either way;
   the cost of leaving it is that the next "make the date pill X" request silently hits one theme.
8. **Composite shapes — the real gap Leon named in S70.** Declaring `bloob-shape: article` already
   pulls in child shapes (share bar, comments, visitor count, and the folder-index template's nested
   `collection`), so "shapes inside shapes" *works* — but composition is hand-written Nunjucks inside
   `layout.njk`, so **a shape cannot declare what it contains**. Consequences: the future standalone
   playground can't render a composite (composition lives in a template only Eleventy understands),
   per-page detection has to inspect rendered output to discover what's on a page, and a theme can't
   swap one child without forking the layout. This is the documented-but-unbuilt **container shape**
   (`ontology.md` → leaf vs container). Start from a brainstorm, not a refactor.

**Cloud backend:** live, in its own repo with its own worklist (`../bloob-haus-cloud/docs/BACKLOG.md`).

**Alter Engineers site, carried over from `CLAUDE_CONTEXT.md` on 2026-12-24.** Written by July 2026 and not checked
since, so check each one before working on it, and delete it if it's done:

- Hero floating arrows: `folder-preview/browser.js` adds `.swiper-button-prev/.swiper-button-next` to nav elements;
  Swiper positions them absolutely and they escape to the edges. Use own classes, styled in `folder-preview/styles.css`.
- Musings scroll passthrough: `releaseOnEdges: true` in the mousewheel config of `quotes-stack/browser.js`.
- "Our solutions" text is too heavy: the `.image-text p` selector in the theme's `main.css`.
- Rename musings to quotes-stack: folder and manifest trigger; keep CSS class names and IDs (`theme.min.js` uses them).
- Images for the project `.md` files, so `card-preview` shows photos.
- Deploy pipeline: GitHub Actions and Cloudflare Pages for alter-engineers.
- `homepage.njk` comments: all sections come from content now.

**From the July vault work, not confirmed done:** the FastComments tenant and its domain allowlist.

## Not started / still open

- 🚧 **The Letter — decision inventory, NOTHING DECIDED YET.**
  [`docs/superpowers/specs/2026-08-16-letter-decisions-WIP-nothing-decided.md`](superpowers/specs/2026-08-16-letter-decisions-WIP-nothing-decided.md)
  A thinking document, not a spec: **56 items · 24 carry a suggested direction · 0 actually decided.**
  Four groups — the world Whitney draws (`W`), the flows a person moves through (`F`), the technical
  spine (`S`), and what stays open on purpose (`Q`). *(Stale since 2026-09-20: the `letter` shape was
  built in the post office, and since 2026-11-16 its drawing code lives here in
  `lib/visualizers/letter/`; see its row in `architecture/shapes.md`. The inventory below predates
  both.)* None of the inventory is on the roadmap. **Listed here so it's findable, not because it's active.**
  Two items connect to work already in this file: `S-07` (engine extraction / container shapes) is the
  same thing as the composite-shapes item above, and `S-04` (does the recipient need an account?) is the
  fork that decides how much of the Phase-3 backend the letter actually needs.
  *Suggested entry point:* pick `Q-01` (who gets the first letter), lock `W-03` + `W-10`, and tear a grey
  rectangle on a phone before anyone draws anything.

- **Retrofit remaining content-generating shapes to the pure-renderer standard** (TECH-DEBT #40) — `folder-preview`, `circular-nav`, `fridge-magnets`, `tags`, `graph` build markup in `browser.js`, so crawlers see nothing and the future playground can't render them. Convert each when next touched; don't retrofit speculatively.
- **#41 reverse direction unverified** — whether `folder-preview` depends on anything in `collection.css`. AE is the likeliest site to expose it (uses both shapes); extend `tests/css-independence.test.js` when folder-preview is retrofitted.
- **Per-page visualizer loading is OFF for alter-engineers only.** buffbaby was enabled 2026-07-28 (S68) — audit clean (7/7 signatures safe across 193 pages), pages went to 9–12 assets, `checkbox-tracker` verified present on every page that renders a checkbox via its `detect.always`. AE still needs `node scripts/audit-visualizer-detection.js --src=src-alter-engineers` on the work machine before flipping.
- Canonical `schema.md` template + AI/MCP schema URLs (TECH-DEBT #36) — Phase 2, high-leverage.
- Vault-local `_bloob-shapes/` folder pipeline scanning (TECH-DEBT #37).
- Marketplace safety hardening / build-time-code sandboxing (TECH-DEBT #35) + pre-launch ToS/DSA (TECH-DEBT #38) — future.
- Standing Phase-3 open questions: mount_path #16 / multi-repo rooms, note IDs, API-key auth details, `bloob.haus` homepage.
- **SEO discoverability for public sites (future)** — right now a new subdomain (e.g. `leons.bloob.haus`) has no inbound links anywhere Google crawls, so it never gets discovered/indexed. Sitemaps exist since 2026-10-24, but only for sites set to `features.show_in_search: yes` (see `docs/settings-backlog.md` SET5 for the cross-site sitemap index). **Before starting:** review this repo's current `_bloob-settings.md` sitemap/robots/`visibility` (unlisted/private) mechanism *and* `bloob-haus-cloud`'s Phase-3 KV-based public/private routing for `/m/[slug]` — two possibly-overlapping visibility systems that need reconciling, not two competing ones.
  - **Important constraint: "public" (URL accessible) ≠ "SEO-discoverable" (listed + actively pushed to Google) — these must stay two separate toggles, not one.** The existing per-page `visibility: unlisted` frontmatter already proves users want this distinction (URL works, but hidden from RSS/search/Google) — some users will want their site/page reachable but NOT searchable. Whatever ships (directory listing, auto-submit) needs its own explicit opt-in per user/site, defaulting to *off* (or inheriting the page's existing `unlisted`/`private` semantics), not "public site" auto-implying "submit to Google."
  - Two pieces once that's settled:
    1. A directory/index page on `bloob.haus` itself linking out to *opted-in* public user subdomains, so Googlebot has a crawl path in — could double as the `bloob.haus` homepage item above.
    2. Investigate auto-submitting a user's URL to Google (Search Console / Indexing API) the moment they opt in to SEO discovery, instead of waiting on passive crawl discovery. A domain-level Search Console verification (DNS TXT record at the `bloob.haus` apex, same mechanic as DMARC) would cover all current/future subdomains under one verification rather than per-user setup.
