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

## 2026-12-20: doors, and things you can pick up

**A door is worked out, not written down.** `doorsOf` finds every two rooms that share a wall, from
wherever the plan put them, and gives each pair one door: in the middle when they lie side by side,
towards the right when one lies under the other, where no name and seldom a box is. A wall that is too
short has none.

**Where you put things stays in this browser.** The haus only ever adds a file, and the order of things
is not something the notes say. So nothing is handed to the holder and nothing is written. What is kept
are marks made from the paths, because other pages at the same address can read the same storage, and a
list of someone's file names should not lie there. Cost: another browser shows its own order, and two
folders with the same name share one set of places.

**The others move, the carried one stays in the page.** A finger that rests on something loses it when
that element is taken out and put back. So `shift()` moves the neighbours past it, and what follows the
hand is a copy.

**A press has to mean it.** A mouse lifts after 6 px, so a click that slips still opens. A finger rests
250 ms first, and one that only stops a running page picks nothing up. The page goes along near the
window's edge only once the hand goes there. Let go elsewhere, Escape, or a folder that changed
meanwhile: it goes back to where it was.

**On a phone the ground comes up under the round button**, instead of the button moving: it is the tool
belt's, the same on every visualizer. What scrolls there fades out, and the strip counts as empty space.

## Found on the way

- **The closed tool belt takes presses beside its button.** An unseen strip, 140 by 40 px, belongs to the
  tools that show when it opens (`.bh-belt__side`, `_engine/belt.js`). On a phone the haus has only ground
  there. Every visualizer shares the belt, so it is not changed here.
- **A page may never hear a button come up**: ctrl and click on a Mac opens a menu instead. A press that
  moves with no button down is over.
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
does not open; the line at the foot of an open box shows until the empty space was used once; a new box
stands last; where a door sits in its wall (`DOOR`).

## Not there yet, on purpose

Carrying things from room to room, changing or deleting a note, doors that close, 3D, accounts, a
server, more than 3000 notes, files outside a box, boxes in boxes.

## 2026-12-26: a room says what it is for

**The first line under a room's name is its purpose** (Leon, 2026-12-26: "declare the purpose of every room
in a subheading"). It lies in the room's own page, `_index.md`, as `## ...` or as plain words, so any editor
can write it. A room gets as much more space as its purpose takes at that width, so a sentence is never cut
off, and never pushes a box out. The haus shows it and can't change it yet: that would be the first time a holder changes a
file that is there already, and it comes with making and deleting rooms.
