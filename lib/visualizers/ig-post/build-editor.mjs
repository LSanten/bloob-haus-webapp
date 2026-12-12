/* Puts the shared ig-post code into the one-page editor (a claude.ai artifact can't import files).
   Usage: node build-editor.mjs <out.html> */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const dir = path.dirname(fileURLToPath(import.meta.url)), read = (f) => fs.readFileSync(path.join(dir, f), "utf8");
export const inlineCore = () => ["looks.js", "parser.js", "renderer.js", "photo.js", "writer.js"].map((f) => read(f).replace(/^import .*$/gm, "").replace(/^export /gm, "")).join("\n");
export const buildEditor = () => read("editor.template.html").replace("/*@postcss*/", () => read("styles.css")).replace("/*@core*/", () => inlineCore());
/* only when run directly: export.mjs imports this file, and its first argument is a person's note */
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url) && /\.html$/.test(process.argv[2] || "")) fs.writeFileSync(process.argv[2], buildEditor());
