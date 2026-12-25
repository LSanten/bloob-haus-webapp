---
paths:
  - "scripts/utils/slug-strategy.js"
  - "scripts/utils/date-prefix.js"
  - "scripts/utils/file-index-builder.js"
  - "scripts/utils/bloob-settings-reader.js"
  - "scripts/check-plugin-sync.js"
---
# These rules are written twice: here and in the Obsidian plugin

The Obsidian plugin (`LSanten/bloob-haus-obsidian-plugin`, public) re-implements parts of this builder so it can act
inside a vault with no build: **"Copy link"** computes a note's public URL, and it writes the frontmatter conventions
the builder reads. **Any change here to one of these must be mirrored in the plugin in the same piece of work**,
otherwise copied links 404 or the plugin writes what the builder no longer reads:

| Builder (this repo) | Plugin mirror |
|---|---|
| `scripts/utils/slug-strategy.js` (slug functions) | `modules/bloob-url-core.ts` (`slugifyLower` / `slugifyPreserve`) |
| `scripts/utils/date-prefix.js` (date regex, keep/strip/none) | `modules/bloob-url-core.ts` (`stripDatePrefix`, `buildUrlPath`) |
| `scripts/utils/file-index-builder.js` (URL derivation, folder indexes) | `modules/bloob-url-core.ts` (`buildUrlPath`) |
| `scripts/utils/bloob-settings-reader.js` (`url:` block, legacy keys) | `modules/bloob-url-core.ts` (`parseUrlSettings`) |
| frontmatter conventions (`date_created`, `date_updated`, `bloob-shape`, `tags`) | `modules/frontmatter.ts`, the plugin's CLAUDE.md "Conventions" |

**The plugin isn't on this computer?** It should be at `../bloob-haus-obsidian-plugin`. Say in one line that it's
missing, offer `gh repo clone LSanten/bloob-haus-obsidian-plugin`, and don't call the change done until the plugin has it.

**Check it:** `node scripts/check-plugin-sync.js` runs a grid of tricky filenames × every `url.case` /
`url.date_prefix` through both and must report 0 mismatches. Then cut a plugin release (its CLAUDE.md has the
checklist). Spec for URLs: `docs/architecture/urls-and-ids.md`. This rule exists because the date-prefix logic
drifted (2026-11-10): the builder and the plugin disagreed about `date_prefix: none` and about a space after
the date.
