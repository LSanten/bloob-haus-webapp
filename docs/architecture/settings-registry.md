# Settings & Capabilities Registry

**Purpose:** Authoritative developer reference for all settings and capabilities in Bloob Haus — both universal (all themes must implement) and theme-specific. When adding a new setting or wiring in a shared capability, document it here.

**Two kinds of entries:**
- **Settings** — frontmatter or `_bloob-settings.md` flags that control behavior (e.g. `hide_nav`)
- **Capabilities** — features built into the shared pipeline that every theme must wire in (e.g. PhotoSwipe image zoom). These are not optional — a theme that skips them is incomplete.

**User-facing settings** live in `_bloob-settings.md` in each content repo. This file is the *developer* reference: what exists, what scope it has, which themes implement it, and HOW to wire it into a new theme.

**The rule (Leon, 2026-12-08; `CLAUDE.md` → Development Principles, rule 6):** anything a site owner
might want to change must be settable from the content repo, `_bloob-settings.md` for the whole site
and frontmatter for one page. A theme or `sites/*.yaml` may give the default; the content repo wins.
Before adding a setting, look here for one that already does the job (a page drops its frame with
`hide_nav` / `hide_footer`, not a new word).

**Not built yet:** `docs/settings-backlog.md` (shared with `../bloob-haus-cloud`).

**Last Updated:** 2026-11-14

---

## Universal Settings (All Themes)

These settings work identically across every theme. They are part of the Bloob Haus theme contract.

### Per-Page Frontmatter

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `hide_nav` | bool | `false` | Hide the site navigation bar on this page |
| `hide_footer` | bool | `false` | Hide the site footer on this page |
| `body_class` | string | — | Extra CSS class(es) added to `<body>` |
| `background_image` | wikilink | site-wide `background_image` | Per-page override of the site background photo, e.g. `background_image: "[[photo.jpg]]"`. Resolved by `scripts/generate-background.js` → `site.backgroundImages`; the theme's `base.njk` picks the page value and falls back to the sitewide one. Requires a theme with a background-image system (melt today). |
| `layout` | string | shape layout, or `layouts/page.njk` | Override Eleventy layout explicitly (rarely needed — prefer `bloob-shape`) |
| `bloob-shape` | string | — | **Primary identity + rendering key.** Names the page's shape and drives (a) layout selection, (b) `renderFilescope()` body rendering (`lib/visualizers/[name]/index.js`), and (c) identity — banner image/text, graph icon, display name — looked up in `_bloob-shapes.md`. Identity resolves via `resolveIdentityKey` (precedence below). Shape config goes in a `::: settings` block in the body, not frontmatter. See `docs/architecture/shapes.md` + `visualizers.md`. |
| `bloob-type` | string | — | **Legacy identity alias** for `bloob-shape` (older vaults; registry `_bloob-types.md`). Still accepted, and **wins for identity when explicitly set** — precedence `bloob-type` > `bloob-object` > `bloob-shape` — so a page may render as one shape while identifying as another. New content should use `bloob-shape:`. |
| `bloob-object` | string | — | Oldest legacy identity alias (registry `_bloob-objects.md`). Same precedence rules as `bloob-type`. New content should use `bloob-shape:`. |
| `description` | string | — | Page-level SEO description for `<meta name="description">` and OG tags. When absent, the build writes an automatic `seo_description` (subtitle + first prose, ~155 characters; `scripts/utils/seo-description.js`) and the head uses that, then `site.description`. Only set when the page deserves a distinct description. |
| `seo_description` | string (build-generated) | — | Not authored. Written by the preprocessor on every page; read only by `_base/partials/seo-meta.njk` for the meta, `og:` and `twitter:` descriptions. Never copied into `description`, which melt and warm-kitchen render on the page. |
| `author` | string | — | Attribution name rendered as "By [author]" below the page title. |
| `date_created` | string | — | Creation date (`YYYY-MM-DD`). Available to every theme via the data cascade; rendered as a pill only where a theme wires it up. Written by the bloob-haus Obsidian plugin. |
| `date_updated` | list of strings | — | Chronological list of significant-edit dates (`YYYY-MM-DD`). Appended by the Obsidian plugin. Available to every theme; the shared `dateFormat` filter accepts the array and formats the most recent entry (`{{ date_updated \| dateFormat }}`). Rendered only where a theme opts in. |
| `unlisted_folders` (site, `_bloob-settings.md`) | list | `[]` | Folders (vault-relative, e.g. `[clients]`) whose pages are **always** unlisted, whatever their own YAML says (even `public`): `_bloob_unlisted`, so noindex, no sitemap/search/RSS/graph/post-card entry, no third-party snippets. The folder gets no auto-generated index page (`/clients/` answers 404). Raw files in it (HTML, PDFs, images) get an `X-Robots-Tag: noindex, nofollow` `_headers` rule at build (`addFolderNoindexHeaders`, build-site step 7.1). A listed folder missing from the vault prints a build warning. Rule: `isPageUnlisted` in `scripts/utils/unlisted-folders.js`. Vault wins over `sites/*.yaml`. Added 2026-10-29. |
| `visibility` | string | — | Per-page visibility shorthand. `private` = excluded from build entirely. `unlisted` = built but hidden from all indexes (RSS, search, sitemap, noindex). Works in any `publish_mode`. Sets `_bloob_unlisted: true` internally. |
| `website_status` | string | depends on `publish_by_default` | Used when `publish_mode: status_field`. `draft` = excluded from build. `unlisted` = built, hidden from all indexes. `archived` = built, Google-indexable, hidden from listings. `public` = fully published. Absent field = excluded if `publish_by_default: false`, treated as public if `true` (default). |
| `transclusion_indicators` | bool | `true` (or site-wide default) | When `false`, `![[embeds]]` are inlined seamlessly with no wrapper div. When `true`, embeds are wrapped in `<div class="transclusion-embed">` so themes can add a visual indicator. Overrides `features.transclusion_indicators` from `_bloob-settings.md`. |
| `comments` | bool | `true` | When `false`, suppresses the comment embed (`fast-comments-embed` fence) on this page. No effect unless the site has a `fast-comments-embed` snippet. |
| `visitor_count` | bool | site-wide `show_visitor_count` | Per-page override for the GoatCounter visitor count, in **both** directions: `false` hides it on a page whose site shows it, `true` shows it on a site that is otherwise off. Cannot conjure a counter — the site still needs a `goat-counter-tracking` snippet, **and** "Allow using the visitor counter" must be enabled in the GoatCounter site's own settings (it defaults to off; without it the endpoint answers 403 and the widget stays hidden). Guarded by `tests/visitor-count-partial.test.js`. |
| `license` | string | site-wide `license` | This note's own license, overriding the site's (see "License" below). `license: none` takes the license away on this page: no line, no link, nothing in the JSON-LD. Written the same ways as the site-wide value. Resolved by the `pageLicense` filter (`eleventy.config.js`, `scripts/utils/license.js`); an unrecognised value warns once per spelling at build. Added 2026-11-14. |
| `bloob-page-id` | string | derived from URL | Override the canonical page ID (lowercased). Primary use: after moving/renaming a note, set this to its **old** ID so the FastComments thread stays attached. See `docs/architecture/urls-and-ids.md`. |

#### Optional display fields (not in standard YAML, no UI prompt)

| Field | Description |
|-------|-------------|
| `byline` | Freeform attribution string displayed as-is below the title — use when you need full control over the attribution line (e.g. "In collaboration with X and Y"). Takes precedence over `author` if both are set. No "By" prefix is added. |

#### Tag-based visibility (no frontmatter key required)

These tags are reserved and always handled by the pipeline, regardless of `publish_mode`:

| Tag | Effect |
|-----|--------|
| `#private` | File removed from build entirely — same as `visibility: private` |
| `#unlisted` | File built but hidden from all indexes — same as `visibility: unlisted` |

Tags can be in frontmatter (`tags: [private]`) or inline in the body (`#private`).

#### Preprocessor-injected fields (set automatically — do not set in content files)

| Field | Type | Set by | Description |
|-------|------|--------|-------------|
| `_bloob_unlisted` | bool | `preprocess-content.js` | `true` when the page has `visibility: unlisted`, `website_status: unlisted`, or the `#unlisted` tag. Read by `eleventyComputed.js`, layouts, and `head.njk` — do not set manually. |
| `is_folder` | bool | `preprocess-content.js` | `true` on folder index files (`resources/index.md`). Used by `page.njk` to emit a trailing `/` on the `ID:` body search span so search results show `resources/` not `resources`. |
| `slug` | string | `preprocess-content.js` | URL slug derived from filename. For folder index files, set to the parent folder name (not "index"). |
| `slug_spaced` | string | `preprocess-content.js` | Space-separated version of the slug (e.g. `"contact us"` for `contact-us`). Emitted as a separate hidden span so multi-word queries like "contact us" still match the slug. |

#### Visibility — Status Matrix

`_bloob_unlisted: true` is set by the pipeline whenever any of these are present: `visibility: unlisted`, `website_status: unlisted`, or tag `#unlisted`. `draft` exclusion still requires `publish_mode: status_field`.

| Declaration | Built | Direct URL | Google-indexable | RSS | Internal search (pagefind) | Collections (tags, recents) | `graph.json` |
|---|---|---|---|---|---|---|---|
| `visibility: private` or `#private` | No | No | — | No | No | No | No |
| `website_status: draft` (status_field mode only) | No | No | — | No | No | No | No |
| `visibility: unlisted` / `#unlisted` / `website_status: unlisted` | Yes | Yes | No (`noindex`) | No | No | No | No |
| `website_status: archived` | Yes | Yes | Yes | Yes | No | No | Yes |
| `public` (default) | Yes | Yes | Yes | Yes | Yes | Yes | Yes |

**Unlisted wiring — what's automatic vs per-theme:**
| Concern | Mechanism | Automatic? |
|---------|-----------|------------|
| Excluded from RSS | `eleventyExcludeFromCollections: true` via `eleventyComputed.js` | ✓ Universal |
| `noindex` meta | `_base/partials/robots-meta.njk` checks `_bloob_unlisted`; every theme head reaches it through `_base/partials/seo-meta.njk` (tested) | ✓ Universal |
| No third-party code | `_base/partials/site-snippets-head.njk`, `site-snippets-footer.njk`, `comments.njk`, `visitor-count.njk` render nothing when `_bloob_unlisted` (tested; a scan test keeps themes from reading snippets elsewhere) | ✓ Universal |
| SEO head tags | `_base/partials/seo-meta.njk`: title, description, canonical, robots, Open Graph, Twitter. Theme heads set `seo_title_sep` (melt `" · "`) and `seo_home_uses_page_title` (melt, alter-engineers: the homepage's own `title:` becomes its tab title; off elsewhere) before including it | ✓ Universal |
| Excluded from pagefind | Layout must check `_bloob_unlisted` and swap `data-pagefind-body` → `data-pagefind-ignore` | Per-theme obligation |
| Excluded from sitemap | `_base/pages/sitemap.njk` filters `_bloob_unlisted` entries; themes may not ship their own (tested) | ✓ Universal |

**Theme implementation status:**
| Theme | noindex | pagefind-ignore | sitemap filter |
|-------|---------|-----------------|----------------|
| `alter-engineers` | ✓ | ✓ | ✓ |
| `marbles-pouch` | ✓ | ✓ | ✓ (base) |
| `warm-kitchen` | ✓ | ✓ | ✓ (base) |
| `melt` | ✓ (since 2026-10-25; its head had no unlisted check before) | ✓ | ✓ (base) |

> **Hosting unlisted/client-facing content at an unguessable URL** (security by obscurity, raw HTML
> passthrough files, third-party-dependency leak vectors): see
> [security-by-obscurity.md](security-by-obscurity.md). Note that `unlisted` only protects rendered
> `.md`/`.njk` pages — raw `.html` files are passthrough-copied and rely on the obscured path alone.

### Site-Wide (top-level keys in `_bloob-settings.md`)

#### URL Contract (`url:` block)

The single source of truth for how URLs are built. Consolidates settings that were previously
split between `_bloob-settings.md` and `sites/*.yaml`. Full spec: **`docs/architecture/urls-and-ids.md`**.

```yaml
url:
  base: https://leons.bloob.haus   # subdomain or custom domain
  case: preserve                   # preserve | lower
  date_prefix: keep                # keep | strip   (none = old name for strip)
  date_redirect: true              # the other form of a dated URL forwards to the real one
  mount_path: ""                   # optional subpath, e.g. "marbles"
```

| Key | Values | Maps to | Description |
|-----|--------|---------|-------------|
| `url.base` | full URL | `site.url` | Site origin. |
| `url.case` | `preserve` / `lower` | `permalinks.strategy` | `lower`→slugify (lowercase), `preserve`→preserve-case. |
| `url.date_prefix` | `keep` / `strip` (default) / `none` | `features.date_from_filename` (keep) / `date_prefix_slugs` (strip) | A date at the start of a filename (`2026-06-24-my-post` or `2026-06-24 My Post`): `keep` = stays in the URL, `strip` = removed. `none` = legacy name for `strip` (since 2026-11-10; Eleventy always stripped it). The filename date fills a missing `date_created` in every mode — universal, not a setting. Read back through `resolveDatePrefixMode()` (`scripts/utils/date-prefix.js`). |
| `url.date_redirect` | `true` (default) / `false` | `features.date_redirects` | The other form of every dated URL (undated when `keep`, dated when `strip`) gets a 301 to the real one in Cloudflare's `_redirects` (`scripts/utils/date-redirects.js`, written after Eleventy by build-site step 7.2 and `dev-local --build`). Skipped when the alias is another page's URL, when the page sets its own `permalink`, or when two dated notes share one alias. Added 2026-11-10. |
| `url.mount_path` | string | `mount_path` | Mount site under a subpath. Empty = root. |

Legacy flat keys (`permalink_strategy`, and `sites/*.yaml` values) still work; the `url:` block
wins when present. The derived **canonical page ID** = lowercased `host + path` — used as the
FastComments `urlId` and exposed as `<meta name="bloob-page-id">`. See the contract doc.

#### License (`license:`)

What others may do with the site's writing. One value, two doors: `license:` in `_bloob-settings.md`
or `site.license` in `sites/*.yaml` (the vault wins, `license: none` included). A note's own
`license:` frontmatter overrides it for that page (see Per-Page Frontmatter).

```yaml
license: CC BY-NC-SA 4.0
```

| Written as | Becomes |
|------------|---------|
| `CC BY-NC-SA 4.0`, `CC-BY-NC-SA-4.0` (SPDX), `cc by-nc-sa 4.0`, `CC BY NC SA 4.0`, `Attribution-NonCommercial-ShareAlike 4.0 International`, the deed URL | **CC BY-NC-SA 4.0** → `https://creativecommons.org/licenses/by-nc-sa/4.0/`. All six CC licenses (BY, BY-SA, BY-ND, BY-NC, BY-NC-SA, BY-NC-ND), versions 2.0, 2.5, 3.0, 4.0. No version written = 4.0. |
| `CC0`, `CC0 1.0`, `CC0-1.0`, `CC0 1.0 Universal` | **CC0 1.0** → `https://creativecommons.org/publicdomain/zero/1.0/` |
| anything else (`All rights reserved`, `MIT`, a typo) | shown as written, with no link, and a build warning (`[assemble]` for the site's, `[license]` for a note's) |
| `none` (or empty) | no license |

Parsed by `scripts/utils/license.js` (`parseLicense`, `pageLicense`). The site's value is parsed once
into `site.license` (`{ name, url, known }`) by `assemble-src.js`.

Where it shows, on every page that has one:

| For | What | Where |
|-----|------|-------|
| People | One quiet line, "Shared under CC BY-NC-SA 4.0" linking to the deed ("License: …" with no link when unrecognised). No em dashes. | `_base/partials/license-line.njk`, included by each theme's footer; `.license-line` in `_base/assets/css/base.css` |
| Machines | `<link rel="license" href="…">` (only when there is a URL) | `_base/partials/seo-meta.njk` |
| Machines | `license` on the page's `WebPage` node, in the page's one JSON-LD block (merged with the `structured-data` fence into one `@graph`, never a second block). An unrecognised license is a named `CreativeWork`. Not on unlisted pages. | `_base/partials/structured-data.njk`, `scripts/utils/structured-data.js` |

**Theme implementation status:**
| Theme | footer line | head (`seo-meta`) | JSON-LD |
|-------|-------------|-------------------|---------|
| `bloob-haus-26` | ✓ | ✓ | ✓ |
| `marbles-pouch` | ✓ | ✓ | ✓ |
| `melt` | ✓ | ✓ | ✓ |
| `warm-kitchen` | ✓ | ✓ (`_base` head) | ✓ |
| `alter-engineers` | ✗ (the client's own footer) | ✗ (its head doesn't use `seo-meta` here) | ✓ (through `site-snippets-head.njk`) |

Before 2026-11-14 the bloob-haus-26 and marbles-pouch footers printed "CC BY-NC-SA 4.0" whenever
`footer_text` was empty: a license the site owner never chose. That fallback is gone; a license
comes only from this setting. Leon's leons site: `license: CC BY-NC-SA 4.0`, what the old
leonsanten.info marbles carried ("License for all original work").

#### What AIs may do (`ai:`)

Three switches, written to the site's `robots.txt` (SET7, Leon 2026-11-01). Every site gets a
`robots.txt`, with or without a sitemap.

| Switch | Default | Means | Agents (from each company's docs) |
|--------|---------|-------|-----------------------------------|
| `read_links` | `yes` | an AI opens a page because someone asked it about that page | ChatGPT-User, Claude-User, Perplexity-User, Meta-ExternalFetcher, Amzn-User, MistralAI-User, ExaUser, ElevenlabsBot |
| `search` | `yes` | AI search indexes pages so its answers can find and cite them | OAI-SearchBot, Claude-SearchBot, PerplexityBot, Meta-WebIndexer, Amzn-SearchBot, MistralAI-Index, DuckAssistBot, ExaSearchBot (+ -Images) |
| `train` | `no` | pages may be collected to train AI models | GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, CCBot, Meta-ExternalAgent, Amazonbot, MistralAI-Training, ElevenlabsCrawler, Reflectionbot, Bytespider |

The list lives in one data file, **`scripts/utils/ai-agents.yaml`**, each entry with the doc it comes
from. Add an agent there (a test checks every entry has a company and a source, and that none is
listed twice).

How to write it. One line, any order, only what differs from the default:

```yaml
ai: read_links:yes, search:yes, train:no
```

**No space after the colons** on one line: YAML reads `ai: train: no` as broken and fails the whole
file. So the nested form works too:

```yaml
ai:
  train: no
```

and the settings reader repairs that one broken line rather than lose every setting in the file
(`parseSettingsText` in `bloob-settings-reader.js`, with a warning). `ai: no` turns all three off,
`ai: yes` all three on. Values: yes/no, true/false, on/off. Settable in `sites/*.yaml` (`ai:`) or
`_bloob-settings.md`; each door only overrides the switches it writes, and the vault wins. Parsed by
`scripts/utils/ai-access.js` into `site.ai`; `themes/_base/pages/robots.njk` writes it with the
`robotsTxt` shortcode.

What the robots.txt looks like (defaults): `User-agent: *` / `Allow: /` for everyone else, then one
group per switch naming its agents with `Allow: /` or `Disallow: /` and a comment saying the
switch's value, then `Sitemap:` when `features.show_in_search: yes`. On a `show_in_search: no` site
it is still `Allow: /`: a crawler has to fetch a page to see its `noindex`.

**Said plainly:**
- **robots.txt is a request the big companies honour, not a lock.** Several user-initiated fetchers
  say they may not follow it (ChatGPT-User, Perplexity-User, Meta-ExternalFetcher, Amzn-User); Google's
  user-triggered fetchers ignore it entirely and have no token. Only a login keeps a page from an AI.
- **Scrapers that ignore robots.txt are stopped only at Cloudflare**, by a WAF rule on the zone,
  which is outside the builder. bloob.haus has one (Bytespider, HeadlessChrome, curl, l9scan,
  Reflectionbot, empty user agents).
- **Link previews are never blocked.** `facebookexternalhit` draws the preview when a page is shared
  on Facebook, Instagram or Messenger, so it is in no group, whatever the switches say ("left alone"
  in the data file). Blocking Meta's AI means Meta-ExternalAgent (train), Meta-WebIndexer (search)
  and Meta-ExternalFetcher (read_links).
- **`train: no` also keeps the site out of Gemini's grounding**: Google-Extended covers Gemini
  training and Gemini answers that cite the web. Google Search and its AI Overviews come through
  Googlebot and are not touched.
- SEO scrapers (SemrushBot, AhrefsBot, DotBot, MJ12bot) are not AI and have no switch (parked,
  `docs/implementation-plans/DECISIONS.md` 2026-11-14).

#### Logo & Favicon

| Key | Type | Description |
|-----|------|-------------|
| `logo` | string | Site logo — used in nav and as favicon source if `favicon` is not set. A markdown-link label (`[alt text](file.png)`) becomes `site.logoAlt` — themes render it as the logo's alt attribute |
| `favicon` | string | Favicon source image — takes priority over `logo` for favicon generation. Generates `favicon.png` (64×64) and `apple-touch-icon.png` (310×310) |
| `background_image` | string | Optional site background image. Resolved like `logo` (wiki-link/md-link/path), resized to 1920px webp (`scripts/generate-background.js`, hash-cached) → `site.backgroundImage`. Themes decide whether/how to render it — `melt` shows it as a fixed full-bleed layer |

Both fields accept the same value formats:
- `"[[filename.png]]"` — wiki-link (resolves to `/media/filename.png`)
- `"[](media/filename.png)"` or `"[label](path/to/file.png)"` — markdown link (path kept as-is, prefixed with `/` if relative)
- `"plain/path.png"` — plain path (passed through unchanged)

#### Shapes

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `default_shape` | string | — | Fallback shape for pages with no `bloob-shape:` in frontmatter. Governs their **layout** and, through it, their **commentability** (see `docs/architecture/site-builder-visualizers.md` → "Comments — a shape behavior"). Only influences layout selection — body rendering (`renderFilescope`) never fires from the default. If the named shape has no `lib/visualizers/[name]/` folder yet, it silently falls through to `page.njk` (which is commentable). This lets you declare a future shape name without breaking the build. Optional — an undeclared page is a valid "undefined pile" state. Example: `default_shape: marble`. |

#### Internal links

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `features.link_icons` | bool | `false` | Put the linked page's shape icon in front of internal links (the pre-2026-10-26 look, now without the pill). Off by default: internal links render as plain inline links with a hover pill. A page can also turn icons on for one part by wrapping it in a `data-link-icons` container. See `docs/architecture/theme-standards.md` → "Internal links". |

#### Inline tags (`#tag` in the text)

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `features.inline_tag_links` | bool | `false` | An Obsidian-style `#tag` written in the text stays where it is and becomes a link to its tag page (`/tags/<tag>/`, class `tag-inline`; `scripts/utils/inline-tags.js`). Code, links and URLs are left alone, and only tags the page is counted under become links. On `bloob-haus-26` the page's foot then shows the frontmatter tags only (`yaml_tags`), so no tag is listed twice. Set in `sites/<name>.yaml`; on for marbles. |

#### Attachments

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `features.referenced_attachments_only` | bool | `false` | Copy an image, PDF, video or HTML file from the vault to the site only when something being published names it: a published page (after links resolve), a generated data file, the vault's `_bloob-*.md` settings (logo, favicon) or the site config. A kept HTML/SVG file's own references are followed too. Matching is by filename, as written or URL-encoded, ignoring case, so it errs toward keeping a file. Off = every attachment in the vault is copied, including ones only private notes use (reachable by URL even though nothing links to them). Recommended with `publish_mode: allowlist`. Set in `sites/<name>.yaml`. `selectReferencedAttachments()` in `scripts/utils/attachment-resolver.js`. Added 2026-11-19. |

#### Folds (`## > Heading`)

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `features.foldable_headings` | bool | `true` | A heading that starts with `>` renders folded, one that starts with `^` renders open but foldable (the `foldable` shape, `lib/visualizers/foldable/schema.md`). `false` turns the markers off: they render as text. Theme look via `--fold-*` tokens in `main.css` (all optional). |

**How to wire in a new theme:** No theme-level changes needed. Layout selection is handled entirely by the preprocessor — it reads the shape's `manifest.json.defaultLayout`, copies the shape's `layout.njk` into `src/_includes/layouts/`, and injects the `layout:` key into each page's frontmatter automatically.

#### Shape identity registry (`_bloob-shapes.md`)

`bloob-shape:` drives both a page's **rendering** and its **identity** (banner image/text, graph icon, display name), resolved by `resolveIdentityKey` (`scripts/utils/bloob-objects-reader.js`) with precedence `bloob-type` > `bloob-object` > `bloob-shape`. Per-shape identity metadata lives in a **`_bloob-shapes.md`** table at the vault root — the forward-facing successor to `_bloob-types.md` (`object_type` column) and `_bloob-objects.md`, all still read (first found wins, in that order). **The registry is OPTIONAL**: with no row, banner/icon fall back to the theme's `assets/objects/<shape>.png`; the registry only adds banner prose, a custom icon, and a display name. Scaffold: `_bloob-shapes.md` in the vault template (github.com/LSanten/bloob-haus-vault-template). Canonical detail: `docs/architecture/themes.md` → "Object Identity System".

| Column | Description |
|--------|-------------|
| `bloob-shape` | Shape/identity key (legacy header: `object_type`). |
| `display_name` | Human label (defaults to the key). |
| `image` | `none` \| `default` (site favicon) \| `[[file.png]]` \| `/assets/objects/x.png`. |
| `banner_text` | Prose shown in the page banner. |
| `description` | Longer text (shape catalog / banner modal). |
| `fastcomments` | Per-shape comment behavior (`true`/`false`, default `true`). **Parsed into the registry today; per-shape gating is not yet wired** — comments are currently controlled by whether a shape's `layout.njk` includes `partials/comments.njk` and by per-page `comments:`. |
| `showvisitorcount` | Per-shape visitor-count behavior (`true`/`false`, default `true`). Parsed today; **gating deferred** — GoatCounter is currently site-wide. |
| `layout` *(legacy)* | Optional per-shape layout override — only `_bloob-types.md` vaults use it. Omit in `_bloob-shapes.md`; layout is the shape's job (`lib/visualizers/<shape>/layout.njk`, else `page.njk`). |

#### Publish Mode

| Key | Values | Description |
|-----|--------|-------------|
| `publish_mode` | `blocklist` (default) / `allowlist` / `status_field` | How the pipeline decides which files to build |
| `blocklist_tag` | tag string | Used when `publish_mode: blocklist`. Files tagged with this are excluded. |
| `status_field` | field name (default `website_status`) | Used when `publish_mode: status_field`. Which frontmatter field to read. |
| `publish_by_default` | bool (default `true`) | Used when `publish_mode: status_field`. When `false`, files with no `website_status` field are excluded from the build (private-by-default). When `true` (default), absent field = treated as public, preserving backwards-compatible behaviour. |

Documented in full in `docs/architecture/themes.md` → "Baseline Features Contract". Quick reference:

| Key | Default | Description |
|-----|---------|-------------|
| `features.backlinks` | `true` | Backlinks section on each page |
| `features.search` | `true` | Pagefind search |
| `features.rss` | `true` | RSS feed |
| `features.per_page_visualizers` | `false` | Load only the visualizer CSS/JS a page uses (TECH-DEBT #4). Set in `sites/<name>.yaml`, not `_bloob-settings.md`. Shapes opt in via `detect` in their `manifest.json`; unannotated shapes always load. **Run `node scripts/audit-visualizer-detection.js --src=src-<name>` against a real build before enabling on a new site.** On: melt, marbles. Off: buffbaby, alter-engineers. |
| `features.show_in_search` | `quiet` | How the site shows up in search engines. `yes` = `sitemap.xml` from `themes/_base/pages/` (all themes except alter-engineers), named in `robots.txt`. `robots.txt` itself is built for every site since 2026-11-14 (it carries the `ai:` switches). `quiet` = no sitemap; pages are found only if something links to them. `no` = keep the whole site out of search: every rendered page gets `noindex,nofollow` (`_base/partials/robots-meta.njk`, included by every theme head), and the build appends `X-Robots-Tag: noindex, nofollow` for every path to `_headers` (`scripts/utils/search-headers.js`, build-site step 7.1), which also covers what no head renders: magic machines, raw HTML, PDFs, images. Unlisted pages are never listed in any mode; the homepage and folder index pages always are (so per-site sitemaps can later be stitched into one). A bare `yes`/`no` read as `true`/`false` by an older YAML parser counts; any other value is `quiet`. Renamed from `features.invite_search_engines` (2026-10-25, same day it shipped). Settable in `sites/*.yaml` or `_bloob-settings.md` (the vault wins). On: marbles, buffbaby, melt (melt since 2026-10-28, set in its vault). Replaces the old `features.sitemap` / `features.robots_txt`, now ignored: every vault scaffold had them `true`, so they were never an active choice. |
| `features.og_images` | `true` | OG preview image generation |
| `features.tags` | `true` | Tag system |
| `features.image_zoom` | `true` | PhotoSwipe click-to-zoom (see wiring guide below) |
| `features.magic_machines` | `true` | Serve magic machine GUI tools at `/magic-machine/*`; disable for client/professional sites |
| `features.transclusion_indicators` | `true` | Site-wide default for transclusion indicator display. When `false`, all `![[embeds]]` across the site are inlined seamlessly. Override per-page with `transclusion_indicators:` frontmatter. |
| `features.date_from_filename` | — | Internal: what `url.date_prefix: keep` maps to. On its own in a `sites/*.yaml` (legacy) it still means "date stays in the URL". It no longer gates `date_created` — the filename date always fills a missing one (2026-11-10). |
| `features.date_prefix_slugs` | — | Internal: what `url.date_prefix: strip` / `none` map to. Strip is also the default when neither flag is set. |
| `features.date_redirects` | `true` | Internal: what `url.date_redirect` maps to. |

> **How the URL is controlled:** Eleventy *natively* strips a leading `YYYY-MM-DD-` from `fileSlug`/`filePathStem` and treats it as the page date — so left alone the date is dropped from the URL no matter what. `preprocess-content.js` pins an explicit `permalink` (the index's computed URL) on every date-prefixed, non-index file, so `url.date_prefix` really decides and the served URL matches what internal links resolve to. A date counts when it is a real date (month 01–12, day 01–31) followed by a hyphen **or spaces** — the Obsidian-style `2026-11-07 My Note` was missed before 2026-11-10, which let Eleventy silently strip the date on `keep` vaults.

#### Graph Extra Fields

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `graph.extra_fields` | map | `{}` | Per-`bloob-object` map of frontmatter field names to include in `graph.json` nodes. Used by `folder-preview` SEO mode to display and filter per-page metadata. The special key `tags` maps to the page's extracted tag array. Example in `sites/[site].yaml`: `graph: { extra_fields: { project-profile: [building_type, location, sqft, tags] } }`. Fields not listed here are never written to `graph.json` (keeps the file lean for sites that don't need them). |

#### Media Processing

| Key | Default | Description |
|-----|---------|-------------|
| `media.convert_gif_to_mp4` | `true` | Auto-convert GIF files to MP4 at build time. GIFs are removed from the deployed output; photo-grid renders them as `<video autoplay loop muted playsinline>`. Videos play in the PhotoSwipe lightbox when clicked. On iOS Low Power Mode where autoplay is blocked, a ▶ play overlay appears; a "Play all animations" button is injected if any videos are paused. Set to `false` to keep GIFs rendered as `<img>` tags. |

#### Analytics

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `show_visitor_count` | bool | `false` | Site-wide default for showing a per-page visitor count. Rendered by `themes/_base/partials/visitor-count.njk`, which the `article` shape includes; the count comes from GoatCounter's **JSON** counter endpoint (`https://CODE.goatcounter.com/counter/<path>.json`) and is written into the theme's own markup — **no GoatCounter image badge, iframe, or branding**. Override per page with `visitor_count:`. |

**Two switches, and only one of them is in this repo.** A number appears only when *both*
are on:

1. `show_visitor_count: true` here (defaults off), **and**
2. **"Allow using the visitor counter"** in the GoatCounter site's own settings — which
   **also defaults to off**. Without it the endpoint answers
   `403 Need to enable the 'allow using the visitor counter' setting`.

The widget renders `hidden` and unhides only when a count actually arrives, so a site
with just switch 1 on shows nothing rather than a broken pill. **If a count is not
appearing, check switch 2 first** — it is the one that is easy to forget, because
nothing in the build can detect it.

The **site code is derived** from the `goat-counter-tracking` fence
(`parseGoatCounterCode()`, `scripts/utils/bloob-settings-reader.js`) rather than
configured twice. A self-hosted GoatCounter has no code subdomain, so it yields `null`
and the counter stays off. Exposed to templates as `site.analytics`.

#### Snippets & Embeds (raw code fences in the `_bloob-settings.md` **body**)

Raw HTML/JS snippets are pasted as **named fenced code blocks in the body** of `_bloob-settings.md` (never in frontmatter — a raw `<script>` would break the YAML). Parsed by `parseEmbedFences()` in `scripts/utils/bloob-settings-reader.js`. **An empty fence is ignored** — that is how a user turns a snippet off ("present means on"). Every fence is exposed to templates as `site.embeds['<name>']`; fences in `EMBED_TARGETS` are additionally concatenated into `site.snippets.{head,bodyEnd}` and auto-injected.

| Fence name | Injected at | Notes |
|-----------|-------------|-------|
| `header-snippet` | `<head>` | Generic head injection (meta tags, `<link>`, verification tags) |
| `goat-counter-tracking` | `<head>` | GoatCounter analytics — user pastes their own `<script data-goatcounter=…>`. Fires on every page including `/slug/embed/` versions (recorded under their natural `/…/embed/` path). |
| `structured-data` | `<head>` | schema.org JSON-LD about who the site belongs to (Person, business). **JSON only**: parsed once into `site.structured_data` (`parseStructuredData` in `scripts/utils/structured-data.js`, skipped with a build warning when the JSON does not parse) and rendered by `_base/partials/structured-data.njk`, which `site-snippets-head.njk` includes, as `<script type="application/ld+json">` with `<` escaped. When a page has a license, the fence and the page go into **one** `@graph` (never a second block). Not on unlisted pages. Empty fence = off. The vault template suggests asking an AI to write it. Added 2026-10-29; merged with the page 2026-11-14. |
| `footer-snippet` | before `</body>` | Generic end-of-body injection |
| `embed-endofbody` | before `</body>` | Generic end-of-body injection |
| `fast-comments-embed` | content-bottom of `page.njk` **and of the `article` shape** (via `partials/comments.njk`) | Comment embed (e.g. FastComments). Rendered after `</article>` on content pages only — not on embed versions, folder indexes, or home. On by default wherever the partial is included; opt out per-page with `comments: false`; renders nothing at all when this fence is absent. Use `{{ page_id }}` for the comment thread key (FastComments `urlId`). Guarded by `tests/comments-partial.test.js`. |
| `embed-*` (any name) | *(not auto-injected)* | Available as `{{ site.embeds['embed-x'] \| safe }}` for manual placement anywhere in a theme. |

**Per-page tokens** (substituted inside any snippet by the `injectPageVars` filter — a fixed vocabulary, *not* full template eval):

| Token | Resolves to | Source |
|-------|-------------|--------|
| `{{ page_id }}` | canonical page ID — lowercased `host + path` (domain-unique; see `docs/architecture/urls-and-ids.md`) | `derivePageId(site.url, page.url)` |
| `{{ page_url }}` | page URL path | `page.url` |
| `{{ page_full_url }}` | absolute page URL (preserve-case) | `site.url + page.url` |
| `{{ page_title }}` | page title | `title` |

Canonical author-facing scaffold: `_bloob-settings.md` in the **vault template**, its own repo since 2026-11-14 (github.com/LSanten/bloob-haus-vault-template, a GitHub template repo): what a new vault starts from, every setting written out at its default and explained (the license choices included). The builder holds the defaults in code; the template only writes them out, so when they disagree the code wins and the template is fixed. `themes/_base/` holds look and plumbing only (Leon, 2026-11-14: "I keep adding everything to the base theme when it is actually part of the template vault"). Design: `docs/implementation-plans/phases/phase-2/2026-07-03_snippet-injection-analytics.md`.

---

## Universal Capabilities — Theme Wiring Guide

These are shared pipeline features that every theme **must** wire in. The pipeline generates the correct HTML (e.g. `<a class="pswp-gallery__item">` wrappers on images) but the theme controls whether the client-side library loads. A theme that omits these will silently produce non-functional output.

### `features.image_zoom` — PhotoSwipe click-to-zoom

The image optimizer (`eleventy.config.js`) automatically wraps `/media/` images in `<a class="pswp-gallery__item" data-pswp-*="...">`. The theme must load the PhotoSwipe library to activate them.

**Every theme's `partials/head.njk` must include:**
```njk
{% if site.features.image_zoom != false %}
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/photoswipe@5.4.4/dist/photoswipe.css" />
{% endif %}
```

**Every theme's `partials/scripts.njk` must include:**
```njk
{# Image zoom — PhotoSwipe 5, on by default (opt-out via features.image_zoom: false) #}
{# CSS is loaded in head.njk. JS uses ES modules (no build step needed). #}
{% if site.features.image_zoom != false %}
<script type="module">
  import PhotoSwipeLightbox from 'https://cdn.jsdelivr.net/npm/photoswipe@5.4.4/dist/photoswipe-lightbox.esm.js';
  const lightbox = new PhotoSwipeLightbox({
    gallery: 'main',              // the whole page: every shape's images, not only <article>'s
    children: 'a.pswp-gallery__item',
    pswpModule: () => import('https://cdn.jsdelivr.net/npm/photoswipe@5.4.4/dist/photoswipe.esm.js'),
    wheelToZoom: true,
    bgOpacity: 0.88,
  });
  {# Custom button: open original full-resolution image in new tab #}
  lightbox.on('uiRegister', function () {
    lightbox.pswp.ui.registerElement({
      name: 'open-original', title: 'Open full resolution image',
      order: 9, isButton: true,
      html: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
      onClick: (event, el, pswp) => {
        const original = pswp.currSlide.data.element?.dataset?.original;
        if (original) window.open(original, '_blank');
      }
    });
  });
  lightbox.init();
</script>
{% endif %}
```

**Theme implementation status:**
| Theme | head.njk | scripts.njk |
|-------|----------|-------------|
| `marbles-pouch` | ✓ | ✓ |
| `alter-engineers` | ✓ | ✓ |
| `warm-kitchen` | ✗ missing | ✗ missing |

### Snippet injection — `site.snippets` / `site.embeds`

Raw snippets pasted into `_bloob-settings.md` fences (see "Snippets & Embeds" above) are injected via two shared `_base` partials. A theme wires them by including each partial once.

**Every theme's `partials/head.njk` must include (just before `</head>`):**
```njk
{% include "partials/site-snippets-head.njk" %}
```

**Every theme's `layouts/base.njk` must include (just before `</body>`):**
```njk
{% include "partials/site-snippets-footer.njk" %}
```

**Every theme's `layouts/page.njk` must include (just after `</article>`, for the `fast-comments-embed` fence):**
```njk
{% include "partials/comments.njk" %}
```

All three partials no-op when no fences are present, so wiring them is always safe. The embed layout (`themes/_base/layouts/embed.njk`) includes the shared `head.njk` (so embed versions inherit head snippets) but not `comments.njk` (so embed versions never show comments).

**Theme implementation status:**
| Theme | head include | footer include | comments include |
|-------|--------------|----------------|------------------|
| `warm-kitchen` (`_base` head) | ✓ | ✓ | ✓ |
| `marbles-pouch` | ✓ | ✓ | ✓ |
| `melt` | ✓ | ✓ | ✓ |
| `alter-engineers` | ✓ | ✓ | ✓ |

### `bg=` / `color=` — Section Color Pairs

Any `:::` visualizer fence that accepts a `bg=` parameter uses the shared **color pair system** (`lib/visualizers/_utils/bg-color.js`). This system maps a background token or hex value to a coordinated background + text + heading color set.

**Named tokens** → resolved to a `.bg-*` CSS class. The class sets four CSS custom properties defined in the theme's `main.css`:

| Token | Background | `--pair-title` | `--pair-text` | `--pair-label` |
|-------|-----------|----------------|---------------|----------------|
| `white` | `#ffffff` | `--text-color` | `--text-color` | `--accent-color` (purple) |
| `muted` | `#f5f5f5` | `--text-color` | `--text-color` | `--accent-color` (purple) |
| `green` | `#b6fad1` | `--accent-color` | `--accent-color` | `--accent-color` (purple) |
| `dark` | `#1a1a1a` | `#ffffff` | `#ffffff` | `#b6fad1` (teal) |
| `accent` | `--accent-color` | `#ffffff` | `#ffffff` | `#b6fad1` (teal) |
| `orange` | `#e08a37` | `#ffffff` | `#ffffff` | `#b6fad1` (teal) |

**`--pair-label`** is used by `.label { color: var(--pair-label, var(--accent-color)) }` so section labels (e.g. "ARTICLES", "OUR PARTNERS") automatically pick the right contrast color for the background without per-section overrides.

**Custom hex** → emits `style="background:#…;color:#…;--pair-title:#…;--pair-text:#…"` inline, bypassing the class system. The same CSS variable names are used so heading/text cascade works identically.

**Fence syntax examples:**
```
::: heading-and-paragraph bg=green          → named token, .bg-green class
::: services bg=dark                        → named token, .bg-dark class
::: heading-and-paragraph bg=#1a1a1a        → hex bg only (text inherits)
::: heading-and-paragraph bg=#1a1a1a color=#ffffff  → full custom pair
```

**How `resolveBg()` works (for renderer authors):**
```js
import { resolveBg } from "../_utils/bg-color.js";
const { extraClass, style } = resolveBg(settings);
const styleAttr = style ? ` style="${style}"` : "";
return `<section class="my-section${extraClass}"${styleAttr}>...</section>`;
```

**Theme contract:** Every theme must define `--pair-bg`, `--pair-title`, `--pair-text` for each `.bg-*` token class and apply them universally (see `themes.md` → Color Pair Contract). The apply rules look like:
```css
.bg-white, .bg-muted, .bg-green, .bg-dark, .bg-accent {
  background: var(--pair-bg) !important;
  color: var(--pair-text);
}
.bg-white h1, .bg-white h2, ... { color: var(--pair-title); }
```

**Visualizers that support `bg=` / `color=`:**
| Visualizer | bg= | color= |
|-----------|-----|--------|
| `heading-and-paragraph` | ✓ | ✓ |
| `services` | ✓ | ✓ |
| `image-text` | ✓ | ✓ |
| `slideshow` | ✓ | ✓ |
| `folder-preview` (slider-cards only) | ✓ | ✓ |

---

### Article-shape sizing tokens (`bloob-shape: article`)

The shared `article` shape (`lib/visualizers/article/styles.css`) reads its font sizes and
body leading from CSS tokens, **each with a built-in fallback**. They are **optional** — a
theme that sets none renders with the shared defaults — but a theme should tune them to suit
its body typeface (faces with a tall x-height read larger than their nominal size).

| Token | Default (fallback) | Controls |
|-------|--------------------|----------|
| `--article-title-size` | `clamp(1.75rem, 4vw, 2.6rem)` | Header title |
| `--article-subtitle-size` | `clamp(1rem, 2vw, 1.15rem)` | Header subtitle |
| `--article-body-size` | `1rem` | Base reading size (p, li, blockquote) |
| `--article-body-line-height` | `1.7` (p) / `1.65` (li) | Body leading |
| `--article-h1-size` | `clamp(1.55rem, 3.5vw, 2rem)` | In-body `# h1` |
| `--article-h2-size` | `clamp(1.25rem, 3vw, 1.65rem)` | In-body `## h2` |
| `--article-h3-size` | `1.2rem` | In-body `### h3` |
| `--article-h4-size` | `1rem` | In-body `#### h4` |
| `--article-h5-size` | `0.9rem` | In-body `##### h5` |
| `--article-h6-size` | `0.82rem` | In-body `###### h6` |
| `--article-width` | `820px` | Reading-column max-width |
| `--shape-width-wide` | `100%` | How wide a nested shape declaring `width: wide` may break out to. Default `100%` = prose measure, i.e. contract inert. Set it to opt the theme in (added 2026-07-28) |
| `--article-padding-top` | `var(--spacing-lg, 2.5rem)` | Space above the header |
| `--article-padding-bottom` | `var(--spacing-lg, 2.5rem)` | Space below the body (added 2026-07-27) |
| `--article-media-radius` | `8px` | Corner radius on embedded iframe/embed |
| `--article-media-margin` | `1.5rem` | Space below an embed |
| `--article-video-ratio` | `16 / 9` | Aspect ratio for YouTube / Vimeo embeds |
| `--article-table-size` | `0.9rem` | In-body table font size |
| `--article-table-cell-padding` | `10px 14px` | Table cell padding |
| `--article-strong-weight` | `600` | `**strong**` weight in body copy |
| `--article-banner-size` | `0.9rem` | Shape `banner_text` size |

**Theme contract:** optional. Set in the theme's `main.css` `:root`. Full guidance and a worked
example (alter-engineers) are in `themes.md` → "Article-shape sizing tokens".

---

### Article-shape per-page settings (`::: settings` block)

Authored in a `::: settings` block in the page body, not in frontmatter — see
`site-builder-visualizers.md` → "The `shape_settings` mechanism".

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `share_bar` | bool | `true` | `false` hides the Copy link / Embed bar |
| `show_date_created` | bool | `true` | `false` hides the "Written on" pill (added 2026-07-27) |
| `show_date_updated` | bool | `true` | `false` hides the "Updated on" pill (added 2026-07-27) |

**Date authoring — two conventions, both supported** (`scripts/utils/date-field.js`):

| Form | Example | Used by |
|------|---------|---------|
| Comma | `date_created: 2024-11-07, Published on` | marbles, alter-engineers |
| Separate key | `date_created: 2024-11-07` + `date_created_text: Published on` | melt |
| List | `date_updated:` with a `- YYYY-MM-DD` list | melt — **latest entry wins**, not first |

---

## Visualizer Settings

Settings that apply to specific visualizers regardless of theme.

### `quotes-stack` code fence

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `limit` | int | `null` (show all) | Max cards visible before "MORE MUSINGS" button |
| `infinite_scroll` | bool | `true` | When `false`, Swiper stops at the last card instead of looping. Swiper is always rendered; this only controls `loop`. |
| `quotes[].quote` | string | — | Quote text |
| `quotes[].name` | string | — | Speaker name |
| `quotes[].date` | string | — | Display date |
| `quotes[].color` | string | — | Card color variant (`red`, `white`, `green`) |

### `collection` code fence and `:::collection` block

Full reference: `lib/visualizers/collection/schema.md`. Settings added since:

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `placeholder` | string | `Search...` | Placeholder text for the collection's own filter input (added 2026-07-27) |
| *(bullet list of links)* | list | none | A hand-written list in the block (`- [[PAGE]]`, `- [[PAGE\|Label]]`, `- [Title](marbles/PAGE.md)`, `- [Site](https://…)`) picks exactly which pages get a card, in that order. Replaces `source:` (added 2026-10-26) |
| `show` | list | none | `image, subtitle, date, excerpt, tags` (or `all`): turns `display: cards` into post cards. Title is always shown. Without it the cards are unchanged (added 2026-10-26) |
| `columns` | int 1-6 | theme ladder (3/2/1) | Card columns on wide screens; tablets get at most 2, phones 1. `1` lays a post card out with the picture beside the text (added 2026-10-26) |
| `excerpt_length` | int or `"N sentences"` | `30` (words) | Length of the post-card excerpt (added 2026-10-26) |
| `titles` | `page` / `link` | `page` | Card title: the page's own title, or the link text from the list (added 2026-10-26) |
| `search` | | combined; **`off` for a hand-written list** | A curated list has no filter box unless `search:` asks for one (added 2026-10-26) |

Post-card excerpts, dates and tags come from `_data/pagePreviews.json`, written by the
preprocessor (excerpt: `excerpt:` or `description:` frontmatter, else the first prose of
the page; date: `date_created`). It is build data and never served.

The filter input reads the shared `--sv-*` search-surface tokens, so it matches the
site-wide Pagefind bar in whatever theme is active.

### `folder-preview` code fence

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `folder` | string | (from URL path) | Folder name to list pages from. Required on homepage and required when `seo: true`. |
| `seo` | bool | `false` | When `true`, renders all cards as static HTML at build time (SEO-indexable). browser.js attaches text search on top. Falls back to runtime render if graph.json is unavailable. |
| `show_fields` | string / list | — | Comma-separated or YAML list of frontmatter fields to display on each card (e.g. `building_type, location, sqft`). Fields must be configured in `graph.extra_fields` in `sites/[site].yaml`. `seo: true` only. |
| `sort` | string | `alpha` | Sort order: `alpha`, `reverse-alpha`, `recent` |
| `limit` | int | `∞` | Max number of pages to show |
| `style` | string | `list` | Layout: `list` (default) or `slider-cards` (Swiper carousel). Only applies when `seo: false`. |
| `title` | string | `ARTICLES` | Section label shown above slider-cards |
| `id` | string | `articles` | HTML `id` on the section element (slider-cards only) |
| `bg` | token/hex | — | Background color for slider-cards section. Supports named tokens and hex. (slider-cards only) |
| `color` | hex | — | Foreground color override (hex). Used with `bg=hex`. (slider-cards only) |

**SEO mode — how it works:**
- `index.js` reads `graph.json` at build time, filters nodes by `folder`, and renders `.fp-card` elements with `data-fp-[field]` attributes for each configured `show_fields` value.
- The rendered HTML includes a `<input class="fp-search-input">` and `<div class="fp-filter-placeholder">` (filter chips are a planned future addition).
- `browser.js` detects `seo: true` containers, skips the graph.json fetch, and attaches a text search handler to the already-rendered cards.
- For `show_fields` to include data, the relevant frontmatter keys must be listed in `graph.extra_fields.[bloob-object]` in `sites/[site].yaml` so they are written into `graph.json` nodes during preprocessing.

---

## Theme-Specific Settings

### alter-engineers

Settings that only exist in the `alter-engineers` theme. They have no effect on other themes.

#### Per-Page Frontmatter

| Setting | Type | Default | Scope | Description |
|---------|------|---------|-------|-------------|
| `hide_more_projects` | bool | `false` | `layouts/project.njk` only | Hide the "More Projects" Swiper carousel at the bottom of project pages |

#### Notes

- `hide_nav` and `hide_footer` are universal (defined above) and fully implemented in `themes/alter-engineers/layouts/base.njk`
- Shape `project-profile` maps to `layouts/project.njk` via the `layout` column in `_bloob-objects.md` (legacy registry; `_bloob-shapes.md` is the current name) in the content repo

---

## warm-kitchen

No theme-specific page-level settings beyond the universal contract.

---

## marbles-pouch

#### Per-Page Frontmatter

| Setting | Type | Default | Scope | Description |
|---------|------|---------|-------|-------------|
| `date_created` | string | — | `layouts/page.njk` | Creation date pill shown above content. Format: `YYYY-MM-DD`. Label comes from `date_created_text`, else defaults to "Started on". |
| `date_created_text` | string | `Started on` | `layouts/page.njk` | Custom label for the creation-date pill. |
| `date_updated` | list of strings | — | `layouts/page.njk` | Renders an "updated" pill from the most recent entry. Hidden when the latest update matches `date_created`. See universal `date_updated`. |
| `date_updated_text` | string | `Updated on` | `layouts/page.njk` | Custom label for the updated-date pill. |

#### Site-Wide

| Setting | Type | Default | Scope | Description |
|---------|------|---------|-------|-------------|
| `theme_settings.banner_height` | string | `normal` | Site-wide | Banner height variant (`tall`, `normal`, `short`) |
| `theme_settings.wave_color` | color | — | Site-wide | SVG wave color in footer |

---

## melt

#### Per-Page Frontmatter

| Setting | Type | Default | Scope | Description |
|---------|------|---------|-------|-------------|
| `date_created` | string | — | `layouts/page.njk` | Creation date pill shown in page header. Format: `YYYY-MM-DD`. Label comes from `date_created_text`, else defaults to "Written on". |
| `date_created_text` | string | `Written on` | `layouts/page.njk` | Custom label for the creation-date pill. |
| `date_updated` | list of strings | — | `layouts/page.njk` | Renders an "updated" pill from the most recent entry. Hidden when the latest update matches `date_created`. See universal `date_updated`. |
| `date_updated_text` | string | `Updated on` | `layouts/page.njk` | Custom label for the updated-date pill. |
| `subtitle` | string | — | `layouts/home.njk` | Homepage tagline under the logo. Falls back to `site.description` from `_bloob-settings.md`. The homepage `title:` also feeds the tab/og title (preferred over `site.title` on `/`). |

---

## Adding a New Setting or Capability

**New setting (page-level or site-wide):**
1. Implement it in the relevant layout/partial
2. Add a row under the correct theme section (or Universal if it applies to all)
3. If site-wide, also update `_bloob-settings.md` in the affected content repos
4. Note in `CHANGELOG.md`

**New universal capability (pipeline generates output, theme activates it):**
1. Add the pipeline-side generation to `eleventy.config.js`
2. Add the wiring snippet to this file under "Universal Capabilities"
3. Implement in ALL existing themes, updating the status table
4. Note in `CHANGELOG.md`

**Rule of thumb:**
- `{% if site.theme_settings.X %}` or `{% if X %}` in a layout and it's theme-specific → per-theme table
- Pipeline generates HTML structure but needs a JS/CSS library to work → Universal Capabilities section
- Works automatically with no client-side code → Universal Settings table
