/* A note in, ready-to-post images out, without Obsidian.
   node export.mjs "<note.md>" [--media <folder to look for photos in>] [--look <look.md or look.json>] [--out <folder>] [--only 2]
   Draws with the same code as the editor and the Obsidian pane. Default out folder: ~/Pictures/Posts */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { parsePostBlocks } from "./parser.js";
import { inlineCore } from "./build-editor.mjs";

const dir = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : null; };
const note = args[0]; if (!note || note.startsWith("--")) { console.error("Give me a note: node export.mjs note.md"); process.exit(1); }
const out = opt("out") || path.join(os.homedir(), "Pictures", "Posts");
const SKIP = new Set(["node_modules", ".git", ".obsidian", ".trash", "_site"]);
function findFile(root, name) {
  const want = name.normalize("NFC").toLowerCase(), todo = [root];
  while (todo.length) { const d = todo.shift(); for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) { if (!SKIP.has(e.name)) todo.push(path.join(d, e.name)); } else if (e.name.normalize("NFC").toLowerCase() === want) return path.join(d, e.name); } }
  return null;
}
/* the vault is the nearest folder above the note that holds .obsidian */
function vaultOf(p) { let d = path.dirname(path.resolve(p)); while (d !== path.dirname(d)) { if (fs.existsSync(path.join(d, ".obsidian"))) return d; d = path.dirname(d); } return path.dirname(path.resolve(p)); }
const root = opt("media") || vaultOf(note), posts = parsePostBlocks(fs.readFileSync(note, "utf8"));
if (!posts.length) { console.error("No ::: ig-post block in this note."); process.exit(1); }
const lookFile = opt("look") || path.join(root, "_bloob-ig-post.md"), look = fs.existsSync(lookFile) ? fs.readFileSync(lookFile, "utf8") : "";
const fonts = fs.readFileSync(path.join(dir, "fonts.css"), "utf8").replace(/url\("(.+?)"\)/g, (m, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(dir, f)).toString("base64")})`);
const MIME = { ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
await page.setContent(`<!doctype html><meta charset="utf-8"><style>${fonts}${fs.readFileSync(path.join(dir, "styles.css"), "utf8")}body{margin:0}</style><div id="stage"></div>`);
await page.addScriptTag({ content: inlineCore() + `
async function draw(post, srcs, look) {
  const S = clone(PRESETS.h.s), CATS = clone(CATS0), photos = {}; applyLookText(look, S, CATS);
  for (const [name, src] of Object.entries(srcs)) { const img = new Image(); img.src = src; await img.decode(); photos[name] = readPhoto(img, src); }
  window.pages = post.pages.map((_, i) => drawPage(post, i, S, CATS, photos)); return window.pages.length;
}
async function show(i) {
  const el = document.getElementById("stage"); el.innerHTML = window.pages[i].html;
  await document.fonts.ready; await Promise.all([...el.querySelectorAll("img")].map((x) => x.decode().catch(() => {})));
  return window.pages[i].fit ? fitText(el) : null;
}` });
fs.mkdirSync(out, { recursive: true });
const base = path.basename(note, ".md"), only = Number(opt("only")) || 0; let bad = 0;
for (const [i, post] of posts.entries()) {
  if (only && only !== i + 1) continue;
  const names = [...new Set(post.pages.flatMap((p) => p.images))], srcs = {}, trouble = [];
  for (const name of names) {
    const file = findFile(root, name), type = file && MIME[path.extname(file).toLowerCase()];
    if (!file) trouble.push(`couldn't find ${name}`); else if (!type) trouble.push(`${path.extname(file)} photos can't be drawn (${name}), use JPG or PNG`);
    else srcs[name] = `data:${type};base64,${fs.readFileSync(file).toString("base64")}`;
  }
  if (post.pages[0].type !== "note" && !post.pages[0].images.length) trouble.push("no photo yet");
  if (trouble.length) { console.log(`Post ${i + 1}: ${trouble.join("; ")}. Skipped.`); bad++; continue; }
  const n = await page.evaluate(([p, s, l]) => draw(p, s, l), [post, srcs, look]);
  for (let p = 0; p < n; p++) {
    const fit = await page.evaluate((k) => show(k), p), name = path.join(out, `${base}${posts.length > 1 ? ` - post ${i + 1}` : ""}${n > 1 ? ` - page ${p + 1}` : ""}.jpg`);
    await page.screenshot({ path: name, type: "jpeg", quality: 95 });
    console.log(name + (fit && !fit.fits ? "   (too much text for one page: add a --- line)" : ""));
  }
}
await browser.close(); process.exit(bad ? 2 : 0);
