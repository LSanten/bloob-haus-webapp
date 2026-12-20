/**
 * For the haus's browser tests: its two pages in a real Chromium, published as the site publishes them, and
 * hands to use them with. The folder is the browser's own private one (the same handles a picked folder
 * gives); only the picker is stood in for, since no script may press it.
 * Each test file calls inBrowser() once; its tests skip cleanly when no chromium is available.
 */
import { beforeAll, afterAll, afterEach, vi } from "vitest";
import fs from "fs-extra";
import os from "os";
import path from "path";
import { publishPages } from "../../../scripts/build-visualizer-editor.js";

export const SITE = "http://localhost/visualizers";
export const FOLDER = {
  "_index.md": "# My place\n",
  "README.md": "Not in a room.\n",
  "Kitchen/_index.md": "# Kitchen\n",
  "Kitchen/Shopping/_index.md": "---\nholds: sticky note\n---\n# Shopping\n",
  "Kitchen/Shopping/Rice.md": "Rice\n",
  "Kitchen/Shopping/Tea.md": "Tea, the green one\n",
  "Kitchen/Recipes/Soup.md": "# Soup\n\nBoil it **well**.\n\n- [a site](https://example.org)\n",
  "Workshop/_index.md": "# Workshop\n",
  "Workshop/Later/_index.md": "# Later\n",
};

let browser = null, out = null;
const open = [];
// Frosted glass and grain cost a test more than half of every frame, and only someone looking sees them.
const UNPAINTED = "*,*::before,*::after{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}body::after{background-image:none!important}";
export function inBrowser() {
  // A whole suite runs next to these: a busy computer is slow, not wrong.
  vi.setConfig({ testTimeout: 20000, expect: { poll: { timeout: 5000 } } });
  beforeAll(async () => {
    out = await fs.mkdtemp(path.join(os.tmpdir(), "haus-"));
    await publishPages(out);
    try {
      const { chromium } = await import("@playwright/test");
      browser = await chromium.launch();
    } catch { browser = null; }
  }, 60000);
  afterAll(async () => { await browser?.close(); await fs.remove(out); });
  afterEach(async () => { while (open.length) await open.pop().close(); });
  return () => !!browser;
}

export async function visit(where, { size = { width: 1200, height: 800 }, reducedMotion = "reduce", painted = false, ...more } = {}) {
  const ctx = await browser.newContext({ viewport: size, reducedMotion, ...more });
  open.push(ctx);
  if (!painted) await ctx.addInitScript((css) => addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: css }))), UNPAINTED);
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const file = path.join(out, decodeURIComponent(url.pathname).replace(/^\/visualizers\//, ""), url.pathname.endsWith("/") ? "index.html" : "");
    if (url.hostname === "localhost" && (await fs.pathExists(file))) return route.fulfill({ contentType: "text/html", body: await fs.readFile(file, "utf-8") });
    return route.fulfill({ status: 404, body: "" });
  });
  await page.goto(`${SITE}/${where}`);
  return page;
}
/** Waits until nothing moves any more. What only breathes (the grain) never ends, and does not count. */
export const settled = (page) => page.evaluate(async () => {
  const moving = () => document.getAnimations().filter((a) => a.playState === "running" && a.effect.getComputedTiming().endTime !== Infinity);
  for (let all = moving(); all.length; all = moving()) await Promise.allSettled(all.map((a) => a.finished));
});
/** The example haus with motion on, and its arrival already over. */
export async function moving() {
  const page = await visit("haus/", { reducedMotion: "no-preference" });
  await page.evaluate(() => { for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime !== Infinity) a.finish(); });
  await settled(page);
  return page;
}
export const box = (page, name) => page.locator(".box", { has: page.getByRole("button", { name: new RegExp(`^${name},`) }) });
export const opened = (page) => page.locator(".open:not(.is-closing)");
export const words = (page) => page.locator(".open__things .note:not(.note--blank) .note__words").allInnerTexts();
export const address = (page) => page.evaluate(() => decodeURIComponent(location.hash));

/** Opens the holder with a folder in it, as if it had been picked. */
export async function holding(files, options) {
  const page = await visit("haus/folder/", options);
  await page.evaluate(async (files) => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("my folder", { create: true });
    for (const [name, text] of Object.entries(files)) {
      const parts = name.split("/"), file = parts.pop();
      let dir = root;
      for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true });
      if (!file) continue;
      const w = await (await dir.getFileHandle(file, { create: true })).createWritable();
      await w.write(text); await w.close();
    }
    window.showDirectoryPicker = async () => root;
    window.folderNow = async () => {
      const all = {};
      const walk = async (dir, at) => { for await (const e of dir.values()) if (e.kind === "directory") await walk(e, `${at}${e.name}/`); else all[at + e.name] = await (await e.getFile()).text(); };
      await walk(root, "");
      return all;
    };
  }, files);
  await page.getByRole("button", { name: "Choose a folder" }).click();
  const haus = page.frameLocator("iframe");
  await haus.locator("body.is-held").waitFor(); // the folder has arrived, in place of the example
  return { page, haus, now: () => page.evaluate(() => window.folderNow()) };
}

/** Takes something with the mouse and carries it to a point, in steps as a hand does. It is not let go yet. */
export async function carry(page, thing, to) {
  const from = await middle(thing);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 9, from.y, { steps: 2 });
  await page.mouse.move(to.x, to.y, { steps: 8 });
}
export const middle = async (thing) => { const r = await thing.boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
export const inRoom = (page, i) => page.locator(".room").nth(i).locator(".box").evaluateAll((all) => all.map((n) => n.dataset.path.split("/").pop()));
export const inBox = (page) => page.locator(".open__things > li").evaluateAll((all) => all.map((n) => n.dataset.path?.split("/").pop().replace(/\.md$/, "") ?? "(blank)"));
export const note = (page, name) => page.locator(`.open__things > li[data-path$="/${name}"]`);

/** The example haus on a phone, with a real finger: touches go in where the browser gets them from the screen. */
export async function byFinger(size = { width: 390, height: 640 }) {
  const page = await visit("haus/", { size, hasTouch: true, isMobile: true });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, at) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ x: at.x, y: at.y }] : [] });
  const slide = async (from, to, steps) => { for (let i = 1; i <= steps; i++) await touch("touchMove", { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }); };
  return { page, touch, slide };
}
