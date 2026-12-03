# Shapes Architecture

This is the contract: the mechanism every shape (visualizer, bloob object) obeys. An inline `:::` block, a file with `bloob-shape:`, and a one-page visualizer are the same thing at different scopes. The long-form conceptual model is `bloobhaus-notes/.../2026-05-31-BLOOB-HAUS-SHAPES-ARCHITECTURE.md`.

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

## Two scopes

- **Inline scope** — authored as a `:::` block inside a page body. Rendered by the visualizer's `transform()` + optional `browser.js`. No layout needed.
- **File scope** — its own `.md` file with `bloob-shape:` in frontmatter. Requires a `layout.njk` in the shape folder. Two sub-patterns exist (see below): the shape can replace the body entirely via `renderFilescope`, or it can act as a pure layout wrapper and leave the body untouched.

## Inline opener syntax

The `:::` opener line can carry settings inline, without a `:::settings` block:

```
::: foldable title="Custom label" state=open
```

**State suffix shorthand** — shapes that have a meaningful open/closed default can declare it with `+` (open) or `-` (closed) appended directly to the shape name:

```
::: foldable+     open by default
::: foldable-     closed by default
::: foldable      uses shape's own default
```

This is sugar for `state=open` / `state=closed`. The build pipeline normalizes to the verbose form before the renderer runs. Only shapes that declare a state model support this; for shapes without one, `+`/`-` is ignored (or warned on, when settings validation is implemented — see open question 4).

**Sugar without a primitive: the foldable heading.** `## > Heading` folds a section, and `## ^ Heading` marks one that starts open (the `+`/`-` state suffix above stays a `:::` idea). The `foldable` shape works on markdown-it's **token stream** (`lib/visualizers/foldable/fold-headings.js`, registered through the `markdownItPlugin` export, see `visualizers.md`), where code blocks, blockquotes and `:::` blocks are already tokens, so a fold can never cross their edges. Output is `<details>`/`<summary>`. There is no verbose `:::foldable` primitive yet; when one is wanted it should emit the same markup. Why it is not a preprocessor that rewrites headings into `:::foldable` blocks: `shape-authoring-log.md`, 2026-12-02.

## The metabolism principle

Shapes do not have constraints with rejections — they have **translation functions**.

When content that doesn't "belong" enters a shape, the shape does something with it. It doesn't refuse. A server rack landing in a garden gets flowered. A sculpture landing in a pond-of-marbles gets marbleized. Every shape has its own answer for what to do with whatever enters it — that answer is its translation function.

This is the foundational design principle behind the whole shape system. It dissolves the question "what's allowed inside this shape?" into a richer question: "what does this shape do with different kinds of things?" No violation language. The shape metabolizes its contents according to its own nature.

**In practice, every shape creator must answer:** *What does my shape do with something that isn't its native content type?*

Common strategies:
- **Render as native type** — the pond turns everything into a marble. Identity is overridden.
- **Render as closed icon** — the shape shows the foreign item as its own closed-state visual (its "calling card"), preserving the item's identity.
- **Render as plain text** — strip to text only, no special presentation.
- **Pass through** — render using the item's own shape rules (identity preserved — see Container-contents policy below).

## Container-contents policy

Every shape has a policy for how it treats the shapes inside it: **override** or **preserve**.

**Override:** The shape renders everything according to its own type, regardless of the contained item's original shape. A pond-of-marbles renders every contained thing as a marble; items lose their individual identity inside it.

**Preserve:** The shape lets each contained item render as itself. A garden lets a cactus stay a cactus, a seedling stay a seedling, an essay stay an essay. The garden is a place that holds many things without changing them.

The heuristic that emerges: shapes that transform what they hold tend to override; shapes that are *places* tend to preserve. But this is per-shape policy, not a global rule — each shape decides for itself based on what it is. ("Lens" is not a policy name: in `ontology.md` every visualizer is a lens, see "A lens that runs both ways".)

This policy is part of the shape's contract and must be declared in `schema.md`. It's also the source of the placement system choice: override shapes usually use a single placement system (everything goes in the same pool); preserve shapes often need richer placement (each item may need its own position).

### Presentation follows the policy — and CSS does not enforce it for you

Styling is part of rendering, so the container-contents policy already answers the question:

> **A `preserve` container must let a nested shape style itself. An `override` container imposes its
> own styling on what it holds. The policy the shape already declares is the answer — there is no
> separate styling policy to invent.**

`article` is a preserve container: a collection nested in an article body renders the way the
*collection* wants, not the way the article's prose does.

**The problem is purely mechanical: CSS has no notion of this policy.** The cascade does not know a
shape boundary exists, so a preserve container leaks its prose styles into children by default and
"who wins" is decided by specificity accident rather than by the declared policy.

A container shape legitimately styles its prose (`.article-body a { text-decoration: underline }`).
But a nested shape's markup lives *inside* that body, so the container's rule applies to it too —
and usually wins, because a descendant selector like `.article-body a` (0,1,1) outranks a bare
`.fp-marble` (0,1,0). Nothing in override/preserve prevents this: a **preserve** container that
faithfully lets a child render as itself will still restyle it.

Both sides of the fix matter:
- **Do not weaken the container.** Prose links *should* be underlined. Removing the container's rule
  to fix a child is the wrong direction.
- **The nested shape raises its own specificity** — scope to its container root
  (`.collection-visualizer .fp-marble { … }`), which beats the container's descendant rule.

Real case (2026-07-27): melt's pages moved onto the `article` shape, and every marble title in the
nested collection came out underlined. Guarded by `tests/shape-nesting.test.js`, which asserts both
directions — the nested item is not underlined **and** the container's prose links still are, so the
fix cannot regress into "stop underlining links".

This matters most for the composition the folder index is built on: **an `article` shape with a
`collection` nested inside it.** Any new shape intended to be nested should scope its visual rules to
its own container root from the start.

**Current enforcement is convention only, and that does not scale** — every container × child pair is
a fresh chance for a collision, found by eye. Two mechanisms could make the cascade express the
policy instead. Not yet decided:

| Option | How it maps to the policy | Cost / risk |
|---|---|---|
| **Cascade layers** (`@layer bloob.container, bloob.shape, bloob.override`) | A shape's own styles sit in a layer that always beats a container's prose layer → **preserve is automatic**. An override container puts its transformation styles in the winning layer → **override is automatic**. Specificity stops mattering. | Every shape stylesheet must be wrapped. **Unlayered CSS beats all layered CSS**, so theme `main.css` would outrank every shape unless themes are layered too — needs deciding, since themes overriding shapes is often desirable. |
| **`@scope` donut** (`@scope (.article-body) to (.collection-visualizer)`) | Expresses "style my body, but stop at a nested shape" literally. | Per-pair rather than global; each container must know its children. Requires reasonably modern browsers. |

Until one is adopted, the convention above (nested shape scopes to its own container root) is the
rule, and `tests/shape-nesting.test.js` is the guard.

**Full explainer + recommendation** (what a cascade layer actually is, the unlayered-wins trap, and
the `@scope` donut, written for someone who has not used either): see
`docs/superpowers/specs/2026-07-27-collection-pure-renderer-design.md` → "OPEN follow-on decision".

## What a room allows

A container declares which ACTIONS it permits on what it holds, the way it already declares
whether it preserves or overrides their look. This was missing until the locker needed it
(2026-09-24): a person's editor is the same everywhere in the haus, but the room decides what
that editor may do inside it.

- **Locker:** *add, open, fold*. **Never edit, never delete**: a letter is a sent thing, written
  once, and a response is always a new file (which is also what makes future margin notes
  reliable: they can anchor to text that never changes).
- **A made compass** (`bloob.haus/viz/<code>`): *edit* for anyone holding an edit link, *look*
  for anyone holding a look-only link; the maker can always edit and picks the link's kind. See
  "Editing together" below.
- **Open question:** the same shape in a different host may allow more. A locker at home might
  allow reordering or private annotations; the post office's does not. Decide when a home
  locker exists.

## Editing together (2026-12-01, the shared compass)

The first visualizer several people edit at once is the compass, made at
`bloob.haus/viz/<code>` (cloud `docs/DECISIONS.md` D6). It is the two-way lens of `ontology.md`
held by a shared host, and it splits into the three parts named there:

- **Storage** (cloud `app/src/lib/viz.ts`): the note's markdown, its revision number, and its last
  50 saved versions, each with who made it. Unlisted (core rule 6): plaintext, reachable only by its
  long link.
- **The room** (`viz-host.ts`): who is here and which point each person is at, whether it saved,
  the maker's share menu. It holds the
  lens in an iframe and speaks the three messages of a page another app can hold
  (`making-visualizers.md`), each carrying the revision the change started from. It saves 300 ms
  after the last change and asks for news every 2 s (15 s while the tab is hidden).
- **The lens**: the webapp's one-page compass, unchanged. It never knows it is shared.

**When two people change the same version**, the post office merges their markdown line by line
against the version both started from (`viz-merge.ts`, pure, the same for every visualizer
because every visualizer's note is markdown). Where both added list items (two names under
`Currently:`), both stay. Anywhere else the later save wins, and the other version stays in the
history.

**Not built yet:** a live connection instead of asking every 2 s. It would change only the route,
never the link or the data.

## Width preference

**A shape declares how wide it wants to be; the container and theme decide whether it gets it.**

This is the container-contents policy applied to layout — **not a new axis.** A `preserve` container
lets a nested shape take the width it asks for; an `override` container imposes its own. There is no
separate "width policy" to declare, for the same reason there is no separate styling policy.

| Value | Meaning |
|---|---|
| `prose` | The container's reading measure. The default for anything undeclared. |
| `wide` | Wider than the reading column — card grids, galleries, tables. |
| `full` | Edge to edge. |

**Declared in three tiers**, matching the model in open question #2:

```jsonc
// manifest.json — the shape's default
"width": "wide"
```
```yaml
# fence or ::: settings — the instance override
width: prose
```

**Precedence:** instance > shape default > `prose`. **The theme is the final arbiter** — it defines
how wide "wide" is. **Unknown values fall back to `prose` silently**, like an unknown `bloob-shape:`.

### Degradation is the default state

The theme opts in by defining `--shape-width-wide`. Until it does, `wide` resolves to the prose
measure and the page renders exactly as it did before the contract existed. That property is what
allows a shape to default to `wide` without touching any theme that has not adopted it — `collection`
does exactly this, and melt, marbles-pouch, warm-kitchen and buffbaby were unaffected.

Mechanism lives in `lib/visualizers/article/styles.css` (breakout via `width` + `margin-left: 50%` +
`translate`, clamped to the viewport so a wide shape can never cause horizontal overflow). Phones
disable the breakout entirely. Guarded by `tests/shape-width.test.js`, which asserts both directions
— a wide child really is wider **and** prose siblings are not dragged with it.

Spec: `docs/superpowers/specs/2026-07-28-shape-width-contract-design.md`.

## Placement systems

Content placement is a property of the shape. Different shapes use different placement systems; a shape declares which one(s) it supports. Authors and AI use whatever the shape provides.

The five systems identified so far (more may emerge as shapes are built):

| System | Description | Best for |
|--------|-------------|----------|
| **Flow** | Order in the markdown determines layout (grid, stack, or sequence). | Most shapes. Default assumption. |
| **Slots** | Named positions: `slot="top-shelf-left"`, `slot="north-wall"`. | Structured containers with fixed zones. |
| **Regions** | Semantic zones: `region="sunny"`, `region="deep-water"`. | Human-friendly; maps to shape's character. |
| **Coordinates** | Explicit `x/y` or `x/y/z`: `pos="120, 340"`. | Spatial canvases; precise layout; AI-friendly. |
| **Relational** | `near="the cactus"`, `between="A and B"`. | Natural-language authoring; loosely positioned. |
| **Sorted** | Order derived from a field, named by the container (`sort: postmark` / `date_created` / `date_updated`). No position is authored. | Containers whose contents arrive over time: the locker (its first user, 2026-09-24). |

**Multiple authoring paths:** a shape can accept more than one placement system for the same authoring goal. A garden's primary system might be regions (human-friendly); it could also accept coordinates (AI-friendly) for precise override. Same shape, two valid paths.

**Placement is recursive:** placement only matters when a shape is in its open state. A closed shape is placement-free — it is just its icon in the parent's space. But open it and you enter its own placement universe, which can contain its own placed shapes, each of which has their own. A city contains placed house icons (closed); open a house and its rooms are placed inside; open a room and its furniture is placed. Each level is its own coordinate system. This is the scenegraph pattern from game engines, emerging naturally from the shapes architecture.

**Current default:** most shapes use flow. Slots and regions are the next-most-authorable. Coordinates and relational require more renderer work. Build flow first; introduce others as specific shapes need them.

## Composability and extraction

Any inline `:::` block can be promoted to its own file (file-scope). The system doesn't force the choice — the author decides when an inline shape earns its own life.

Open authoring patterns:
- Author inline first, promote to file-scope later when the thing grows
- Author as a file, transclude inline elsewhere via `[[wikilink]]`
- Mix both freely — the wikilink appears in the parent as the referenced shape's closed-state visual

The future Obsidian plugin may provide an "extract" gesture — possibly "give it a life of its own" — that promotes a `:::` block to its own `.md` file and replaces the original with a wikilink. The shape is the same thing at both scopes; scope is just where it lives.

## Locking — the outside and the inside (decided 2026-09-18)

**Two words** (Leon, 2026-10-25): **lock** means encrypted, reversible with a key. **Seal** means
the one-time first opening: a letter nobody has opened yet is sealed, and tearing it open (three
taps) breaks the seal for everyone holding the link. Code keeps its older names on purpose: the
`sealed-*` file keys and the manifest's `sealable` mean *locked*.

A file has an **outside** (its frontmatter — the *envelope*) and an **inside** (its body). Private
things in the cloud are stored **locked**: the body is encrypted, the envelope stays plaintext. A
locked file is still a markdown file — same frontmatter, ciphertext where the prose was. The full
mechanism (doors, keys, escrow) is a cloud concern and lives in
`bloob-haus-cloud/docs/architecture/letters-and-envelopes.md`. What belongs to the *shape* contract
is one rule and one function:

- **Lockable is a capability, not a permission** (manifest key: `sealable`). A shape can be locked
  only if it can draw its closed state from the envelope alone. The server draws closed states
  (previews, `og:image`, inbox rows, a locker's spine) with no key and no body. A shape whose closed
  state needs the body (garden's canvas flatten) is not lockable until it attaches an envelope-only
  closed state at lock time. Locking is decided per **file** (a public page is never locked; a
  letter in the post office always is); the shape only says whether it *can* be.
- **`renderClosed(envelope) → HTML string`** — pure, the closed-state face. **One input: the
  envelope.** Door facts reach it **as envelope keys** — the post
  office stamps `date_postmarked`, `fetched` and `opened` onto the served copy before anything
  renders, so an opened envelope looks opened without a second channel of truth. One input means the
  page and the downloaded `.md` cannot disagree, and it is the stricter reading of
  `visualizers.md`'s pure-renderer standard ("three hosts... differ only in where the data comes
  from"). The `letter` shape is the first to fill this.
- **The inside, when the host holds it** (2026-11-16, Leon's feedback on the paper in an opened
  envelope). The letter's faces take one more, optional input: `inside`, `{ html }` or
  `{ lines }`. It does not loosen the rule above, because it can only show where the body is
  already open to read: on the paper of an envelope that is torn open, in the reader's browser
  after unlocking (the same line the engine draws for `closed.html`, which gets `{{ firstLines }}`
  only while the note is open to read). A sealed face ignores it, and `renderEnvelopeSvg`, the
  link preview's picture, does not take it at all; tests pin both. With `html` the part of the paper
  that sticks out carries the letter's beginning as real text, a teaser, set as a small copy of
  the open sheet's top (a true miniature: small when the envelope is small, like an object further
  away). The words fade out just above the torn edge so no line is sliced; inside the envelope the
  paper shows through the glassine **blank**, and nothing ever crosses the envelope's own words
  (Leon, 2026-11-16). The paper is folded like a real letter: as long as the letter, never longer
  than the envelope.
  With nothing passed, every face is exactly what a server with no key draws.
- **Transitions are renderer output too** (2026-10-02, cloud backlog U17). The letter also exports
  `renderTearing(envelope, tears)`: the frames between closed and open, pure, same single input plus
  how far along the movement is. The **host counts the gesture** (three taps); **the renderer draws
  every frame**, so a third host gets the same tear for free. A transition is not a state: it never
  writes to the envelope and never says "opened". Only the host's finished gesture opens the letter,
  and only then does the office stamp it.
- **The outside is one SVG, words included, so a printer draws the same thing** (2026-11-15). The
  letter's closed face (`renderClosed`) is a single SVG: paper, grain (feTurbulence), flap lines,
  stamp, postmark, and the writer's words as real SVG `<text>` (selectable, read by screen readers;
  decoration `aria-hidden`). Words wrap by counting characters, exact for a monospaced font, so no
  browser is needed to lay it out; the envelope grows instead of cutting. The page styles it with the
  look's tokens; `renderEnvelopeSvg(envelope)` is the same face with the look written in, and the
  cloud's link preview rasterizes it with resvg and a bundled font (`lib/preview/svg-print.ts`). This
  is "three hosts, one renderer" (`visualizers.md`) for a closed state: a static site builder can make
  the identical picture at build time. The builder face keeps HTML inputs over the shared paper.
- **A second face is renderer output too** (2026-11-15). The letter exports `renderBack(envelope)`:
  the same envelope turned over, pure, same single input (plus the tear so far, like
  `renderTearing`). It is the envelope's **own back**, not the front seen through the paper (Leon,
  the same day, after trying that): the flap lying on the body, the pocket's seams, a small seal
  with a lock where the flap closes, and the office's line, "bloob haus · encrypted post office".
  Nothing of the writer's is on it, it adds no words for the ear and is a picture only
  (`aria-hidden`), and it is in the front's state (sealed, torn so far, opened). The **host** owns
  the turning and paints whichever face is toward the reader: in the cloud app that is
  `shapes/letter/TurningLetter.tsx`, used by a letter alone in its locker and by the counter for the
  letter just folded. A host that does not turn things never calls `renderBack`.
- **A transition can be the look's own keyframes, started by the host** (2026-11-15). Taking the
  paper out of the letter is drawn in the letter's `styles.css` (`bh-takeout`, transform and opacity only). The
  host says *when* by putting `data-bh-taking` on anything around the envelope, and *how far* the
  open sheet lies below (`--bh-take-to`, in the envelope's own `cqi`); it may hold the open sheet
  back with `--bh-paper-wait` / `--bh-paper-from`. Same split as the tear: the host counts and
  times, the shape draws every frame.
- **What goes on the envelope is authored as outside.** A sender chooses what the world may see
  (`to`, `from`, `date`, a subject). Nothing is derived from the inside for display — filenames,
  previews, and search over locked files use the envelope only.

Consequence for the two rendering hosts: the site builder renders public files, open state, at
build time. The cloud app renders locked files' *closed* state on the server and their *open* state
in the browser after unlocking — through the same pure renderer (see `visualizers.md` → "three hosts,
one renderer").

## Step one: template shapes (2026-11-02)

The simplest kind of shape is a folder of plain files, no code. Built by the engine at
`lib/visualizers/_engine/` (design: `docs/superpowers/specs/2026-11-02-base-haus-design.md`).

```
note/
  manifest.json   "format": "template", plus switches for shared behavior (opens, remembers, ...)
  schema.md       the promise in words: settings, examples, the AI card
  open.html       the inside (required)
  closed.html     the outside, only when it looks different from the inside
  style.css       the look, theme tokens only (docs/architecture/tokens.md)
```

- **Blanks, not logic.** Templates use `{{ title }}`, `{{ heading }}`, `{{ subtitle }}`, `{{ image }}`,
  `{{ color }}`, `{{ firstLines }}`, `{{ yaml.<key> }}` (escaped), and `{{ body }}` / `{{ inside }}`
  (HTML). No ifs, no loops, so a template from anyone is safe to run anywhere (`fill.js`).
- **A name is not a heading** (2026-11-14). `{{ title }}` is always there: when a note has no
  `title:` and no heading, the host makes one from the filename, because the tab, search, links and
  rooms need a name. `{{ heading }}` is the title only when its writer gave one, empty otherwise
  (the host marks the made-up name `title_from_filename`). Use `{{ heading }}` where showing the
  name would invent a heading the writer never wrote (the note's `<h1>`, hidden while empty) and
  `{{ title }}` where the object just needs a name (a closed look, a share card). Leon: a note
  "should have no title if there is no title in the body".
- **The outside-only rule, by construction.** `deriveBlanks` (`blanks.js`) sorts a note into
  outside (frontmatter) and inside (body). A locked note can't be read and a sealed one shouldn't
  be, so both get no inside at all. `closed.html` never receives `{{ body }}`; it gets
  `{{ firstLines }}` and a body image only while the note is open to read. An image the builder took
  from the body is marked `image_source: body` and counts as inside.
- **No `closed.html`** means the closed look is the open one at 0 (a sticky note, a rolled note's
  tip). When such a note is locked or sealed, the engine draws a quiet outside look with its title.
- **Transitions are one number.** `renderObject` (`render.js`) writes one `.bloob-object` with a
  closed part and an open part, starting open (`data-state="open"`, `--open:1`) so a page without
  script shows everything. The browser toolbox counts the gesture and moves `--open` from 0 to 1;
  the shape's CSS draws every frame from it. Same idea as the letter's `renderTearing`.
- **Shared behavior is switched on, not copied.** Manifest keys `opens`, `remembers`, `arrives`,
  `shares` become data attributes the toolbox reads. A shape brings its own `browser.js` only for
  what is truly its own.

## What a complete shape carries

A shape has **one core** (the saved data) and up to two faces over it: a **renderer** (read) and an
optional **builder** (write — a GUI that authors the core; see `ontology.md`).

```
lib/visualizers/[name]/
  manifest.json       required — identity, type, defaultLayout (file-scope only), authors[]
  schema.md           required — human + AI readable contract (settings, examples, builder, authors)
  index.js            renderFilescope shapes only — build-time transform() and/or renderFilescope()
  browser.js          when needed — runtime rendering from graph.json or DOM
  styles.css          when needed — scoped CSS using theme CSS tokens (see "Token-based styles.css" below)
  layout.njk          file-scope shapes only — default page layout template
  assets/             when the shape ships its own static files (icons, sprites) — copied into build
                      output like JS/CSS; NOT served from a central CDN (keeps sites self-contained)
  builder/            when the shape has a GUI author (a "shape builder") — reads AND writes this
                      shape's core format. Preferably a single self-contained, file://-openable
                      index.html, because that is the easiest thing for someone else to fork. But
                      see "where portability actually matters" below: a framework build (the cloud
                      app's letter builder is React) is acceptable where the host already has one.
                      What must stay portable is the RENDERER, not the GUI.
```

First shapes to use the new folders: `scene-nav` (`assets/` and `builder/`) and `garden`
(`assets/`; its builder is in progress in its creator's own repo).

### Where portability actually matters (2026-09-20)

The "someone builds an HTML/JS/CSS visualization and it becomes a bloob shape fast" story depends on
the **renderer** being portable — pure, framework-free, data in and an HTML string out, runnable in
Node, in a browser, or in a standalone playground. That is what `visualizers.md`'s three-hosts
standard buys, and it is where the requirement belongs.

A shape's **builder** (its authoring GUI) is a different job with different pressures: it must be
genuinely good to use, on a phone and on a computer. A self-contained `index.html` remains the ideal
because it forks easily, but a framework is acceptable where the host already carries one — the
cloud app's letter builder (`app/src/shapes/letter/EnvelopeFields.tsx`) is React, drawing through a
renderer that is pure and has no framework at all (`lib/visualizers/letter/renderer.js` here since
2026-11-16; the cloud carries a copy). Leon, 2026-09-20: *"react is JS so
it's part of html/JS — we just need to have a good interface, and it needs to work on phone and on
computer."*

The test to apply: **could a third party render this shape without our stack?** If yes, the contract
is satisfied, whatever the editor is written in.

### Locking what comes from a person's own repo

Content reaches a haus two ways, and they do not have the same provenance:

1. **Pushed from the author's own GitHub/Obsidian** — the author holds the source and may overwrite
   it with the next push.
2. **Authored in bloob haus cloud** — the cloud holds it.

**What is settled:** private is always locked, whichever way it came (core rule 6), and the seal,
the one-time first opening, belongs to sent things (`ontology.md` → "Sent things and kept things").
A repo-backed page is a kept thing: it can be private, and then it is locked, but it has no seal.
Sending it to someone means packaging a copy as a letter, which was Leon's own instinct: *"I could
always package it as a full letter and encrypt the body"*.

**What is open:** how a private page pushed from a person's own repo gets locked again on every
push. It is decided when that way back is built (the GitHub plug, `ontology.md` → "A lens that runs
both ways").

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
- [ ] `styles.css` uses only CSS token contract variables (see "Token-based styles.css" below)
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

## Shape-named blocks — a shape may own its parsing

The `:::settings` path above assumes per-instance configuration is YAML key/values. That is the
**default, not a law.** A shape whose body syntax is not valid YAML declares a **shape-named block**
(`::: garden`) and parses it itself:

- The block is the shape's **single source of truth** — configuration *and* content in one surface.
  For full-page `chrome: none` shapes this includes identity metadata (`title`/`author`), with
  frontmatter carrying only `bloob-shape:` (see `ontology.md` → "Configuration and content are one
  surface" for the reconciliation).
- The parser lives in the shape's own `index.js`. **Only fence-boundary discovery is shared** — find
  the opener (`:::` + name), find the matching closer, depth-aware, tolerant of trailing whitespace.
  Everything inside is the shape's grammar, documented in its `schema.md` (fence-format +
  parsing-rules sections).
- **Why not force YAML:** garden's element list (`- mature-tree "Title" @240,225` + nested page
  bullets) parses as a YAML *sequence*, not the mapping consumers expect — and tab-indented children
  are illegal YAML and throw. Real shapes have real grammars.
- Parsing rule worth copying: **never hardcode a tab width.** Treat any deeper indentation (tabs or
  spaces) as nesting, so the format survives Obsidian's tab/space setting.

`garden` is the precedent (see its `schema.md`). Shapes with plain key/value knobs should keep using
`:::settings` — don't invent a grammar you don't need.

## Authoring & resolution conventions

These apply to **every shape that carries links or images** (scene-nav, garden, …), so they live
here once. Full rationale: `docs/implementation-plans/2026-07-21_scene-nav-builder-rework-and-resolution.md`.

1. **Dual link syntax, always.** A shape accepts **both** wiki `[[name]]` and markdown `[label](target)`
   for images *and* note-links. Wiki is auto-enabled and handled gracefully (many authors use only
   wiki); it carries no inline label, so the label comes from a nested `label:` attribute (or defaults).
2. **Basename-first resolution (the Obsidian model).** Refs resolve by **bare name, no folder**; a
   folder is added only to disambiguate when two files share a name. Full/relative paths stay valid.
3. **A shape resolves its own refs when the general pass can't.** If a shape's grammar uses link forms
   the general preprocessor skips (e.g. `[alt](x.png)` without the `!`, chosen so Obsidian doesn't embed
   and clutter the source), the shape resolves them itself. Raw refs are the source-of-truth; resolution
   is a **render-time projection**, never written back — so a builder can round-trip the exact grammar.
4. **Refs are stored decoded and emitted encoded.** Parsers accept **both** literal spaces
   (`Contact us.png`) and `%20`, and hold the **decoded** form in the model, so basename resolution
   never has to think about encoding. Anything that *writes markdown back out* — a builder's export,
   a serializer — emits the **percent-encoded** form, because a raw space terminates a CommonMark link
   destination and the link does not resolve in Obsidian's editor. One emitted string then works in
   both hosts.
5. **Tri-state + boolean vocabulary (all shapes).** Optional attribute: **absent → default**,
   **`false`/`off` → disable**, **`true`/`on` → enable**, **other value → override**; `false`/`off` and
   `true`/`on` accepted case-insensitively so authors don't hit syntax errors. Distinct from **bare
   flags** (`- background`, `- flipH` → true) and **keyed values** (`- at: x, y`).
6. **A write-face (builder) emits authorable output that round-trips.** Whatever a builder produces
   must be something a human could have typed and that re-parses + re-renders identically. This is
   the backward direction of the two-way lens (`ontology.md` → "A lens that runs both ways"), so it
   holds for every visualizer you can edit through, builder or not, and for every writer: a person,
   a group, an agent. It preserves
   the authored **target** granularity (full path stays full path; basename stays basename; spaces are
   percent-encoded per #4). **Note-links (`goto`) are preserved verbatim, with one exception** — the
   exact `[label](note.md)` or `[[wiki]]` the author wrote is kept, but **a space inside a
   markdown-link target is percent-encoded**, because a raw space terminates a CommonMark link
   destination and the link would not resolve in Obsidian. **Wiki-links are never re-encoded** —
   `[[an evening with melt]]` is Obsidian's own syntax, where spaces are legal and `%20` would make it
   hunt for a file literally named `an%20evening...`. (scene-nav does the verbatim capture via a
   pre-resolution `data-vis-raw-source`; see its schema.md.) **Image refs**, which carry no separate
   label, are emitted in markdown `[alt](target)` form.

7. **A link's tab is decided by origin, not by the shape.** A shape that navigates on click
   opens **the same tab for a target on this site** and **a new tab for one off it**. Staying
   in the tab is the correct default for internal navigation — a site that spawns a tab per
   click is the bug, not the feature. An explicit per-element `newTab: on/off` (tri-state, per
   #5) overrides it, and *absent means absent*: nothing is written to the markdown until the
   author actually chooses. Reference implementation: `lib/visualizers/scene-nav/link-target.js`
   — pure, with the current origin **injected**, so the runtime, the builder's live preview and
   the tests all reach the same answer.
   - `mailto:`/`tel:` count as same-tab: the OS handler takes over and the page stays put.
   - A scheme-less `example.com` is indistinguishable from a relative path and routes as
     **internal**. A builder should say so rather than guess (scene-nav's does).
   - An **exported embed inverts the default** to new-tab: it sits on someone else's page,
     where navigating the host away is never wanted.

8. **A mobile layout inherits desktop by default.** A shape with a responsive/mobile variant treats
   mobile as identical to desktop **unless the author establishes a divergence** — an explicit mobile
   aspect-ratio, or per-element mobile position overrides. No divergence → mobile == desktop (same
   ratio, same positions). A builder should surface this state plainly ("same as desktop" vs
   "customized") so an author never sees a silently-broken mobile view they didn't create.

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

## Shapes vs. callouts — the boundary

`:::` blocks and `>` callouts coexist in the same content; they serve different purposes and don't compete.

- **`:::` shapes** — substantial containers with internal structure, their own placement systems, their own translation functions, their own renderers. A pond, a garden, a foldable, a book, a research-collection.
- **`>` callouts** — small, atomic annotations that decorate prose. A side-note, a warning, a pull-quote, a tip.

**Mental test:** if the thing has internal structure worth declaring (nested items, settings, placement), it is a shape (`:::`). If it is a styled annotation sitting next to prose, it is a callout (`>`).

```
> [!note]
> This is a callout. A styled annotation. Not a shape.

::: foldable
## A section worth collapsing
Content with real internal structure. A shape.
:::
```

Callouts are drawn by one small visualizer, `callout` (`lib/visualizers/callout/`): any `[!type]` (note, tip, question, warning, danger, success, quote, example, ...) becomes a soft box with a title, tinted by its kind, and an ordinary quote stays a quote. It is one visualizer for every kind, not a shape per kind. If a callout kind starts wanting internal structure beyond styled prose, that is the signal to promote it to a shape of its own.

**One observation worth noting:** Obsidian's foldable callouts (`[!note]+` / `[!note]-`) already do the closed/open state move at annotation scale. The `+`/`-` suffix convention in the shape architecture is a direct echo of something Obsidian users already know.

## Token-based `styles.css`

Shapes ship their own `styles.css` using **only** the CSS token contract as variables. This means the shape's styles work correctly in any theme that implements the token contract — no theme-specific overrides needed.

Required tokens used by shapes (all themes must declare these — see `docs/architecture/themes.md`):
```
--accent-color    --bg-color    --text-color    --border-color    --card-bg
--font-body       --font-heading
```

Optional tokens shapes can use with safe fallbacks:
```
--article-width   (shape default: 820px)
--spacing-xs/sm/md/lg/xl
--border-radius   --border-radius-sm
--nav-height      (for fixed-nav offset — theme's responsibility to declare)
```

**The override pattern for theme-specific adjustments:**
Shape CSS is copied to `src-*` as part of the build. Themes apply overrides in their `main.css` using the shape's class names:
```css
/* AE theme — offset article-page for fixed nav bar */
.article-page {
  padding-top: calc(var(--nav-height) + var(--spacing-lg));
}
```
This keeps the shape portable while letting themes fine-tune without forking the shape's template.

**CSS cascade rule — no shorthand properties for theme-overridable values:**
Shape CSS must not use shorthand properties (e.g., `padding: ...`) for any value a theme might need to override individually. Split them into named individual properties with token fallbacks. Without this, a theme's `:root` override of `--article-padding-top` won't apply if the shape's shorthand sets all four padding sides in one declaration — cascade order makes the shorthand win.

```css
/* wrong — shorthand blocks per-property theme overrides */
.article-page {
  padding: var(--article-padding-top, 2.5rem) var(--spacing-md, 1.5rem);
}

/* correct — each property is independently overridable */
.article-page {
  padding-top: var(--article-padding-top, var(--spacing-lg, 2.5rem));
  padding-bottom: var(--spacing-lg, 2.5rem);
  padding-left: var(--spacing-md, 1.5rem);
  padding-right: var(--spacing-md, 1.5rem);
}
```

Similarly, any color that a theme might want to vary per-use should be its own named token with a generic fallback — e.g., `--article-title-color` falling back to `--text-color`. Don't hard-code a single token where a shape-specific override slot is useful.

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

## Current shape status

| Shape | Type | Complete? | Builder | Gaps |
|-------|------|-----------|---------|------|
| `article` | layout-only | ✓ | — | First layout-only shape; reference implementation |
| `collection` | hybrid | Partial | — | Phase 1 (metadata mode) shipped: cards, list, slider, bubbles, marbles display modes. Phase 2 (Pagefind full-text) deferred — needs browser testing. No `layout.njk` yet (file-scope use emits runtime placeholder only). |
| `folder-preview` | hybrid + file-scope | ✓ | — | — |
| `foldable` | markdown plugin (`## >` / `## ^` headings) | ✓ (2026-10-26) | — | Folds at build time as `<details>`, so it works without script and folded text stays searchable; closed folds show round previews of the cards they hold. |
| `garden` | hybrid + file-scope | In progress | ✓ `builder/` | External creator's shape (Odalys Benitez), converted in its own repo — `schema.md` done; renderer + builder in progress. Plan: `bloob-haus-cloud/docs/implementation-plans/2026-07-13_garden-shape-and-builder.md` |
| `rss-feed` | file-scope | Partial | — | Missing `layout.njk`, `schema.md`, `styles.css` |
| `cells` | one page (rung 0), reads one note or a whole haus | ✓ as a page, at `bloob.haus/visualizers/cells/` (2026-11-25) | ✓ in the page: its tool belt (edit words, add a cell, add a note, tie two cells) writes the note | Any note of nested bullets as living cells; `##` headings are centres. Takes its note from its example, `?note=`, an embedding host (three messages, `making-visualizers.md`) or a paste. Its card sits on the catalog's "Pages you open" shelf (2026-12-01). Not yet: a pure `parse`/`render` (rung 1), a closed view (rung 2). |
| `compass` | one page (rung 0) | ✓ as a page, at `bloob.haus/visualizers/compass/` (2026-12-01) | ✓ in the page: write on each point's paper, add points (dragged around the rim, snapped to 5°), add roles, add your name | A group's shared page: `#` headings are points on a compass, `##` inside a point are roles with `Aim:` and `Currently:`. Takes its note from its example, `?note=`, an embedding host or a paste; keeps changes in the visitor's browser. Its tool belt sends notes with their context to the post office. Made compasses are edited together at `bloob.haus/viz/<code>` (2026-12-01, see "Editing together"). |
| `card-preview` | build-time | Partial | — | Missing `schema.md` |
| `checkbox-tracker` | runtime | Partial | — | — |
| `callout` | hybrid (`> [!type]` quotes) | ✓ | — | Callouts as in Obsidian and GitHub: a soft box with a title, tinted by its kind. An ordinary quote stays a quote. |
| `citations` | runtime (CSS-only) | ✓ | — | — |
| `circular-nav` | hybrid | Partial | (in-page `debug: on` mode) | Missing `schema.md` |
| `fridge-magnets` | hybrid | Partial | — | Missing `schema.md` |
| `graph` | hybrid | Partial | — | Missing `schema.md` |
| `heading-and-paragraph` | build-time | Partial | — | Missing `schema.md` |
| `image-grid` | build-time | Partial | — | Missing `schema.md` |
| `image-text` | build-time | ✓ | — | — |
| `ken-burns-zoom` | unknown | Incomplete | planned (its builder still sits in `lib/magic-machines/ken-burns-zoom-builder/`, not moved into the shape yet) | Missing `manifest.json` entirely |
| `latex` | runtime | Partial | — | Missing `schema.md` |
| `letter` | file-scope, lockable | **Built. Its drawing code lives here**, in `lib/visualizers/letter/` (moved 2026-11-16 from `bloob-haus-cloud`, where it was born 2026-09-20; decision: one home for drawing code, cloud `docs/DECISIONS.md` 2026-11-16) | ✓ in the cloud: `EnvelopeWriter.tsx` / `EnvelopeFields.tsx` (React) | The first shape with a real closed state (the envelope) and the first lockable one. **`renderer.js`** (pure, no imports, typed with JSDoc): `renderClosed(envelope, inside?)`, `renderTearing(envelope, tears, inside?)` for the three-tap tear, `renderBack(envelope, tears?, inside?)` for its other side, `renderEnvelopeSvg(envelope)` (the same face with its look written in, for a picture printer), and `renderEnvelopePaper` / `renderStamp` / `FLAP_LINES` for a builder that writes on the same envelope. **`paper.js`** (pure, imports only markdown-it): the open sheet, `renderPaper(envelope, markdown)`, and the letter's markdown rules, `renderPaperBody` (raw HTML as text, an image as its alt text, links `rel=noopener`). **`styles.css`**: the glassine look, its own `--bh-*` tokens each with a fallback, so any host draws it. **`index.js`** is this repo's glue only: `renderNote({ data, body })` draws a whole note as envelope plus paper for the visualizer editor (listed at `bloob.haus/visualizers/letter`, starter note `lib/visualizer-editor/examples/letter.md`). Tests beside it (`letter.test.js`, ported from the cloud's). The outside is one SVG with the writer's words as real text; the tear is seeded from the envelope, so each letter tears its own way, always the same way; the timing is drawn as the stamp; everything written wraps and the envelope grows; the status is screen-reader text. The paper is plain: only what the writer typed, no greeting or signature made from the envelope. Since 2026-11-16 the part of the paper that sticks out of a torn-open envelope can carry the letter's beginning, and the paper is folded to fit (see Locking → "The inside, when the host holds it"). **On a haus** (2026-11-16): the site builder draws a vault note with `bloob-shape: letter` through `renderFilescope(settings, body, { frontmatter })` as the envelope above and its open paper below, no script. The envelope there carries a **fixed list** of keys and nothing else from the frontmatter: `to`, `from`, `intention`, `need`, `timing` (the stamp) and `envelope_note` (free text, a string or a list); the list lives in `index.js` (`ENVELOPE_KEYS`), not in the pure renderer, so the post office's envelopes keep every key their writer typed. A typed line break (a YAML block, or list items) is a new line on the envelope, in the printed SVG too. No office postmark on a haus (the postmark is the office's credential); the paper's date line says "written … · updated …" from `date_created` / `date_updated` (the latest of a list), an optional `dates` input of `renderPaper`. On a theme's surface the letter's paper and ink follow the theme's tokens, so day and night come with them. **`state:` on a haus** (2026-11-16): `sealed` (the whole envelope; three taps on a real "Tear open" button, the same `renderTearing` frames as the post office, then the paper is taken out), `opened` (already torn, the paper's first lines sticking out; one tap on "Open"), or `unfolded` (the default, also for a missing or unknown value). The built HTML is always the whole letter, unfolded, so no-script readers, screen readers and search engines get the words; the letter's `browser.js` (imports only `renderer.js`) folds it on load, unless this browser already opened it (localStorage, keyed by the page's path; nothing breaks when storage throws). It appears whole: a line of script inside the letter marks it before paint, it waits unseen until folded (`is-assembled`, `BloobObjects.assembled` when the engine is there), and shows after 3s anyway. `state` is never on the envelope. **Sealed on a haus is a ritual, not privacy: the words are in the page.** Real locking is the post office's. **Not done yet:** the post office still draws from its own copy until its deploy copies these files in (cloud backlog H2/H3), and does not use `browser.js` (H5). Locking, the tear's counting, the turning and lockers stay the post office's. |
| `locker` | holds letters; lockable closed state | **Built — in `bloob-haus-cloud`** (M4b, M5a 2026-09-24) | the room itself (React) | The first shape that holds other things. Settings in `_index.md` (`contents`, `sort`); pure helpers in `app/src/shapes/locker/`; closed state = one drawing for everyone on the page (D1), a glassine SVG since 2026-11-12 (`renderLockerArt()`, no input); its link preview (2026-10-02, drawn since 2026-11-14) is the same glassine drawing (`renderLockerPicture()`, the page's SVG with its look written in, since a picture printer has no stylesheet) with the locker's NAME painted on the door, still D1-safe because the name comes from the address, never a lookup. The preview engine has two printers: `printTextArt` (character art in, PNG out) and `printDrawing` (a closed state's SVG plus the words to set on it, PNG out). That is the preview engine's contract: a shape's closed state as lines or SVG in, picture out. Your lockers (the list) draws each locker with the same art, every name that arrived in it on its door. Open state (the room): its letters stand on shelves filled from the bottom, oldest first, newest on the left, so time shows as letters being added (2026-11-12; placement is pure, `shapes/locker/shelves.ts`). Contents from `[[links]]` (M5b) not built. |
| `marble` | template (rung 2) | ✓ (base haus, 2026-11-02) | — | A glass marble: closed, it holds its picture bent through glass; click it and its page pours out. Drawn by the engine on themes with `objects: true` (bloob-haus-26, leons); elsewhere `page.njk`. |
| `note` | template | ✓ (base haus, 2026-11-02) | — | A note hanging from its top edge, the rest rolled up below; click to unroll. No `closed.html`: its closed look is its open one at 0 (the rolled tip). Same theme rule as `marble`. |
| `page-preview` | runtime | Partial | — | — |
| `page` | — | **Not a shape** | — | A bare NAME with no `lib/visualizers/page/` package, so `bloob-shape: page` resolves to nothing and the layout comes entirely from the step-5 fallback. It works on ordinary pages only by coincidence (that fallback *is* `page.njk`); on an `index.md` the same declaration lands on `base.njk` and the page loses its column and title. Four divergent theme-local `page.njk` files back it. **Prefer `bloob-shape: article`** — a real layout-only shape. If `page` should become real, add `lib/visualizers/page/manifest.json` with `defaultLayout: layouts/page.njk` and NO `layout.njk`, so each theme keeps its own. |
| `photo-grid` | build-time | Partial | — | — |
| `quotes-stack` | hybrid | Partial | — | Missing `schema.md` |
| `scene-nav` | hybrid | ✓ | ✓ `builder/` (debug-mode overlay; `:::` block + Shopify embed exports) | v2 nested-bullet grammar; code fence deprecated |
| `search` | hybrid | Partial | — | Missing `schema.md` |
| `services` | build-time | Partial | — | Missing `schema.md` |
| `slideshow` | build-time | ✓ | — | — |
| `tags` | hybrid | Partial | — | Missing `schema.md` |
| `testimonials` | hybrid | Partial | — | — |
| `vinyl-sleeve` | template (rung 2) | ✓ | — | A record sleeve with its record inside: the sleeve turns, the record slides out, and the page with its music video opens below. |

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

## User-authored shapes & the marketplace (2026-07-07 — direction settled, mostly not built)

The long-term goal: **anyone (human or AI) can create a shape, test it, publish it, and any other
user can reuse a shape already published on the internet.** This aligns with the core "reuse what
already exists" value and turns a top-down taxonomy into a bottom-up ecology (see the conceptual doc
`bloobhaus-notes/.../2026-05-31-BLOOB-HAUS-SHAPES-ARCHITECTURE.md` → "The vault-local shapes folder
(decided)" and "autopoiesis"). Direction is settled; almost none of it is built. This section records
what to hold true *now* so the future stays cheap. Backend implications live in the Phase-3 doc
(`docs/implementation-plans/phases/phase-3/2026-07-06_webapp-backend-identity-architecture.md` →
"The extensibility & user-authored-code model").

### Naming — settled

Two distinct things, deliberately given coexisting names (a file and a folder can share a stem):

| Name | Kind | Holds |
|------|------|-------|
| `_bloob-shapes.md` | file (registry) | Table mapping `bloob-shape` → metadata (display_name, image, banner_text, description, `fastcomments`, `showvisitorcount`). The `_bloob-types.md` successor — see the bloob-shapes-unification plan. |
| `_bloob-shapes/` | folder (definitions) | One subfolder per shape: `manifest.json`, `schema.md`, renderer JS (`browser.js` / `index.js`), optional `styles.css`, optional `assets/` (shape-shipped static files), optional `builder/` (a self-contained GUI author), optional examples. The vault-local shapes folder. |

*(The conceptual doc calls the folder `/bloob-haus-shapes/`; we standardize on `_bloob-shapes/` to
match the `_bloob-*` system-file convention.)*

### Two authoring paths, one identical structure

A user can create/edit a shape **either** by editing the vault repo on-machine (Claude Code, or hand)
**or** by declaring/uploading it through the webapp UI. Both paths produce the **identical**
`_bloob-shapes/<name>/` layout, and the backend stores it the same way in Object Storage. This
sameness is what lets a shape port cleanly between Repo Mode and the webapp, and lets a shape be a
"folder you can zip, share, fork." **The build pipeline must scan both built-in shapes
(`lib/visualizers/`) and the vault's `_bloob-shapes/` folder** (local shapes win on name collision).
That pipeline scanning is not yet implemented — see open question #7 below and TECH-DEBT.

### The safety model — one hard line, for now

> **For now, user-authored shape code runs client-side only** (core rule 5), until there is a review
> system for shared code. Build-time renderers (Node, run in *our* build job) are reserved for shapes
> we authored or explicitly approved. Third-party & reused shapes are runtime-only (`browser.js`).
> Where their files are kept is decided when it makes sense; the line above is what keeps it safe.

- **Why the split:** `index.js` `transform()` / `renderFilescope()` run in the build job (your
  server). Untrusted build-time code there is the dangerous "run a stranger's server code" class.
  `browser.js` runs in the *visitor's* browser — same trust model as any website's own JS.
- **The one residual risk of reuse:** a shape authored by user A running on user B's site is
  XSS-as-a-service. Mitigate with the approval gate + CSP on hosted pages, and keep reuse
  provenance-visible.
- **Approval gate (V1):** shapes are published via **public GitHub pull request** —
  all code is public and auditable, Leon reviews & merges. A miner or exfil attempt is obvious in a
  diff. No open self-service upload of build-time/server code.
- **Provenance:** the webapp ledger records `author` + `approver` + `visibility` per shape so reuse
  is attributable and revocable.

Full untrusted-**build-time**-code sandboxing (isolated per-tenant jobs, zero ambient credentials) is
a **future TODO**, not needed while the client-side-only line holds.

**Builders sit on the safe side of this line.** A shape builder is client-side — it runs in the
author's browser, same trust model as `browser.js`. The one new surface: a builder that **saves to a
vault** makes authenticated network calls (the draft-to-vault promotion flow). That auth is the
platform's, invoked by the user's *own* session — not third-party code gaining credentials — but it is
why a reused/third-party builder must call only the platform's own save API, never arbitrary endpoints
(enforce with CSP on the builder page).

### `schema.md` is the contract — write the canonical template EARLY

This is the highest-leverage cheap task for the whole ecosystem (it's a template, not code) and it
resolves open question #3 below. It makes shapes human-consistent, AI-authorable, and MCP-wrappable.

- Every shape's `schema.md` follows one template (candidate sections in open question #3).
- **Serve schemas at stable URLs** (e.g. `shapes.bloob.haus/<shape>/schema.md`) so AIs can crawl
  them; expose "how to create a shape" via the **future MCP** — but the truth lives in `schema.md`,
  MCP is a thin wrapper.
- Do this in Phase 2 alongside the bloob-shapes-unification plan, before 20 shapes accrete
  inconsistent schemas.

---

## Open architectural questions (living section — refine as we learn)

These are unresolved by design. Work through them one at a time as shapes are built and real usage makes the right answers clearer. Last touched: 2026-09-18.

### 1. Chrome — what can a shape declare about its frame?

A shape is the painting. The site chrome (nav, footer, site header) is the frame. The painting should have an opinion about its frame — but the theme (the gallery) is ultimately sovereign over what frames it stocks.

**The gap:** shapes currently have no vocabulary for expressing a chrome preference. They either extend `base.njk` (full chrome) or would extend some hypothetical `bare.njk` (no chrome) — an implicit decision, not an explicit one.

**Candidate vocabulary:**
- `chrome: full` — standard nav + footer (default for most shapes)
- `chrome: minimal` — nav only, no footer
- `chrome: none` — bare HTML, no site UI (landing page, immersive canvas)
- `chrome: theme` — whatever the theme defaults to (equivalent to not declaring it)

**Open questions to settle:**
- Where does the chrome preference live? In `manifest.json` as the shape's default, overridable per-page via `:::settings` or frontmatter?
- Is `chrome:` a frontmatter key (page-level decision) or a settings-block key (shape-behavior decision)? Argument for frontmatter: it affects page structure, not just shape rendering. Argument for settings: it's shape-internal configuration.
- When the shape requests `chrome: none` but the theme doesn't support it, what's the fallback? Silent fall-through to full chrome?
- Is "chrome" even the right word user-facing, or is it too jargony?

**First real exercise:** `garden` declares `chrome: none` (a full-bleed, self-contained canvas).
Expect this shape to settle the mechanism.

---

### 2. The three-tier declaration model — who owns what?

There are (or should be) three distinct tiers where shape configuration lives:

| Tier | Where | What it holds | Who sets it |
|------|-------|---------------|-------------|
| Shape-level | `manifest.json` + `schema.md` | Identity, type, chrome preference, content policy, placement system, token deps | Shape creator (you or AI) |
| Instance-level | `:::settings` block | Per-page tuning of shape behavior | Content author |
| Page-level | YAML frontmatter | Stable identity metadata: title, date, tags, author, `bloob-shape:` | Content author |

**The conflict question:** when all three tiers disagree on the same key (e.g., shape default is `chrome: minimal`, page sets `chrome: full`, theme doesn't support `chrome: minimal`), who wins? Current intuition: theme is the final arbiter of what chrome exists; the page's explicit declaration beats the shape's default; unsupported chrome modes silently fall back.

**Open question:** does instance-level (`:::settings`) always beat shape-level default? Or can a shape mark certain settings as non-overridable?

---

### 3. schema.md — canonical template not yet written

Every shape's `schema.md` is the human- and AI-readable contract. For AI to reliably generate valid content for a shape, all `schema.md` files need to follow the same template. Right now they're missing for most shapes, and no canonical template has been written.

**Candidate sections for the template:**
```
## What this shape is
## What goes inside (allowable native contents)
## Settings (table: key / type / default / description)
## Fence format / grammar (shapes with non-trivial body syntax: what each line means)
## Parsing rules (how the shape parses its block — see "Shape-named blocks" above)
## Chrome preference (and override behavior)
## Width preference (prose | wide | full — see "Width preference" above)
## Content policy (override identity vs. preserve identity for contained shapes)
## Placement system (which system, vocabulary, defaults)
## Examples (complete .md file mockups)
## Translation behavior (what happens to non-native content)
## Closed-state visual (how this shape looks as an icon when referenced from elsewhere)
## Builder (does this shape have a GUI author? where it lives, what core it reads/writes,
##   and — if it exports markdown — confirmation that its output re-opens in Obsidian)
## Authors (creator name(s) + URL — an array; renders in the shape catalog)
## Assets (static files the shape ships, if any)
```

**Open question:** write the canonical template before building the next shape, or extract it from the first three complete shapes retroactively? Argument for writing it now: prevents inconsistency across 20 shapes. Argument for retroactively: real usage reveals what the template actually needs.

The **fence-grammar** and **parsing-rules** sections were proven necessary by `garden` — the first
shape whose block is not YAML. They were the two things that shape spent the most design effort on,
and the template had no home for either. Garden's `schema.md` is the reference implementation of both.

---

### 4. The settings contract — freeform or enumerated?

Currently `:::settings` is freeform YAML — any key is accepted, invalid keys are silently ignored. This is permissive but produces no feedback when authors make typos or use unsupported keys.

**Open question:** should `schema.md` enumerate all valid settings keys so that invalid ones can be warned on at build time? This would require the preprocessor to validate `shape_settings` against the shape's declared schema. Benefit: better author feedback. Cost: preprocessor needs to load and parse every shape's schema during build — performance and complexity concern.

**Current position:** freeform is fine for now. Revisit when invalid-key mistakes become a real pain point.

---

### 5. Closed-state rendering — in the contract, not yet everywhere

Every shape has two states: open (the full page when visited directly) and closed (the iconified form when seen from somewhere else). A shape gets its closed look one of three ways:

- **`renderClosed(envelope) → HTML string`**, pure, for code visualizers. The letter's envelope is the first. Drawn from the outside alone, so a locked file can still show it (see "Locking" above).
- **`closed.html`**, for template shapes (`marble`, `vinyl-sleeve`). With no `closed.html`, the closed look is the open one at 0 (the `note`'s rolled tip).
- **The wikilink pill** (`<a class="internal-link">`), for shapes that have filled neither.

Rooms on leons and peeks already draw pages by their closed looks. **Still open:** drawing a `[[wikilink]]` in prose as its target's closed look (the keystone in `ontology.md`), and the `schema.md` template's section "closed state: what the outside carries and how it is drawn" (question 3).

---

### 8. What markdown a shape lets through — and refuses

The site pipeline runs one markdown-it configuration (task lists, footnotes, attrs, containers) on
every page; a shape's `parser.js` only parses the shape's *own* block syntax. Nothing declares what
general markdown a shape supports, and nothing declares what it **refuses**.

**The gap (surfaced by the letter, 2026-09-18):** the letter accepts all general markdown, but for
privacy it must *refuse* raw HTML and remote images (a remote image is a read receipt). Those
refusals are the letter's real settings and have no machine-readable home. Today they live in code
in the cloud app (`note/render.ts`), and the post office's markdown-it lacks the site's plugins — a
letter with `- [ ]` or a footnote renders differently in the two hosts.

**Tentative position:** one shared markdown-it configuration is the baseline every shape gets; a
shape declares deviations in `manifest.json` (a `markdown:` block — `html: false`,
`images: alt-only`, …) and explains them in `schema.md`. Write it when the letter shape is built;
record the derivation in `shape-authoring-log.md`.

**Update 2026-11-16:** the letter is here now and its refusals moved with it, still as code
(`lib/visualizers/letter/paper.js`, explained in its `schema.md`), not as a manifest block. The
second half of the gap is unchanged: the paper has its own markdown-it, without the site's plugins.

---

### 9. Gestures: some actions ask for a deliberate movement (raised 2026-10-02)

The first one: a letter nobody has opened is **torn open in three taps**, each tap ripping the flap
further, instead of opened with one click. Why: the first opening stamps `opened` for everyone holding
the link, and Leon unsealed a letter he had written for someone else by accident. The movement is the
confirmation, and a nicer one than a yes/no dialog (inspired by Duolingo's tap-tap-tap).

Leon's question: is this "action step" part of the shape contract (declared, e.g. a manifest
`gestures: { open: tear-3 }`, maybe tuned per room), or does it live in the shape's own code?

**Current position: the shape's own code.** One shape has one gesture. Don't design the contract until
a second shape needs one; the reusable part already exists, because the frames come from the pure
renderer (see Locking → "Transitions are renderer output too"). Candidates that would make it two:
breaking a wax seal, opening a locker's door, signing something.

### 6. Lineage / shape inheritance — deferred

The conceptual doc mentions shapes can declare what shape they were forked from (`lineage:` in the contract). That's powerful: a `pond-of-marbles` could inherit marble rendering logic without copying it. But this is not in the current technical model at all.

**Current position:** deferred until there are enough shapes built that inheritance would actually reduce duplication. Don't design the mechanism until you have two or three concrete pairs of shapes that would benefit from it.

---

### 7. Making shapes easy for others to create

The longer-term goal is that anyone (human or AI) can create a shape by following a clear pattern. The things that need to exist for that to be true:

- [ ] Canonical `schema.md` template (see question 3)
- [ ] A "shape creator checklist" that covers all three types (inline, layout-only, file-scope) in one place — currently the checklists are scattered
- [ ] At least one complete reference shape per type: `article` (layout-only ✓), need one for inline-only, need one for file-scope
- [ ] `schema.md` filled in for those reference shapes so there's something to imitate
- [ ] Clear documentation of what CSS tokens a shape can safely use (partially done in "Token-based styles.css" above)
- [ ] Documented: how a vault-local shape in `/bloob-haus-shapes/` gets picked up by the build pipeline (not yet implemented — see conceptual doc)
- [x] A one-page guide for writing notes a shape can read later: `writing-notes-for-shapes.md` (2026-10-25)

The vault-local shapes folder (defined in the conceptual doc) is the gateway to shapes becoming a community thing. Nothing in the current build pipeline supports scanning a vault's shape folder yet. That's the missing technical piece between "creator" shapes and "user" shapes.

---

### 10. Canvas: placement in a file Obsidian already edits (raised 2026-10-23, undecided)

Leon, 2026-10-23: many of his visualizers "are actually a canvas", and working with Obsidian's
Canvas can be very important and useful. **He is not yet sure how to integrate it.** Recorded so the
next session starts here instead of re-deriving it. Consider canvas whenever placement, rooms,
the haus, or a coordinate-based shape is on the table.

**What a canvas is.** Obsidian's `.canvas` file is **JSON Canvas**, an open spec (jsoncanvas.org,
MIT): `nodes` — each `text`, `file`, `link` or `group`, with `id`, `x`, `y`, `width`, `height` and an
optional `color` — and `edges` (`fromNode` / `toNode`, optional sides, ends, `label`, `color`).

**The pattern nobody had named.** Three shapes each invented their own coordinate grammar: garden
(`- mature-tree "Title" @240,225`), fridge-magnets (`[word](x,y)`), scene-nav (per-element positions
with mobile overrides). JSON Canvas is the standard form of the **Coordinates** row in "Placement
systems" above, and it ships with an editor people already use.

**Working position, not a decision:** a canvas is **not a shape**. It is a placement file — *where
things sit* — and shapes are *what sits*. Keep the two apart.

| JSON Canvas | Bloob Haus reading |
|---|---|
| `file` node | a note placed in a room, drawn as its **closed state** (the keystone in `ontology.md`) |
| `group` node | a room inside a room (recursive placement) |
| `edge` | a relation / wire between objects; also a comment pinned to its target (text node + edge) |
| `text` node | a thing that holds nothing and whose outside is its inside (a sticky note) |
| `link` node | an outside thing, drawn as a link card |

**Open, in rough order of how much they would change the build:**
- **How a canvas says what kind of room it is** (garden vs. plain room). Unverified: whether
  Obsidian keeps unknown fields in a `.canvas` file when it saves. If it does, a `bloob-shape` field
  in the JSON; if not, a sidecar `_index.md` that names the canvas.
- **Pixels vs. phones.** A canvas is an infinite plane in absolute pixels; a room on a phone needs a
  fit/scale rule (relates to authoring convention #8, mobile inherits desktop).
- **Do garden / scene-nav / fridge-magnets move to canvas?** Not wholesale (see "Rule: do not convert
  visualizers wholesale"), and only if a shape gains from Obsidian editing. Their own grammars hold
  things canvas does not (mobile overrides, garden's nested page bullets).
- **Rendering stays pure:** `.canvas` JSON in, HTML out, so it runs in all three hosts
  (`visualizers.md` → "three hosts, one renderer"). Look for prior art drawing JSON Canvas on the web
  before writing one.
- **Locking:** a canvas is a kept thing (a room), so it can be private, and then it is locked, but it
  has no seal (see "Locking what comes from a person's own repo" above).

Context: raised in the workbench session (2026-10-23), where a shape became a folder of plain
HTML templates (`open.html`, optional `closed.html`, `style.css`) filled from `{{yaml.x}}` and
`{{body}}` (a template shape: rung 1, or rung 2 with a `closed.html`; `making-visualizers.md` →
"Rungs"). The canvas is the natural room those shapes get placed in.

---

### 11. Choosing a shape automatically (raised 2026-10-25, direction, nothing built)

Leon, 2026-10-25: people now make folders of markdown with AI, and nothing turns them into something
you can browse. If Bloob Haus could look at any markdown and pick a good shape for it, reliably and
cheaply ("some algorithm and some very simple AI that isn't expensive"), it would be a strong
visualization tool on its own.

**Three different mechanisms hide in "automatic". Keep them apart:**
1. **Recognize (code, free).** Each shape ships a small pure test, e.g. `fits(note)` → how well this
   note matches, read from the look of its lines (`writing-notes-for-shapes.md` #3). Deterministic and
   testable. A small form already exists: checkbox-tracker and citations switch on by themselves from
   plain markdown.
2. **Judge (cheap AI, only for ties).** When several shapes fit, or none clearly does. Runs once, when
   a note arrives or changes, never on every view.
3. **Write it down.** The pick becomes `bloob-shape:` in the file, suggested rather than silent, so the
   same note always looks the same and the person can change it. A pick that is not written down lets a
   site change its look between builds, which reads as broken. Reliability comes from 1 and 3; the AI
   only breaks ties.

**Constraints already in these docs:**
- **Locked notes.** A server cannot read a private (locked) note, so for those, recognizing runs where
  the key is: the reader's browser. `fits()` must be pure for that reason (the same "three hosts, one
  renderer" rule as renderers, `visualizers.md`). An AI judge on a server only ever sees what the
  person chose to show it.
- **It needs shapes to choose from.** With three shapes the answer is always `article`. This comes
  after the workbench and its first ~10 shapes, and does not change that order. The cheap step now:
  every new shape, on the workbench too, declares what notes it fits from day one.
- **What makes it ours.** Turning text into a nicer page is something many tools already do. The
  difference here is that the pick is a *shape*: an object with an outside and an inside that can be
  placed in a world, and the decision stays in the person's own markdown file.
