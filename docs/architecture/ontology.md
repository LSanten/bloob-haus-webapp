# Bloob Haus Ontology

> *"Everything you can think of, nature and evolution have discovered it beforehand."* — Chris Rose

This is the **why/what** of Bloob Haus. Its companion, [`shapes.md`](shapes.md), is the **how** — the technical contract that implements what this document describes. When the two disagree, this document holds the intent and `shapes.md` holds the mechanism; reconcile them, don't let them drift.

It exists to answer the six ontological questions raised in the 2026-05-01 Engineering Review (Part 2, Section F) and to capture the conceptual model worked out across the shapes sessions. It is meant to be read in one sitting by a stranger and understood. It is the design brief the visual work expresses.

Roots: this whole project traces to Leon's 2024 Master's thesis, including an interview with Chris Rose. The conversation with Chris seeded the language without my awareness until reading our interview notes again.

> **The trinity.** `ontology.md` (what a visualizer *is*, and why), `shapes.md` (the contract, the
> mechanism) and `visualizers.md` (the drawing standard) are read together, never one alone. All
> three open with this same block, and the public guide `making-visualizers.md` carries the same
> seven rules. Change them everywhere at once; `tests/docs/trinity-core.test.js` fails when they drift.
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
>    cannot read it, with one exception for now: for a signed-in account Bloob Haus keeps a spare
>    key, so it could. An account whose key only its person holds is planned. Unlisted may be
>    encrypted later.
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

---

## The founding question

> *"How do we visualize these various thresholds and liminal spaces of different people and disciplines?"* — Chris Rose, 2024

This is the north star and it predates everything else. Bloob Haus is, at root, an attempt to answer it. Every shape, every container, every closed/open state is a way of making a threshold visible — the edge between one context and another, between inside and outside, between one person's way of knowing and the next.

Hold this question above the feature list. When a decision doesn't serve it, the decision is probably weeds.

---

## Why this document is an *ontology*

> Most web systems ask: *"How do we display content?"* Bloob Haus asks: *"What is content, really, and what does it do?"*

This is the stance underneath everything, and it is why this document is named for ontology — the study of what *is* — rather than for layout or display. A blog, a CMS, a static-site generator all treat content as inert material to be arranged on a page. Bloob Haus treats content as having its own nature: a thing that exists in relation to other things, that behaves, that does something to what it touches and is changed by what touches it.

A pond is a pond. It behaves like a pond. It does what ponds do to the things that fall into them. Giving content that kind of ontological weight — the weight objects have in physics — is the move no other web system makes. Everything below (shapes, placement, metabolism, the closed/open life) is a consequence of taking this question seriously.

---

## What a shape is

A shape (or visualizer, or bloob object: one thing, see the block at the top) is a kind of _bloob_ with its own visual identity, internal rules, and policy on what enters it. A pond, a garden, a marble, a book, a card, a map, a house, a room. An inline `:::` block, a whole file with `bloob-shape:` in its top block, and a one-page visualizer are the same thing at different scopes. (`bloob-type:` is the old key for `bloob-shape:`.)

"Shape" is a good word because it carries no implementation baggage. A shape has **one core** (the saved data, the thing that *is* the marble or garden) and up to **two faces** over it: a **renderer** that turns core into a picture (read; that is the drawing code) and an optional **builder** that turns touches in an interface into core (write). Because both faces read and write the *same* core through the *same* schema, they cannot drift: the builder is a face of the shape, not a separate app. The person encounters a shape; they never see which face they are touching. The two faces are the two directions of one lens (see "A lens that runs both ways" below).

**Does this thing hold other things?** When it matters, that one plain question is enough; there are no separate kinds of shape to define. Most shapes built so far hold nothing: `latex`, `citations`, `image-grid`, `article`, the note, the letter. Some do:

- **The locker** (live in `bloob-haus-cloud` since 2026-09-20, the only place a letter ever lands since 2026-09-23) holds letters. It is a folder with an `_index.md`, a *room* by this document's own test, and it shows the cheap part of holding things: a closed state of its own (its spine, drawn from the plaintext index alone), the *preserve* content policy, and **sorted** placement (order comes from a field the locker's own `_index.md` names, `sort: postmark` by default, never from position in the markdown; Leon chose that on purpose on 2026-09-24). It has **no metabolism**, on purpose, per "Metabolism — the last layer" below.
- **Rooms on leons** (since the base haus work of 2026-11-02): a folder's page draws the folder's notes as their closed objects on the haus's background, each a real link (`lib/visualizers/_engine/room.js`, the `bloob-haus-26` theme's `folder-index.njk`).

Pond, garden and book are still unbuilt.

A closed state is not reserved for things that hold others. The note's scroll and the letter's envelope are the whole point of those objects, and neither holds anything.

The practical consequence: don't write one 20-field contract that every shape must satisfy. A small core every shape declares (identity, type, how it is drawn open) and the extras (placement, metabolism, content policy) only where a shape holds things and needs them. See `shapes.md` for the field-level detail.

---

## The cell: what every visualizer has (2026-12-02)

Visualizers can be anything: a website, a menu, an object, a being, an interface. The architecture
does not try to hold all of that. It holds only the small cell under every one of them:

- **a note inside**: markdown a person could have typed (core rule 1);
- **a shape outside**: a closed view drawn from the top block, simple if it likes, but more than
  text (core rule 3). Leon: *"things feel real once they have a shape, always have a shape"*;
- **a seed to make your own**: whoever meets the object can start one like it.

Everything else is the maker's freedom. Leon: *"i don't need to hold it all what visualizers can be -
but i do want to give some good guidance for DNA and architecture."*

**Every made object carries its own seed.** Visualizers spread by being met: you see a beautiful
thing somewhere and want to seed it. The catalog (`bloob.haus/visualizers/`) is a garden you can
also browse, not the front door. Leon: *"you go across the planet and see beautiful things, and
certain ones you want to seed."* What a seed holds (how it draws, a starter note, where it came from)
is not decided yet; today the nearest things are a visualizer's example note and the compass's
"Make your own".

---

## The two states — and what the closed state is *for*

Every shape has two states:

- **Closed state** — the iconified, "from outside" representation. A book spine. A folded map. A potted plant. A house seen from the street. This is the shape's *calling card* in someone else's space.
- **Open state** — the expanded, "from inside" representation. The book's pages. The map laid out. The plant unfurled.

Closed-state is not a thumbnail or a link. It *is* the thing, seen from outside. The closed marble IS the open marble — same identity, two views. Identity continuity is the whole point, and it's what makes a shape different from a link or a card.

**Closed state is the soul of the system, not a detail.** Strip away the closed/open duality and recursive nesting and a "shape" is just a visualizer-plus-layout with poetic vocabulary. The keystone technical capability is rendering a `[[wikilink]]` in prose as the target shape's closed-state visual instead of a generic pill. That is still unbuilt; the rooms on leons already draw each page as its closed object, which is the same capability one step away.

What should a closed state communicate? Chris answers it:

> *"Telling what the need is first."* / *"Emotions act as a precursor to action."* — Chris Rose

> *"...be kind to your reader."* — Chris Rose

A calling card should announce the **need** — what this is, why it matters, what it's reaching for — before it announces its title or its metadata. Be kind to the reader looking at it from outside. The closed state's job is to make someone *want to open it*, and to tell them what they'll find in terms of need and feeling, not filename.

---

## Placement is the new backlink

> *"Walking side by side, what's in the ambient environment influences our communication."* — Chris Rose

This is the central reframe of Bloob Haus as a system of thought.

The networked-thought world (Zettelkasten, Roam, Obsidian) makes **the link** the unit of meaning. Meaning lives in the graph of references; the note is a node; structure is *topological* — abstract, placeless. The question is *"what links to this note?"*

Bloob Haus makes **placement** the unit of meaning. Meaning lives in *where a thing sits and what holds it*; the note is an object; structure is *topographical* — spatial, situated. The question is *"where is this note placed?"*

The same marble means something different in a pond than in a garden — not because of its backlinks, but because of the container's nature acting on it. Ambient environment influences communication, at the information level.

**The honest cost.** The graph falls out of links for free; the space does not fall out of placement for free. A link is cheap to author (`[[x]]`) and the graph self-assembles. Placement requires someone to *put things somewhere* and something to *render the arrangement*. "Placement is the new backlink" is true and beautiful, and it is also the reason the spatial story is hard. Price the bill; don't let the beauty hide it.

**Obsidian already pays part of that bill.** Besides its graph view it ships a room view: **Canvas**, whose `.canvas` files are an open format (JSON Canvas) with x/y placement, groups and edges. People already do the labor of placing things, in a standard file, with a free editor, which may make the spatial story much cheaper than it looks. How Bloob Haus integrates canvas is **undecided**; see `shapes.md` → open question 10.

---

## The context stack

Context is not one thing. It nests. Each layer answers the same question — *where am I, and what does that mean here?* — at a different scale.

```
site chrome   →  the gallery / the frame      (whose building is this?)
the haus      →  this person's whole space     (whose voice?)
the room      →  the local collection          (what's the neighborhood?)
the container →  the immediate shape           (what's acting on me right now?)
the note      →  the thing itself
```

This is the recursive-placement / scenegraph idea, but framed as **context layers**, which is the form that's useful for design rather than for coordinate math.

One consequence worth stating: **"chrome" is just the outermost layer of the context stack.** It was never a separate shapes problem — it is the same nesting seen from the top. A page's chrome preference (full / minimal / none) is a context-layer concern, not a shape-contract field.

---

## Metabolism — the last layer

> *"Molecules take on different shapes as you know things — one thing meeting something else, shape is a determining factor."* — Chris Rose

This single line is the origin of both the word "shape" and the metabolism principle. A molecule's shape changes on contact. A container's nature acts on what enters it.

**Shapes do not have constraints with rejections — they have translation functions.** A server rack landing in a garden gets flowered. A sculpture landing in a pond-of-marbles gets marbleized. The shape metabolizes its contents according to its own nature. (Full treatment in `shapes.md`.)

The membrane is where the action is:

> *"We ought to hover over boundaries to notice what the boundary is. Develop language around limitations or boundaries."* — Chris Rose

The `:::` is a membrane — a selective, active surface, not a wall. It decides what passes, transforms things as they cross, and makes the inside a different environment from the outside. The boundary itself is the design-rich surface, not the inside or the outside.

**But metabolism is the *last* layer to build, not the first.** It is the richest and most expensive thing in the system, and the foundation can ship entirely without it. The foundation's containers all *preserve* identity (the garden policy, never the pond), lay things out in flow, and never transform their contents. Metabolism — the pond marbleizing what enters it — is a cherry you build once, later, per-shape, as a delight on top of an already-useful foundation. Start small. Lay the membrane down inert; teach it to be selective later.

---

## Graceful degradation — the progression

> *"Cell division that occurs proliferates until an autopoietic identity realizes and then it stabilizes as that identity."* — Chris Rose

This is the most important engineering insight in the whole model, and it's the answer to "metabolism is too big to start." Shape is **progressive**. A space is useful at every stage of definition, and identity emerges and stabilizes over time — exactly like Chris's cell division.

Three stages of the same set of notes:

1. **Undefined pile** — a bunch of notes, laid out in flow. No shapes declared. *This works today; it is roughly what marbles-pouch already is.* "Just a bunch of notes" is a valid, shippable state.
2. **Partial definition** — some notes get shapes, some get placed. Local structure emerges. The pile starts to organize.
3. **Stabilized identity** — enough is defined that the house looks like a house. The autopoietic identity "realizes and stabilizes."

The foundation that makes this work has **zero metabolism** in it:

- a default shape for undefined notes (the pile / flow),
- one placement system — flow (order in the markdown),
- containers that preserve identity,
- nothing breaks when shapes are absent.

Nothing is ever wrong; things are only more or less defined. This is what "lay the foundation and build on it" means concretely.

**The same progression, for the visualizers themselves (2026-11-23).** A visualizer's inside also
stabilizes in stages, called **rungs**: one page that draws the note in the browser, made in an
afternoon (rung 0), then markup a pure renderer bakes, so it is there without script (rung 1). A
visualizer climbs only when climbing buys something, and none is forced to. The strict contract is
where a visualizer arrives, not the door it has to fit through to be tried. The outside is not a
rung: every visualizer has a shape from the start (core rule 3, and "The cell" below). Mechanism:
`making-visualizers.md` → "Rungs".

---

## Sent things and kept things — the delivery layer (2026-09-20)

The post office work (`bloob-haus-cloud`, letters) surfaced the piece this ontology never had:
**how things arrive.** Leon's framing: *a shape is a unit of communication, delivered differently
depending on who receives it — one person, a few, a room, or the whole internet.*

That reframe does not replace the ontology; it supplies its transport. It comes down to two
decisions, in plain words:

- **A sent thing never changes.** A letter, a forward, a song dropped into a room: from someone, to
  someone or somewhere, delivered once. It keeps the look it was sent with. A reply is a new thing.
  (The look is not pinned yet: the post office redraws every letter with its newest copy of the
  letter's renderer, and nothing records which look a letter was sent with.)
- **A kept thing can change.** A room, a garden, a compass, the haus: inhabited, tended for years,
  where sent things land. It always follows the newest version of its visualizer.
- **A draft is a kept thing until it is sent.** It can change, and it follows its writer from device to device (By Claude
  for LSanten, 2027-01-01). Sending makes a new, sent thing of it, and the draft is gone.

Both decide real things today: every letter lands in a locker, and letters are never edited. A room
*receives* a sent thing and does something with it — that is the membrane / metabolism, seen from
the outside. "When is a communication accepted or rejected?" is answered here as before: shapes do
not reject, they translate.

**Bloob Haus is a postal system for places, not a chat.** Chat is placeless (Signal stores no
history, hides the envelope, renders previews on the sender's phone); Bloob Haus is place-based —
"placement is the new backlink" — so it keeps history, shows the envelope, and lets the destination
have a nature. The chat insight gave the delivery layer, not a new identity. Mechanism (envelopes,
doors, rings, keys) lives in `bloob-haus-cloud/docs/architecture/letters-and-envelopes.md`.

Two vocabulary consequences worth keeping:
- **Room vs. shelf.** A folder with an `_index.md` is a room: it *holds*, and its index page is where
  you write between the objects. A file of `[[links]]` is a shelf (the `collection` shape): it
  *points*. Ask "if I delete this, do the things inside disappear?" — room yes, shelf no.
- **Three separate permissions** on a place: *enter* a room, *see* an object (its closed state, placed
  where you can enter), *open* an object. A locked chest in a room you can enter is a valid, useful
  state — the closed state doing its job. **Expanded below.**

---


## Enter, see, open — three permissions, not one (2026-09-23)

The line above earned a section once the post office had to enforce it.

**They are genuinely three, and they come apart.** You may be able to *enter* a room and not *open*
a chest inside it. You may be able to *see* a thing's calling card and have no way in. The closed
state is what makes the middle one possible at all: an object can announce what it is without
surrendering what it holds, which is the whole reason closed state is "the soul of the system"
rather than a thumbnail.

**Seeing is conditioned on entering.** You may see an object's closed state *placed where you can
enter*. That qualifier is load-bearing, and the post office got it wrong first: a visitor holding a
bare locker link, with no key, was shown every letter's closed envelope inside — the contents of a
room nobody had admitted them to. The fix was not to abolish the closed state but to ask which one
is being drawn: **the locker's own spine is visible to anyone with the link; the letters inside are
not.** A generic locker is drawn instead, identical to the one drawn for a locker that never
existed. Hiding, here, is this rule being applied — not overridden.

**What is not yet built, and should not be yet.** Per-object permission *inside* a room — a room you
may enter, holding some things you may see but not open, and some you cannot see at all — is the
natural next layer and the interesting one for a personal haus someone else is exploring. Leon
re-derived it independently while specifying lockers and correctly called it overkill for now. It is
recorded so the shape of it stays available: nothing in the current model forecloses it, because
*see* and *open* were kept separate from the start.

Mechanism (doors, keys, rings, revocation, and the rule that two equally-unentitled requests must be
indistinguishable): `bloob-haus-cloud/docs/architecture/permissions-and-doors.md`.

---

## A lens that runs both ways (2026-12-01)

From Leon's drawing of 2026-12-01. The notes are the light; the visualizer bends them into a view
you can see and touch; editing is light going back through it.

> **A visualizer is a lens that runs both ways, held by a host that may be shared.**

```
the notes (markdown, the field)  ──read──▶  visualizer  ──draw──▶  the view
              ▲                                                      │
              └──────────── exactly one change ◀──── an edit ────────┘
```

**How good a visualizer is for editing comes down to how cleanly it runs backwards:** every touch
becomes one change a person could have typed. The rule already existed for builders (`shapes.md` →
"Authoring & resolution conventions" #6, a builder's output round-trips); this makes it the centre
rather than a builder detail.

**"Lens" is a way of speaking, not a kind.** Every visualizer is a lens in this sense. How many notes
it reads (one note, a folder, a whole haus) is a size, not a kind. And a view is not a place: by the
room-vs-shelf test above, a visualizer drawn over a whole haus holds nothing, because deleting it
leaves every note where it was. This matters once views are editable: a room decides what is allowed
inside it, and a view cannot.

**The host.** Something holds the note while the lens draws it: a vault and its site builder, the post
office, an app that embeds the page. A host may hold it for one person or for many at once, and the
visualizer does not change. When people edit together, three parts come apart:

- **storage**, where the `.md` lives. A plug: today the post office's storage in Paris; Google Drive
  is the first plug after it, a person's own GitHub vault the second.
- **the room**, where people meet over the note: who is here, the versions, the history. It writes
  the markdown out to storage when edits settle.
- **the lens**, the visualizer: it reads the markdown, draws it, and sends every touch back as one
  change.

The first shared host is the compass at `bloob.haus/viz/<code>` (2026-12-01). Mechanism: `shapes.md`
→ "Editing together".

**Who writes: a person, a group, or an agent.** The same two-way rule holds for all three. An agent's
edit is one change a person could have typed, and it shows who made it.

---

## Configuration and content are one surface

Most systems draw a hard line: you are either writing content or configuring a component. The `:::settings` block dissolves that line. You author in one continuous surface, and some of what you write is configuration — *how a thing is represented and how it relates*, the knobs on representation and relation. (Your own gloss — "administration of the relational actions of a digital object" — is correct; trust it.)

Two halves of one idea:

- The `:::settings` block lets you turn a shape's knobs in the same breath as writing its substance — no mode switch.
- **Placement is configuration-by-position.** *Where* you drop a `:::` block configures its meaning. This is why "placement is the new backlink" and "configuration has the same feel as content" are the same idea wearing two hats.

Frontmatter stays for stable identity metadata (title, date, tags, author, `bloob-shape:`). Configuration lives in the body where the writing happens.

Two refinements, learned from `garden` (the first shape-named block — see `shapes.md` → "Shape-named blocks"):

- **The block need not be YAML.** `:::settings` is the default path for key/value knobs; a shape with a real grammar declares a shape-named block (`::: garden`) and parses it itself.
- **A full-page shape may keep identity in its body.** When a shape owns the entire page (`chrome: none`), its block *is* the whole surface — so `title`/`author` live inside the block as the single source of truth, and frontmatter carries only `bloob-shape:`. One place to hand-edit, byte-identical to what the builder writes. The frontmatter rule above holds for every shape that shares the page with prose.

---

## The six questions, answered

These are the Engineering Review's Section F questions. The answers below are the current position — written down so the visual design can express them.

**1. What is a marble?**
An object, not a page. States: closed (calling card), open (full content), hovered (preview), shared (with sender's note), embedded (chrome stripped). Data: title, body, shape/identity (`bloob-shape:`), banner image, author, dates, tags, links, visibility. Behavior: embeddable?, commentable?, linkable-to-heading? A marble has its own nature — it exists in relation to other things, not just in relation to a viewer.

**2. What is a bloob object?**
The same thing as a bloob shape and a bloob visualizer (see the block at the top): three words for one thing. What distinguishes a marble from a recipe from a project is its **identity facet** (its icon, banner image, banner text, description, display name); the other facet is how it is drawn. The key is `bloob-shape:`; `bloob-type:` and `bloob-object:` are older keys that are still read. **Decision: the taxonomy is open.** Each user names their own kinds of things in `_bloob-shapes.md` — their personal taxonomy, keyed by `bloob-shape:` (legacy `_bloob-types.md` / `_bloob-objects.md` are still read). This is part of the differentiation. See "What a shape is" above — identity and drawing are two facets of one shape, resolved from one key.

**3. What is a connection?**
Historically: backlink, tag, mention, embed, transclusion — five reference relationships, each with a visual form (pill, tag chip, inline link, embedded card, inlined fragment). **The reframe:** the primary connection in Bloob Haus is *containment / placement*, not reference. Placement is the new backlink. Reference relationships still exist and still render (backlinks ✓, tags ✓, embeds = portability work), but the structural spine is *where things are placed*, not *what points at what*.

**4. What is a collection?**
Three modes: *folder view* (partially shipped via folder-preview), *graph view* (shipped), *space view* (the inhabitable surface; the differentiator). Space views exist now: the **rooms on leons** (a folder's notes as their closed objects on the haus's background) and the **cells lens** (a note, or a whole haus, as living cells: `bloob.haus/visualizers/cells/`, and in the leons vault at `leons.bloob.haus/lenses/cells/`). **Decision: space view is the default** for a room; folder and graph are toggles. This is where the killer visualizer lives.

**5. What is the haus?**
All of a person's marbles, organized into rooms (folders). Today we think: **a haus is one possible world, and a haus may sit among others.** It started as a pile on a surface, the cheapest thing that ships; rooms have been live on leons since 2026-11-02. The haus is what the pile stabilizes into as shapes get defined (see the progression above).

**6. What is a handle / subdomain?**
`leons.bloob.haus` is Leon's haus: one subdomain per haus. The haus contains rooms, and a note's address is `<haus>.bloob.haus/<room>/<note>/`. Two addresses sit on `bloob.haus` itself: the catalog of visualizers (`bloob.haus/visualizers/<name>/`) and objects people make and share (`bloob.haus/viz/<code>`, a long random code).

---

## What a file can prove — trust, provenance, and the open surface (2026-09-20)

Leon's rule, arrived at while building the letter: *"the markdown file content is the THING
that is ONLY needed to visualize the object to the user — the way a real object is its own truth. I
don't need to ask someone else if the letter is open, I can see it."*

This is the ontology's answer to **where an object's truth lives**. A bloob is not a database row
that a template dresses up; it is a file, and the file carries its own state. The database remains
the *authority* that produces those values — but it must never be a second thing a renderer has to
consult. Wherever both could speak, one builder produces both, or they drift: a letter that reads
"opened" on the page and "sealed" in the file has two truths, which is one too many.

Taking that seriously forces a distinction the system had not needed until now: **not everything
written on an object is true in the same way.**

**Two grades of trust, in the same YAML.**

- **Mathematics.** A letter's `to`, `from`, `date_created` — anything its author locked in — are
  bound into its encryption. The recipient's own browser re-checks them every single time it opens the
  letter, and a tampered field makes it refuse to open. Nobody, the haus included, can alter them.
  **This survives leaving the haus.**
- **Provenance.** The postmark, and the record of whether a letter was fetched and opened, are true
  because the haus watched it happen and keeps the record. **This does not survive leaving the
  haus.**

Both are honest; they promise different things. Eventually this should be visible to people —
*"we can prove this"* versus *"we are telling you this."*

**Host-attested state is a real category.** `opened` is the first of a family: visitor counts,
last-touched, how many people have entered a room. They are facts about an object's *life in the
haus*, not properties of the file. The consequence is sharp — on a file that has left, they are
claims, not facts, and must be re-derived rather than believed. (The post office already refuses a
letter that arrives carrying someone else's postmark.)

**So: three zones of writing.** What the author locked in (immutable, mathematically held), what the
haus stamps (its own marks), and an **open surface** reserved for whatever we invent later —
stickers, transit marks, a friend's scrawl on the envelope. Reserving that surface *before the first
real object exists* is the difference between a system that can grow and one that has locked itself
in: a name an author has already used can never later become a name the haus writes.

**Portability asks the same plain question: does this thing hold other things?** A thing that holds
nothing is one file and can be carried as one — that is what makes "the file is the object" literal.
A thing that holds others is a folder; carrying it means a zip. Not a failure of the rule, just the
rule seen from the outside: you put a letter in your pocket, and you carry a locker by carrying the
box.

Mechanism lives in `bloob-haus-cloud`: `docs/architecture/letters-and-envelopes.md` and that repo's
`docs/DECISIONS.md` (2026-09-20, "The file is the object").

---

## Design ethic — and the rule

> *"Materials tell us things if we are in contact with them. One's intention is always improved by working with materials."* — Chris Rose (via the email questions, 2024)

This is the discipline the whole model points at. The conceptual model is now over-specified in prose and under-specified in pixels. You cannot think your way to the visual form — you have to draw it. Chris said this in 2024: get in contact with the material, and your intention improves.

**Truth is defined by what we build.** A metaphor stays play until something built proves it, the way the letter brought in the difference between sent and kept things. Metaphors still at play are kept in the shared notes, outside these docs, and enter here only through something built.

**The rule** (from the Engineering Review, and it still holds): *no new CSS in `themes/marbles-pouch/` until the visual primitives in this document have been drawn.* The single most clarifying drawing is **the progression** — the same set of notes at the three stages above (pile → partial → house). Draw those three frames and you have designed the core experience, proven the foundation-then-grow thesis, and sketched the killer visualizer, all in one artifact.

---

*Companion docs: [`shapes.md`](shapes.md) (the technical contract), the 2026-05-31 shapes architecture doc and mockups in the notes vault (the long-form vision), the 2026-05-01 Engineering Review (the strategic frame). Last updated: 2026-12-02 (the trinity pass: the review page is `docs/superpowers/specs/2026-12-01-trinity-review.html`).*
