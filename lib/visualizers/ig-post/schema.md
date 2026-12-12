# ig-post: an Instagram post, written in a note

## Writing card

```markdown
::: ig-post
type: below
## Art from my friends
[[lamp at dusk.png]]
credit: @made_up_name
caption: a project we worked on together

---
type: note

## A title for this page (optional)
Anything you like, in Markdown.

---
type: photos
[[another.jpg]]
[[a clip.mp4]]
:::
```

As many blocks per note as you like. Everything is optional except the photo. `---` starts another page; leave an empty
line above it, or Obsidian reads the line before it as a heading. `%% like this %%` is a comment.

| Line | What it does |
|---|---|
| first `##` heading | the label: whose work this is (a short key like `friends`, or the full text) |
| `[[file]]`, `![[file]]` or `![](file)` | a photo, GIF or film, found by file name |
| `type:` | what the page is: `below`, `main`, `side`, `full`, `note` or `photos`. Left out, the content decides (a first page with a photo is `below`) |
| `credit:` `caption:` | the small lines on the card. Other words on the page show there too |
| `background:` | `photo`, `white`, `bone`, `sky`, `lilac`, `pink`, `butter`, `tomato`, `moss`, `cobalt`, `plum`, `black`, or `#a9c6de` |
| `fade: label` | the label melts away and comes back, so the film loops cleanly |
| `zoom: in` | the photo slowly zooms: `in`, `out`, or `in and out` (loops cleanly) |
| `sound: [[song.mp3]]` | plays with the page |

A page where something moves or sounds saves as an MP4 (at most a minute); any other page saves as a JPG.
What a post leaves out comes from the usual look: flat `key: value` lines in `_bloob-ig-post.md`.

## The code

- **Draws, in any host:** `looks.js`, `parser.js`, `renderer.js`, `writer.js` are pure. `drawPage()` is the one door.
- **Needs a browser:** `photo.js` (reads colors), `film.js` (makes the MP4, with `../_film/`).
- **The sidebar:** `panel.js` says what can be done; `../_panel/` shows it. A host only hands over the note and the files.
- **Hosts today:** the web editor (`build-editor.mjs`), the Obsidian plugin (its `scripts/sync-visualizers.mjs`),
  `export.mjs` (note in, JPGs out).

## Not done yet

- The site builder does not draw `::: ig-post` (no `index.js`), and there is no closed view.
- Saving needs Obsidian on a computer, or `export.mjs`. The web editor saves its own way, images only.
- The drawing uses its own colors, not theme tokens, because the result is a picture for another place.
