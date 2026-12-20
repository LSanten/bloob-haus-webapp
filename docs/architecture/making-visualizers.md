# Making a visualizer

The one guide for anyone, person or AI, who makes a Bloob Haus visualizer. It is kept in the Bloob
Haus repo as `docs/architecture/making-visualizers.md` and served from there, with its links pointed
at the repo, at `bloob.haus/visualizers/making-a-visualizer.md` (the address `llms.txt` gives every
AI). There is no second copy to keep in step. It is short on purpose: the small
cell every visualizer has, the few rules that must hold, then practices that usually hold. It grows
by the loop at the bottom, not by guessing.

Bundle for an agent: this file, [`writing-notes-for-shapes.md`](writing-notes-for-shapes.md) and
[`ui-principles.md`](ui-principles.md).

**Behind this guide** stand three docs read together, never one alone: [`ontology.md`](ontology.md)
(what a visualizer *is*, and why), [`shapes.md`](shapes.md) (the contract) and
[`visualizers.md`](visualizers.md) (how it is drawn, in any host). They open with the same seven rules
as below. A rung-0 page can be made from this guide alone. Before climbing to rung 1, or before
changing how visualizers work for everyone, read all three. When they disagree with each other or
with the code, say so and fix them in the same change. How the Bloob Haus site builder wires a
visualizer in is not a maker's concern ([`site-builder-visualizers.md`](site-builder-visualizers.md)).

## The cell: what every visualizer has

A visualizer can be anything: a page, a menu, an object, a being, an interface. Under all of them is
one small cell:

- **a note inside**: markdown a person could have typed;
- **a shape outside**: a closed view drawn from the note's top block, simple if you like, but more
  than text (blur the words and it still reads as a thing);
- **a seed**: whoever meets the object can make their own like it.

Everything else is yours to choose.

## The core

The same seven rules open the three docs behind this guide, word for word.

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

## What a visualizer is

A visualizer turns a markdown note into an object you can look at, open and place somewhere. The
note has an **outside** (its top block of YAML) and an **inside** (its body). The object has a
**closed view** (seen from elsewhere: a book's spine, a sealed envelope) and an **open view**. The
note is the object: the file alone is enough to draw it.

Every visualizer is a **lens that runs both ways** (`ontology.md`): it bends notes into a view,
and every touch in the view goes back as one change a person could have typed. One that reads many
notes at once (a whole folder, a whole haus) is no new kind of thing: how many notes it reads is a
size. It holds nothing either: delete it and every note is still where it was. A view is not a
place. Everything below applies whatever the size.

## Rungs: start in an afternoon, climb when it buys something (2026-11-23)

A visualizer does not have to meet every rule on its first day. Its inside starts on a low rung and
climbs only when climbing buys something. **No visualizer is forced to climb**; a rung-0 page that does its
job can stay one. (Leon, 2026-11-23: "easy idea super fast, then build out the real thing".)

| Rung | What it is | What climbing to it buys | What it must hold |
|---|---|---|---|
| **0** | One HTML page that reads notes in the browser. Made with AI in an afternoon. | Trying an idea on real notes today. | The rung-0 list below |
| **1** | The builder bakes its markup: a pure `parse` and `render`. | Search engines and no-script readers see it; the same drawing in every host (`visualizers.md` → "three hosts, one renderer"). | All eight musts |

**The outside is not a rung.** Every visualizer has one from rung 0 (core rule 3): a closed view
from the top block alone, more than text, so it can be previewed, placed in a room and locked. The
first one-page visualizers to get theirs are the compass and cells (queued, 2026-12-02).

### Rung 0: one page

- **It is one `.html` file.** Put it anywhere in a vault; the builder publishes vault `.html` files
  as they are. `lenses/cells/index.html` in the vault becomes `<haus>/lenses/cells/` (the first one,
  for leons.bloob.haus/lenses/cells/, was placed in the vault on 2026-11-24).
- **Or it lives with the other visualizers** (2026-11-25), so everyone can use it by name: a folder
  `lib/visualizers/<name>/` with `manifest.json` (`"format": "page"`), the page as `page.html` and
  its writing card as `schema.md`. The visualizers site publishes the page as it is, at
  `bloob.haus/visualizers/<name>/`, with `schema.md` beside it. `cells` is the first.
- **It reads in the browser**, from one of three places, in this order:
  1. a note named in its address: `?note=<path to a .md>`, so one page can draw any note
     ("the address says what to draw");
  2. the **field**: what a haus lays out for lenses, `/graph.json` (notes, links, folders, tags) and
     each public note's markdown beside its page. Today every build publishes `graph.json`; the
     markdown copies exist only for notes that offer sharing (`scripts/utils/share-markdown.js`), and
     laying them out for every public note is the next step. Top-level YAML keys starting with
     `private_` are never published;
  3. an example note carried inside the page (`<script type="text/markdown">`), so the same file also
     works on its own, as a shared prototype, with nothing to fetch.

**The rung-0 list.** It holds these, and only these:

1. **Note first.** It reads markdown a person could have typed, and that note still reads well in
   Obsidian (must 1).
2. **It has an outside** (must 5): a closed view from the top block alone, more than text.
3. **It changes nothing itself.** No file is written by the page. A page saves only through its
   host (the three messages below) or the platform's own save, never to an endpoint of its own (the
   rule for builders in `shapes.md` → "The safety model"). The field is read-only: today an edit
   made through a lens on a haus (cells on leons) lives only in that browser tab. The way back to the
   vault is not built yet: the page saves, the change becomes a commit to the vault, the next build
   shows it (the GitHub plug in `ontology.md` → "A lens that runs both ways").
4. **Looks from theme tokens, with fallbacks,** so it fits a haus and still stands alone (must 7).
5. **Its dials are named.** Sizes, speeds and timings sit together at the top of its script as named
   values, so the workbench can show them and keep a person's tuning.
6. **It runs in the browser only** (must 8, which a single page meets by itself).
7. **The one tool belt is always there** (Leon, 2026-12-01: "on every page in bloob haus everywhere";
   2026-12-03: one belt per page, the same everywhere). The page writes `<!-- bh:belt -->` before
   `</body>`; the build (and the post office's room) puts `_engine/belt.js` and `belt.css` in there
   (`_engine/belt-inline.js`), and the page mounts it once with `window.BloobBelt.mountBelt`, waiting for
   the `bloob-belt` event. It brings the note (point at something, sent to the post office with the
   page's `context`: the visualizer and its version, what is open, theme, screen; never what is
   written), the sky (or `sky: false`), and the account. The page's own tools ride in it as `tools`
   (cells: "Edit the cells" and "Dials"). It takes the page's colours from the shared tokens
   (`--card-bg`, `--surface-text-color`, `--border-color`, `--accent-color`), so the page sets those.
   It stays visible when the page's other tools are put away.
8. **A way back to the shelf**: a quiet link to all visualizers (`../`), hidden when another app
   holds the page.
9. **Quiet by default**: the page is the drawing. Tools for writing and the dials stay put away until
   the visitor opens them with one button, unless writing *is* the drawing (the compass: click a word to
   change it).

Since 2026-12-03 no page carries its own copy of the belt or the note form (the one tool belt, cloud
`DECISIONS.md` D5; `tests/visualizers/feedback-everywhere.test.js` checks it).

What it may skip, until it climbs: a pure `parse` and `render` (must 3) and working without script
(must 4). At rung 0 the page is its own host, so it fetches its data
itself; from rung 1 the drawing never does (must 2).

**A page another app can hold.** A one-page visualizer can be embedded by any app (a board, a
workspace), which then owns the note. The page and its host speak three messages:

1. the page sends `{type: 'bloob-ready'}` to its parent;
2. the host answers `{type: 'bloob-note', md}` with the note's markdown;
3. every change made in the page comes back as `{type: 'bloob-note-changed', md}`, sent only to
   the origin that handed over the note. The host saves it; the page keeps no copy.

With `?note=` and these three messages, a host needs no new work for a new visualizer, only its
name. Reference: `lib/visualizers/cells/` (`page.html`, and the contract in its `schema.md`).

**A page that reads a whole folder** (2026-12-19, first: the haus). It draws many notes, so it is handed
a folder instead of one note: `{type: 'bloob-folder', name, folders, files}`. It still never saves. It
hands over one small change, `{type: 'bloob-folder-change', id, change}`, and draws it only once the
holder answers `bloob-folder-kept`; on `bloob-folder-refused` the words stay where they were typed.
Such a visualizer can bring a holder of its own: a second page, named in its manifest (`"holder":
"folder.html"`) and published one step inside, at `<name>/folder/`. The haus's opens a folder on
the visitor's computer and only ever adds a file to it. Reference: `lib/visualizers/haus/`
(`folder.html`, and the contract in its `schema.md`).

### Climbing

- **To rung 1:** move the page's reading into `parser.js` and its drawing into `renderer.js`, both
  pure and returning an HTML string; what remains is behaviour, in `browser.js`. From here the
  pure-renderer standard in `visualizers.md` applies in full.
- **Template visualizers start at rung 1:** the engine bakes them; their `closed.html` is their
  outside. Earlier docs (`shapes.md` question 10, the 2026-10-23 workbench session) called a template
  folder a "rung-0 shape"; the name moved down on 2026-11-23, when the one-page lens became the lowest
  rung. Until 2026-12-02 a closed view was "rung 2"; it is now required at every rung (must 5).

## The musts (the hard boundary)

These hold from rung 1 up; rung 0 has its own shorter list, above, which already includes must 5.
Anything inside these lines is fine, however differently it is built.

1. **Note first.** Design the note before the drawing: what a person types, and how it reads as
   plain markdown in Obsidian before any visualizer exists. A visualizer without a note behind it is
   a widget, not a Bloob Haus object.
2. **The note is the only source of truth.** Everything shown comes from the note (or from data
   handed in from outside, never fetched by the drawing itself). The same note always draws the same
   object: any randomness is seeded from the note.
3. **Pure reading and drawing.** `parse(markdown) → data` and `render(data) → HTML string`, with no
   DOM, no network, no files inside either. Script in the browser only adds behaviour (dragging,
   motion, listeners) to markup that already exists; it never builds the markup.
4. **It works without script.** If JavaScript never runs, the content is still there as real HTML.
   No empty placeholder that script fills later.
5. **It has an outside, drawn from the top block alone.** Title and top-block fields only, never the
   body, so a locked note can still show its closed view. Simple is fine; text alone is not: blur
   the words and it still reads as a thing (core rule 3).
6. **A builder writes what a person could have typed.** If the visualizer has a GUI for writing its
   note, the GUI writes markdown that re-reads and re-draws identically, in the same short form a
   person would type (no extra copies a person would then have to keep in step).
7. **Looks come from theme tokens.** Colours and fonts from CSS custom properties
   (`--accent-color`, `--text-color`, `--font-body`, ...), never hard-coded, so it fits any haus.
8. **Code from strangers runs only in the browser.** A third-party visualizer ships browser script,
   never build-time code.

## Three ways to build one

- **A one-page visualizer** (rung 0): a single `.html` file, as above, in a vault or as
  `lib/visualizers/<name>/page.html`. The fastest way to try an idea; climb from it when it earns a
  place. How a page hands over its outside is being built now, with the compass's (2026-12-02).
- **A template visualizer** (no code): a folder with `manifest.json`, `schema.md`, `open.html`,
  `closed.html` (its outside) and `style.css`. Templates fill blanks from the note (`{{ title }}`,
  `{{ yaml.<key> }}`, `{{ body }}`); no ifs, no loops.
- **A code visualizer:** a folder with `manifest.json`, `schema.md`, `parser.js`, `renderer.js`
  (both pure, the renderer with a `renderClosed` for the outside), optional `browser.js` (behaviour
  only) and `styles.css`.

Any way, the note comes first. From rung 1, `schema.md` starts with the **writing card**: the
note, an example, and its rules. A rung-0 page carries its example note inside itself instead.

## The shoulds: practices that usually hold

**The note**

- Name the visualizer in the top block with `bloob-shape: <name>`, not `visualizer:` or `type:`.
- Keep the top block flat and everything optional: a note writes only what differs from the defaults.
- Images and links: accept both `![[photo.png]]` / `[[Other note]]` and `![alt](photo.png)` /
  `[text](other-note.md)`. Refer to files by name; the site finds them.
- More on notes a visualizer can read: `writing-notes-for-shapes.md` (one rule, seven
  recommendations, and what Obsidian already understands).

**The drawing**

- Objects sit on the background of whatever haus or room they are in. The theme provides it, so a
  visualizer never paints a page background of its own.
- Theme variables only: `--bg-color`, `--text-color`, `--accent-color`, `--border-color`,
  `--card-bg`, `--font-body`, `--font-heading`. Scope every class under the visualizer's own root
  element. Look right by day and by night (`prefers-color-scheme`).
- **Appear whole.** If the look is built in layers (a picture, then an effect, then a 3D scene), it
  must not appear layer by layer. Set `"assembles": true` in the manifest and call
  `BloobObjects.assembled(el)` once everything is drawn; if the effect can't run, call it once the
  plain picture has loaded.
- **Opening is one number.** Draw every moment between closed (0) and open (1) from a single progress
  value. The page around the visualizer counts the click; the visualizer draws.
- **The same thing shown twice is linked.** If one thing appears in two places (a legend and its
  marks, a tag and its list), clicking it in either lights it up in both and says so in words.
  Leave it out only on purpose, and say why in `schema.md`. (`ui-principles.md` #35)
- Load heavy libraries only on pages where the visualizer appears.
- Respect `prefers-reduced-motion`. The open control is a real button: Enter and Space work, and it
  has a label a screen reader can say.
- Never fetch anything from another site while drawing a note: a remote image tells that site who is
  reading.
- How Bloob Haus interfaces feel: `ui-principles.md`.

**What to hand over**

A folder named after the visualizer with its `schema.md` (what it is, a table of its top-block keys:
key, required, default, meaning; what the body holds; how it opens; a complete example note), an
example note and small sample assets, and its code. The example note is the nearest thing today to
the visualizer's **seed**, the starter a person writes over to make their own (what a seed holds is
not decided yet). How the Bloob Haus site builder wires it in is the Bloob Haus side's work.

A visualizer may depart from a should for a reason. It may never break a must.

## How this guide gets better (the loop)

1. A fresh agent gets a brief ("make a word map") and only this bundle.
2. Leon says how the result should be different.
3. Each difference is sorted: the guide said nothing (add it), the guide was wrong (fix it), the
   guide said it and the agent missed it (make it louder), or it is taste and both are fine (write it
   down as allowed variation, not a rule).
4. The raw notes go to `shape-authoring-log.md`; the distilled change comes here.
5. The same brief runs again: if a fresh agent now gets it right, the change worked.

Round one: the word map (answer key: `docs/superpowers/specs/2026-11-14-word-map-note.md`).
