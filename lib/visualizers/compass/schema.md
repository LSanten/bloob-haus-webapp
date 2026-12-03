# Compass

A shared page for a group: what it is for, who holds which role, and how often it meets. Each `#`
heading is a point on a compass; pick a point and its paper unfolds below the rose, written on in
place. Roles have places people sign up for. Points can be dragged around the rim.

A one-page visualizer (rung 0, `docs/architecture/making-visualizers.md` → "Rungs"): `page.html`
is the whole thing, published at `bloob.haus/visualizers/compass/`. It carries an example note.

## The note

```markdown
---
bloob-shape: compass
title: Our Collective Compass
points:
  Why we gather: 0
  Roles: 90
---

# Why we gather

A paragraph. Lines next to each other are one paragraph.

# Roles

## Caretakers

*Logistics and care*

What the role does.

- a list item

Aim: 2 to 3

Currently:
- Ada
- (add yourself)
```

- `# Heading`: a point on the compass. Its paragraphs, `- lists` and `### small headings` are its paper.
- Inside any line: `**bold**`, `*italic*` and `[a link](https://...)`. A paragraph shows them formatted
  while nobody writes in it and its plain markdown while it is being written in; Ctrl+B and Ctrl+I wrap
  the selection in the same marks.
- `## Heading` inside a point: a role. An optional `*one line in stars*` right under it says what
  the role is about.
- `Aim:` how many people the role hopes for: `2`, `2 to 3`, `at least 4`, `any number`. A hope, never a
  limit: empty places show as "open" until the lower number is reached, and anyone can always add a name.
- `Currently:` and a list of names: who holds the role. `- (add yourself)` means nobody yet.
- `points:` in the top block: where each point sits, in degrees clockwise from north. Points without
  a number take north, east, south and west, then the widest gap. Dragging a point writes its number,
  snapped to the 5° ticks on the rim.

## The outside

`closed.js`, `renderClosed(top, inside?)`: the compass seen closed, as one SVG (2026-12-02). The same
paper rose as the open page, small: its points as dots round the rim with their names, the needle on
the first point, the title underneath. It reads only the top block (`title`, `points`), so a compass
nobody may open can still be shown; when the host may read the note, pass `{ md }` (the markdown under
the top block) and points without a number sit where the open page puts them. `points` may be a map or
`name: degrees` lines. At most eight names show, none crowded onto another; every point keeps its dot.
The catalog draws it on its cards, and opening a card grows it into the page (`ui-principles.md` #34).

## Giving it a note

1. **The example inside the page** (nothing to do). Changes are kept in the visitor's browser.
2. **A link:** `bloob.haus/visualizers/compass/?note=<link to a .md>` (a GitHub page link is read as
   its raw file).
3. **A host page that embeds it:** the page sends `{type: 'bloob-ready'}` to its parent; the host
   answers `{type: 'bloob-note', md}`; every change comes back as `{type: 'bloob-note-changed', md}`,
   sent only to the origin that handed over the note.
4. **Pasted**, under "See the text file", then "Use what is written here".

**Held by a room** (`bloob.haus/viz/<code>`, cloud `docs/DECISIONS.md` D6): the room is the host
above. A `bloob-note` that arrives while the visitor is typing waits until they pause for 1.2 s or
leave the field, and the open point stays open. `{type: 'bloob-mode', mode: 'view'}` makes the page
read-only (no writing, no adding, no dragging); `mode: 'edit'` turns it back. The room also sends a version number with each note (`{type: 'bloob-note', md, rev}`) and
`{type: 'bloob-rev', rev}` when it saved exactly what the page sent; every change the page sends back
carries the version it started from (`{type: 'bloob-note-changed', md, rev}`), so the room merges it
against the right one. When the page is not
held, a "Make your own" button sends a form to `/viz/new?v=compass` (sign in, then a new shared compass).

## Writing on it

Every change writes the note in the same short form a person types, and the note re-reads to the
same compass.

| On the page | Writes |
|---|---|
| type in a paper | the paragraph or list item |
| `- ` at the start of a line | a list item |
| `## ` at the start of a line | a `###` small heading |
| + add a point | a new `#` point, placed in the widest gap |
| drag a point | its number under `points:` |
| + add a role | a `##` role with `Currently:` |
| + Add your name | `- your name` under `Currently:` |

## The tool belt

Day and night, and "Send a note" to Bloob Haus, which can point at something on the page. The note
carries its context so it can be replayed: the visualizer and its version, where the note lives,
the open point, the theme and screen size, and what was pointed at.
