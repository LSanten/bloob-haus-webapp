# Haus

A folder of notes as a haus. The folders in it are rooms. The folders in a room are boxes, and what is
in a box peeks out of it. Open a box and the first thing in it is a blank one: write on it, keep it,
and there is a new file in that folder with only those words.

A one-page visualizer (rung 0, `docs/architecture/making-visualizers.md` → "Rungs") in two files:

- `page.html` draws the haus, published at `bloob.haus/visualizers/haus/`. It never saves a note. On its
  own it shows a small made-up haus.
- `folder.html` opens a folder on your computer and holds it, published one step inside, at
  `bloob.haus/visualizers/haus/folder/`. It is the only one that writes. It needs Chrome or Edge on a
  computer, because other browsers can't open a folder for a page.

## The folder

```
My place/
  _index.md              the haus's own page: its name
  Kitchen/               a room
    Shopping/            a box
      _index.md          the box's own page: its name, and what it holds
      Tea.md             a thing in the box
      receipt.pdf        a thing too, shown by its name
    Recipes/             another box
  Workshop/              a room with nothing in it yet
```

- A room or a box is called what its `_index.md` says (`title:`, or else the first `#` line), or else
  by its folder's name. It needs no `_index.md`.
- A room says what it is for in the first line under its name in `_index.md`: a subheading (`## ...`) or
  plain words. The haus shows it under the name, and the room gets the space for it. A sentence is best: after six
  lines it ends in dots.
- One line at the top of a box's `_index.md` says what the box holds: sticky notes or pages. Without it,
  pages. The word for that line is a draft and not settled, so it stands in one place in the code
  (`HOLDS` in `page.html`) and is not given here. The made-up haus uses it.
- A note with a `bloob-shape:` of its own keeps it. The haus draws sticky notes and pages so far, and
  draws anything else as a page.
- The note that changed last stands first, after the blank one, until you put them in another order.
- Left out, and left alone: files lying at the top or straight in a room, folders inside a box, and
  anything whose name starts with `.` or `_`.

## Where things lie

- **Doors.** Where two rooms lie next to each other there is one door between them. It is part of the
  picture: no note says anything about it.
- **Picking up.** A box can be carried to another place in its room, and a thing to another place in its
  open box. The others make room. Rooms, doors and the blank one hold still, and nothing goes from one
  room or box to another. A mouse drags, a finger rests on the thing for a quarter of a second first, and
  with the keys it is Alt and an arrow.
- **The folder never hears of it.** Where you put things is remembered in this browser only, for each
  folder by its name: `localStorage`, `bh-haus-places:…`. It holds short marks made from the paths, not
  the paths. Another browser, or a cleared one, shows the folder's own order.
- **What came since** has no place yet: a new note stands first, a new box last.

## What a kept note is

- **Only the words**, as they were typed, with one line end after them. Nothing about how the haus
  drew them, no top block, no date.
- **Its name is its first words**, at most 48 letters, without the signs a computer or Obsidian does
  not take in a name. A name that is taken gets a number: `Tea 2.md`. Words that leave no name get
  the day: `Note 2026-12-19.md`.
- Words that were not kept yet wait on the blank one and peek out of their box. They live in the open
  page only, and the browser asks before the page is closed over them.

## Holding a haus

Anything that has a folder of notes can hold a haus: frame `page.html`, and speak these messages.

| From | Message | When |
|---|---|---|
| the haus | `{type: 'bloob-ready'}` | it has loaded |
| the holder | `{type: 'bloob-folder', name, folders, files}` | the folder is there, and again each time it changed |
| the haus | `{type: 'bloob-folder-change', id, change: {kind: 'add', folder, md}}` | someone kept a note |
| the holder | `{type: 'bloob-folder-kept', id, file}` | it is saved |
| the holder | `{type: 'bloob-folder-refused', id, why}` | it is not; `why` is a sentence for the person |

- `folders` are paths from the top (`"Kitchen"`, `"Kitchen/Shopping"`), so an empty box is there too.
- `files` are `{path, md, at}`. `at` is when it last changed, in milliseconds. A file without `md` (a
  picture, a PDF, a note over 1 MB) is shown by its name.
- `add` is the only kind of change there is. The holder names the file and answers with it: `{path, md, at}`.
- The haus draws a new note only once the holder says it was kept. Refused, or never answered, the
  words stay on the blank one.
- The haus listens only to the page that frames it, and answers only the address that gave it the folder.

`folder.html` is one holder, for a folder on a disk. It never changes, moves or deletes a file, looks
before it names one, and reads the new file back before it says "kept".

## The outside

`closed.js`, `renderClosed(top, inside?)`: the haus seen from outside, as one SVG: a roof, its rooms lit,
a few boxes in each, the title under it. From the top block alone (`title`) it has two to four rooms,
seeded from the title; pass `{ rooms }` (how many folders it has) when the host knows. The same haus
always gives the same picture.
