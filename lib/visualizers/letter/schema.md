# Letter

A letter in a see-through envelope. The top of the note (its frontmatter) is the outside of the
envelope: anyone who holds the letter can read it. The body is the paper inside.

A haus shows it as the envelope with its paper open below it. The post office
(post-office.bloob.haus) is where letters are sealed, sent and torn open; it draws the same letter.

## Activation

```yaml
---
bloob-shape: letter
---
```

## The outside (frontmatter)

On a haus, exactly these six keys are written on the envelope. Everything is optional.

| key | meaning |
|---|---|
| `to` | who it is for, typed at the bottom of the envelope |
| `from` | who wrote it, typed beside `to` |
| `timing` | when to open it. It is drawn as the stamp: `no-rush` (a moon), `please-open-soon` (a sun), or your own short words (a heart, up to 30 characters; longer words are typed on the envelope instead). Left out: a plain stamp with a leaf |
| `intention` | one line about why you are writing, typed at the top |
| `need` | what you hope for in return, typed as `need: ...` |
| `envelope_note` | anything else you want on the envelope, typed as it is. One line, several lines, or a list |

Nothing else in the frontmatter goes on the envelope: not `title`, `tags`, `visibility`, dates, or
any key of your own. They are about the page, and stay there.

**New lines.** In `intention`, `need` and `envelope_note`, a new line stays a new line. Write a
block, or a list:

```yaml
envelope_note: |
  the key is under the pot
  come by any time
```

```yaml
envelope_note:
  - the key is under the pot
  - come by any time
```

Long lines wrap and the envelope grows taller. Nothing is cut off.

**Dates are on the paper.** `date_created` and `date_updated` (a day like `2025-10-05`, or a list
of days, where the latest counts) make one small line at the top of the paper:
"written 5 Oct 2025 · updated 20 Sep 2026". A haus puts no postmark on the envelope: a postmark
says a post office handled the letter.

**In the post office** the writer types every line of the envelope on purpose, so there any key is
typed on it as `key: value`, and the office stamps its own marks on the copy it serves:
`date_postmarked` (the postmark), `fetched`, and `opened` (the envelope is drawn torn open). Keys
that start with `sealed-`, `mark_` or `bloob` are never drawn.

## How it first shows: `state`

| `state` | what a reader meets |
|---|---|
| `unfolded` (or left out) | the envelope, and the open paper below it |
| `sealed` | the whole envelope and a "Tear open" button. Three taps tear it open, then the paper is out |
| `opened` | the envelope already torn, the first lines of the paper sticking out, and an "Open" button. One tap takes the paper out |

Once a reader has torn or opened it, their browser remembers, and they find it unfolded next
time. `state` is never written on the envelope.

Sealed on a haus is a ritual, not privacy: the words are in the page for anyone who looks, for
screen readers and for search engines. A letter only its reader can open is sealed in the post
office.

## Its wrapping: `wrapping` (a draft, 2027-01-01)

*By LSanten, 2027-01-01. The word and the facts below are proposals, not agreed yet.*

| `wrapping` | what the letter comes in |
|---|---|
| left out, or a word nobody knows | the envelope |
| `pouch` | a cloth pouch, tied with string, with a tag for `to`, `from` and every other line |

**A pouch shows what lies in it.** It has no seal and nothing to tear: whoever can read the letter sees the
pouch with its things, slightly through the cloth, their names under it, and the words beside it. So
`state` says nothing there. To a host that can't read the inside, for instance one that draws a link
preview, it is a closed pouch with its tag. `wrapping` is never typed on the outside.

**A link alone on its line is a thing in the pouch.** A link inside a sentence stays a link. A click opens
its page in a new tab. What the pouch keeps of it are facts right under it, as for pictures:

```markdown
[The lake at six](https://example.org/the-lake-at-six)
shape: marble
color: #d9a46c
picture: media/lake-256x256.jpg
```

| fact | what it does |
|---|---|
| `shape` | what it is. A `marble` is drawn with the marble's own glass |
| `color` | the marble's colour |
| `picture` | the small picture in the marble, which travels with the letter. 256 by 256 as a JPEG (about 16 KB) still looks sharp zoomed in four times |

They are kept from the moment it was put in, so drawing a pouch asks no other site anything. Any other
address is a small paper tag with the link's words and the site's name, drawn from the link alone.

In an envelope, a link alone on its line that says its `shape` lies on the paper where it was written.

`bloob-bump: yes` draws something round pressing through an envelope (an idea to look at, not agreed).

## The inside (body)

Markdown, kept plain: the paper holds only what you type. No greeting and no signature are added
from the envelope.

- A line ends where you press Enter.
- A pasted web address becomes a link.
- Raw HTML is shown as text.
- `<u>words</u>` underlines, the way Obsidian writes it.
- An image among the words is shown as its description only, so opening a letter never tells another
  site.

### Pictures

Pictures a letter **ends with** lie under the paper as polaroids. One line each, and short facts as
`key: value` lines right under it:

```markdown
![the lamp at night](media/lamp-1080x720.jpg)
date: 2026-12-10
place: the barn (52.51630, 13.37770)
```

| fact | what it does |
|---|---|
| `date` | the day, stamped on the photo |
| `place` | a name, a spot `(latitude, longitude)`, or both. With a spot, it links to OpenStreetMap |
| `look` | how the picture is shown. Left out: a polaroid, the only one drawn today |

Only what differs from the default is written. A fact the reader doesn't know is passed over, so new
ones can be added without changing old letters. A heading "Attachments" above the pictures is only a
label. `-1080x720` at the end of a name keeps the picture's place before it is there, and can be left
out. The paper never fetches a picture: the host hands it over. The post office does; a haus doesn't
yet, so there a polaroid shows its words only.

## Outside and inside

The envelope is drawn from the frontmatter alone, so a sealed letter can show its outside while its
body stays unread. A link preview shows the sealed envelope and never the paper.

## For a host (how it is drawn)

Pure functions, no framework. `renderer.js`: `renderClosed(envelope, inside?)`,
`renderTearing(envelope, tears, inside?)` for the frames of the three-tap tear,
`renderBack(envelope, tears?, inside?)` for its other side, `renderEnvelopeSvg(envelope)` for a
picture printer, and `renderEnvelopePaper` / `renderStamp` / `FLAP_LINES` for a builder that writes
on the same envelope. A value may hold line breaks. `paper.js`: `renderPaperBody(markdown)` and
`renderPaper(envelope, markdown, { dates })`, where `dates` (`{ written, updated }`) is optional:
without it the date line is the envelope's `date_created` as it stands.

`browser.js` (imports only `renderer.js`) is the plain-script tear for a page whose HTML holds the
whole letter: it folds `.bh-letter[data-letter-state]` shut, counts the taps, takes the paper out
and remembers the opening in this browser.

`inside` is optional and only for a host that already holds the opened letter:
`{ html }` (from `renderPaperBody`) puts the letter's beginning on the part of the paper that
sticks out of the torn envelope (inside the envelope the paper stays blank), folded to fit; `{ lines }` only makes the blank paper as long as the letter. A sealed envelope and
`renderEnvelopeSvg` never show it.

**A pouch** is drawn by the same functions, which ask `wrappingOf(envelope)`. There `inside` is `{ holds }`,
a list of `{ name, href, html, round }`: each thing's name, address and own outside as safe HTML. Left out,
the host doesn't know what lies in it and the pouch is closed; an empty list is an empty pouch. `holdsOf`
(`index.js`) makes that list from any things with a name, an address and a look, and `thingsIn(markdown)`
(`paper.js`) reads them from a note. `renderHeld(holds)` are the names. Tears and `opened` change nothing,
so a host leaves out its tearing step. `renderPaperBody(markdown, here, { all: true })` leaves the things
off the paper. `site.js` draws a website as a `tag`, a `pebble` or a `stamp` (three ideas, one to be chosen).
`POUCH` and `BUMP` (`renderer.js`) are its measures.

The look is `styles.css`, with its own `--bh-*` tokens and a fallback for each.

A host that wants plain lines, for example black on white for an e-ink screen, also has these. Left
unset, the letter looks as it always did:

| token | what it is | left unset | in plain lines |
|---|---|---|---|
| `--bh-edge-width` | the outline of the envelope and the paper | `1px` | `2px` |
| `--bh-fold-width` | folds, seams and the tear | `1` | `2` |
| `--bh-mark-width` | the lines of the stamp and the postmark | `0.8` | `1.3` |
| `--bh-fibers` | how strong the paper's fibres are, 0 to 1 | `1` | `0` |
| `--bh-behind` | what lies behind the words on the envelope, so no fold runs through them | nothing | `#fff` |

The pouch's own:

| token | what it is | left unset |
|---|---|---|
| `--bh-pouch`, `--bh-pouch-line`, `--bh-ribbon`, `--bh-ribbon-width` | the cloth, how strong its outline is, its string | the card's colour, `0.72`, the line's colour, `1.7` |
| `--bh-pouch-solid` | how little shows through, 0 to 1 | `0.4` |
| `--bh-pouch-shut` | the same where nobody knows what lies in it | `0.9` |
| `--bh-arrive`, `--bh-fall`, `--bh-fall-next`, `--bh-fall-turn` | how it arrives on a page, once; not at all with less motion | `700ms`, `900ms`, `130ms`, `150deg` |
| `--bh-thing`, `--bh-bump` | in an envelope: a marble on the paper, how strong the bump is | `150px`, `1` |

`--bh-behind` is a line around the drawn words, and a background behind the words of an envelope that
is being written on. The fields there are the host's own, so the host gives them the same background.

## Example

```markdown
---
bloob-shape: letter
to: Whitney
from: Leon
timing: no-rush
intention: a thank you for the weekend
envelope_note: the key is under the pot
date_created: 2026-11-16
state: sealed
---
Thank you for the weekend.
I am still thinking about the lake.
```
