# Haus: decisions

## 2026-12-19: the first version, rooms and boxes

**Drawing and saving are two files.** `page.html` draws and hands over one small change. `folder.html`
holds the folder and is the only one that writes. Why: the same haus can then stand on a folder on a
disk today, and on an account or in another app later, without a change to the drawing. A holder is
any page that speaks the five messages in `schema.md`. Cost: the haus sits in a frame while it is held.

**It only ever adds.** There is one kind of change (`add`), one place in the code that writes
(`addNote` in `folder.html`), and nothing that moves, renames or deletes. The holder looks before it
names a file, leaves alone a file that turned up by that name meanwhile, reads the new file back, and
only then says "kept". If the disk gives up halfway, an empty file can stay behind. It says so and
gives its name, because deleting it would break the rule.

**The word for what a box holds is not settled.** It is written once, `HOLDS` in `page.html`. It is not
in `schema.md` or the settings registry on purpose. When it is settled: change that line and the example
notes, then write it down in both.

**The look is the post office's, with system fonts only.** Glassine sheets, one thin ochre line, sun
from the side, grain in the world and never on a thing. No request leaves the page (principle 12).

**The names in someone's folder never go out with feedback.** The tool belt normally says what was
pointed at by its words. The whole page is `data-private`, and the address goes without its `#` part,
which is the path into the folder.

## Found on the way

- **Chrome refuses more names than the disk does.** It was asked about every character: it takes none
  that can't be seen, not even the joiner inside a family emoji, and no name that starts with `.` or
  `~`. `allowed()` in `folder.html` follows that. If it refuses a name anyway, the note is called by the
  day instead of being turned down.
- **Only a real disk enforces this.** The tests use the browser's private folder, which takes any name.
  So the writing was also tried by hand on a real folder, in Chrome for Testing with a throwaway
  profile: twelve awkward notes added, every older file the same to the byte.
- **Chrome marks what it writes.** On a Mac a new file carries the "downloaded" mark and the page's
  address, outside its words, and only its owner can read it (`rw-------`). Obsidian and git don't mind.
- **Chrome forgets the angle** when an animation names only its end: position and size start from where
  the thing is, `rotate` does not. `move()` gives it the start.
- **A see-through parent switches off a child's `backdrop-filter`**, so the glass jumped from clear to
  blurred as a box finished opening. The veil behind an open box is its own layer for that reason.
- **Measure with `flat()`, not with rectangles**, while something may be moving: the rooms were laid
  out differently when the page was still growing in from the shelf.

## Easy to change

Sizes, timings and how many things peek out are the dials at the top of the page's script. Also only a
first choice: newest first; a click reads one note large; a file that isn't a note shows its name and
does not open; "Click the empty space to go back." shows until it was used once.

## Not there yet, on purpose

Carrying things from room to room, changing or deleting a note, doors that close, 3D, accounts, a
server, more than 3000 notes, files outside a box, boxes in boxes.
