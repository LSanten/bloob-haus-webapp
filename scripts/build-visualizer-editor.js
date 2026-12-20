/**
 * build-visualizer-editor.js — builds the live visualizer editor into _visualizers/
 *
 *   node scripts/build-visualizer-editor.js            build once
 *   node scripts/build-visualizer-editor.js --serve    build, then serve on http://localhost:8020
 *
 * The output is the future bloob.haus/visualizers/ (spec:
 * docs/superpowers/specs/2026-11-01-live-shape-editor.md):
 *
 *   index.html               the catalog: each visualizer as its outside or a small live preview
 *   <name>/index.html        the editor: markdown beside the live visualizer
 *   <name>/ai.md             the card an AI is given to write for it
 *   llms.txt                 every AI card, one line each
 *   editor.js, editor.css    the page (render-note.js + ui.js + the shapes' own code)
 *   assets/<name>.css|.js    each shape's styles.css and browser.js, as the site loads them
 *   themes/*.css             base.css and base-tokens.css: the preview's one look
 *
 * Two shelves (Leon, 2026-11-01: sorted by who switches a visualizer on):
 *   Always on    the writing rules every note gets (catalog.json), one shared page
 *   You place it a visualizer you ask for with a block, one page per starter note
 *                in lib/visualizer-editor/examples/
 * The third kind, visualizers the site's theme places (search, tags, graph), is
 * a site setting, not something you write, so it is not in this catalog.
 * Every listed shape's index.js must bundle for the browser (no fs: its data
 * lives in its own block); one that does not fails the build loudly.
 */
import * as esbuild from "esbuild";
import { loadTemplateShapes } from "./utils/template-shapes.js";
import { VERSION } from "../lib/visualizers/_engine/version.js";
import { OPENING_CSS, ARRIVE_SCRIPT } from "../lib/visualizers/_engine/opening.js";
import { withBelt } from "../lib/visualizers/_engine/belt-inline.js";
import fs from "fs-extra";
import path from "path";
import { fileURLToPath } from "url";
import { isMainModule } from "./utils/is-main.js";
import { aiCard, aiIndex, displayName, servedGuide } from "../lib/visualizer-editor/ai-card.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "_visualizers");
const SHAPES = path.join(ROOT, "lib/visualizers");
/** The one tool belt's two files, read once (pages wear it: belt-inline.js). */
const beltFiles = {
  js: () => (beltFiles._js ||= fs.readFile(path.join(SHAPES, "_engine/belt.js"), "utf-8")),
  css: () => (beltFiles._css ||= fs.readFile(path.join(SHAPES, "_engine/belt.css"), "utf-8")),
};
const EDITOR = path.join(ROOT, "lib/visualizer-editor");
const SHIM = path.join(EDITOR, "buffer-shim.js");

async function readIf(file) {
  return (await fs.pathExists(file)) ? fs.readFile(file, "utf-8") : undefined;
}

/** "Block" / "Whole page": where a visualizer can be used, read from its manifest. */
export function scopeLabels(manifest) {
  const method = typeof manifest.activation === "string" ? manifest.activation : manifest.activation?.method;
  const labels = [];
  if (["container", "code-fence", "heading-marker"].includes(method)) labels.push("Block");
  if (manifest.filescope) labels.push("Whole page");
  return labels;
}

async function shapeInfo(name) {
  const dir = path.join(SHAPES, name);
  const manifest = JSON.parse((await readIf(path.join(dir, "manifest.json"))) || "{}");
  return {
    name,
    manifest,
    schema: await readIf(path.join(dir, "schema.md")),
    hasCss: await fs.pathExists(path.join(dir, "styles.css")),
    hasBrowser: await fs.pathExists(path.join(dir, "browser.js")),
  };
}

/**
 * What the editor shows, from lib/visualizer-editor/:
 *   catalog.json → alwaysOn: the writing rules every note gets (one shared page)
 *   catalog.json → listed: the visualizers you place that get a page. Leon, 2026-11-02: start
 *     with the big shiny visualizers, so the small ones keep their starter notes (still tested)
 *     but are not listed until they are added here.
 *   examples/<name>.md → a visualizer you place, with its starter note
 * Returns the shape modules to load and the pages to build.
 */
export async function liveVisualizers() {
  const catalog = JSON.parse(await fs.readFile(path.join(EDITOR, "catalog.json"), "utf-8"));
  const placed = (await fs.readdir(path.join(EDITOR, "examples")))
    .filter((f) => f.endsWith(".md") && f !== "always-on.md")
    .map((f) => f.slice(0, -3))
    .filter((name) => (catalog.listed ?? []).includes(name))
    .sort();
  const shapes = await Promise.all([...new Set([...catalog.alwaysOn.visualizers, ...placed])].map(shapeInfo));

  const pages = [
    {
      name: "always-on",
      title: catalog.alwaysOn.title,
      description: catalog.alwaysOn.description,
      example: await fs.readFile(path.join(EDITOR, "examples", "always-on.md"), "utf-8"),
      shelf: "always-on",
      labels: ["Every note"],
    },
  ];
  for (const name of placed) {
    const s = shapes.find((x) => x.name === name);
    pages.push({
      name,
      title: displayName(name),
      description: s.manifest.description || "",
      blurb: catalog.blurbs?.[name],
      example: await fs.readFile(path.join(EDITOR, "examples", `${name}.md`), "utf-8"),
      schema: s.schema,
      // An object is a whole note: every template shape, and a shape that says scope: page (the letter).
      shelf: s.manifest.format === "template" || s.manifest.scope === "page" ? "objects" : "placed",
      labels: scopeLabels(s.manifest),
    });
  }
  return { shapes, pages };
}

function page({ title, view, root, visualizer }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="stylesheet" href="${root}editor.css">
<style>
${OPENING_CSS}
</style>
${ARRIVE_SCRIPT}
</head>
<body data-view="${view}" data-root="${root}"${visualizer ? ` data-visualizer="${visualizer}"` : ""}>
<div id="app"></div>
<script type="module" src="${root}editor.js"></script>
</body>
</html>
`;
}

/**
 * The engine, published for any page to load: engine/<VERSION>/ and engine/stable/ (the newest
 * stable, what pages follow for now), each with bloob-engine.js and bloob-engine.css.
 */
export async function publishEngine(outDir = OUT) {
  const js = await esbuild.build({
    entryPoints: [path.join(SHAPES, "_engine", "toolbox.js")],
    bundle: true,
    format: "iife",
    write: false,
    logLevel: "warning",
  });
  const css = await fs.readFile(path.join(SHAPES, "_engine", "engine.css"), "utf-8");
  for (const dir of [VERSION, "stable"]) {
    await fs.outputFile(path.join(outDir, "engine", dir, "bloob-engine.js"), js.outputFiles[0].text);
    await fs.outputFile(path.join(outDir, "engine", dir, "bloob-engine.css"), css);
  }
}

/**
 * The example note a one-page visualizer carries inside itself (its first
 * `<script type="text/markdown">`), or "" when it has none.
 */
export function pageExample(html) {
  const m = /<script type="text\/markdown"[^>]*>\n?([\s\S]*?)<\/script>/.exec(html);
  return m ? m[1].trim() + "\n" : "";
}

/**
 * One-page visualizers (rung 0, docs/architecture/making-visualizers.md → "Rungs"): a folder whose
 * manifest says "format": "page" holds one self-contained page.html. It is published as it is, at
 * <name>/index.html (with the one tool belt put in at its mark), with its writing card beside it.
 * Returns the names published.
 */
export async function publishPages(outDir = OUT) {
  const published = [];
  for (const entry of await fs.readdir(SHAPES, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith("_")) continue;
    const dir = path.join(SHAPES, entry.name);
    const manifest = JSON.parse((await readIf(path.join(dir, "manifest.json"))) || "{}");
    if (manifest.format !== "page" || !(await fs.pathExists(path.join(dir, "page.html")))) continue;
    // The one tool belt goes in at the page's bh:belt mark (belt-inline.js), so the page stays one file.
    const page = withBelt(await fs.readFile(path.join(dir, "page.html"), "utf-8"), await beltFiles.js(), await beltFiles.css());
    await fs.outputFile(path.join(outDir, entry.name, "index.html"), page);
    // A visualizer that reads a whole folder names the page that holds one ("holder" in its manifest):
    // folder.html goes to <name>/folder/, one step inside, with the belt in too. The drawing never saves; it does.
    if (manifest.holder) {
      const holder = withBelt(await fs.readFile(path.join(dir, manifest.holder), "utf-8"), await beltFiles.js(), await beltFiles.css());
      await fs.outputFile(path.join(outDir, entry.name, path.basename(manifest.holder, ".html"), "index.html"), holder);
    }
    if (await fs.pathExists(path.join(dir, "schema.md"))) await fs.copy(path.join(dir, "schema.md"), path.join(outDir, entry.name, "schema.md"));
    published.push(entry.name);
  }
  return published;
}

export async function build() {
  const { shapes, pages } = await liveVisualizers();
  const templates = await loadTemplateShapes(SHAPES);
  await fs.emptyDir(OUT);
  await publishEngine(OUT);
  const onePage = await publishPages(OUT);
  // One-page visualizers get a card on the catalog too; the card shows the visualizer's outside
  // (its closed.js, drawn from the example note it carries) and opens the page itself.
  const onePages = await Promise.all(onePage.map(async (name) => {
    const m = JSON.parse(await fs.readFile(path.join(SHAPES, name, "manifest.json"), "utf-8"));
    const example = pageExample(await fs.readFile(path.join(SHAPES, name, "page.html"), "utf-8"));
    return { name, title: displayName(name), description: m.description || "", example };
  }));
  const outsides = [];
  for (const name of onePage) {
    const file = path.join(SHAPES, name, "closed.js");
    if (await fs.pathExists(file)) outsides.push({ name, file });
  }

  // The page: the editor host plus every live shape's own index.js, one bundle. Template shapes
  // (note, marble) have no index.js: the engine draws them from their templates, carried here.
  const isTemplate = (v) => templates.has(v.name);
  const imports = shapes.map((v, i) => (isTemplate(v) ? `const v${i} = {};` : `import * as v${i} from ${JSON.stringify(path.join(SHAPES, v.name, "index.js"))};`));
  const modules = shapes.map((v, i) => {
    const t = templates.get(v.name);
    const meta = { name: v.name, hasCss: v.hasCss, hasBrowser: v.hasBrowser, ...(t && { object: { name: t.name, manifest: t.manifest, templates: t.templates } }) };
    return `{ ...${JSON.stringify(meta)}, module: v${i} }`;
  });
  const pageData = pages.map(({ schema, ...rest }) => rest);
  await esbuild.build({
    stdin: {
      contents: `import { start } from ${JSON.stringify(path.join(EDITOR, "ui.js"))};\n${imports.join("\n")}\n${outsides.map((o, i) => `import { renderClosed as o${i} } from ${JSON.stringify(o.file)};`).join("\n")}\nstart({ modules: [${modules.join(",\n")}], pages: ${JSON.stringify(pageData)}, onePages: ${JSON.stringify(onePages)}, outsides: { ${outsides.map((o, i) => `${JSON.stringify(o.name)}: o${i}`).join(", ")} } });\n`,
      resolveDir: ROOT,
      sourcefile: "visualizer-editor-entry.js",
    },
    bundle: true,
    platform: "browser",
    format: "esm",
    inject: [SHIM],
    outfile: path.join(OUT, "editor.js"),
    logLevel: "warning",
  });
  // The page's own look, then the one tool belt's (lib/visualizers/_engine/belt.css).
  await fs.outputFile(path.join(OUT, "editor.css"),
    (await fs.readFile(path.join(EDITOR, "editor.css"), "utf-8")) + "\n" +
    (await fs.readFile(path.join(SHAPES, "_engine", "belt.css"), "utf-8")));

  // Each shape's styles and browser behavior, exactly as the site ships them,
  // plus the article page every note is drawn inside.
  await fs.copy(path.join(SHAPES, "article", "styles.css"), path.join(OUT, "assets", "article.css"));
  for (const v of shapes) {
    const dir = path.join(SHAPES, v.name);
    if (v.hasCss) await fs.copy(path.join(dir, "styles.css"), path.join(OUT, "assets", `${v.name}.css`));
    // A shape's example pictures (its starter note points at them), e.g. the vinyl sleeve's covers.
    if (await fs.pathExists(path.join(dir, "example"))) await fs.copy(path.join(dir, "example"), path.join(OUT, "assets", v.name, "example"));
    if (v.hasBrowser) {
      await esbuild.build({
        entryPoints: [path.join(dir, "browser.js")],
        bundle: true,
        format: "iife",
        outfile: path.join(OUT, "assets", `${v.name}.js`),
        logLevel: "warning",
      });
    }
  }
  for (const p of pages) {
    await fs.outputFile(path.join(OUT, p.name, "index.html"),
      page({ title: `${p.title} · Bloob Haus visualizers`, view: "editor", root: "../", visualizer: p.name }));
    await fs.outputFile(path.join(OUT, p.name, "ai.md"), aiCard(p));
  }

  await fs.copy(path.join(ROOT, "themes/_base/assets/css/base.css"), path.join(OUT, "themes", "base.css"));
  await fs.copy(path.join(EDITOR, "base-tokens.css"), path.join(OUT, "themes", "base-tokens.css"));
  await fs.outputFile(path.join(OUT, "index.html"), page({ title: "Bloob Haus visualizers", view: "catalog", root: "./" }));
  await fs.outputFile(path.join(OUT, "llms.txt"), aiIndex(pages));
  // The live previews run in a sandboxed frame (origin "null"), so even this site's own example
  // pictures count as cross-site for a 3D texture: let any page read the public assets.
  await fs.outputFile(path.join(OUT, "_headers"), "/assets/*\n  Access-Control-Allow-Origin: *\n");
  // One guide, one root (2026-12-02): the repo's making-visualizers.md is what every AI is sent to.
  const guide = await fs.readFile(path.join(ROOT, "docs/architecture/making-visualizers.md"), "utf-8");
  await fs.outputFile(path.join(OUT, "making-a-visualizer.md"), servedGuide(guide));

  console.log(`[visualizers] ${pages.length} pages, ${shapes.length} shapes: ${shapes.map((v) => v.name).join(", ")}; one-page: ${onePage.join(", ") || "none"}`);
  return { shapes, pages };
}

if (isMainModule(import.meta.url)) {
  await build();
  if (process.argv.includes("--serve")) {
    const ctx = await esbuild.context({});
    const { port } = await ctx.serve({ servedir: OUT, port: 8020 });
    console.log(`[visualizers] http://localhost:${port}/`);
  }
}
