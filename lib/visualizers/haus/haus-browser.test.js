/**
 * The haus in a real browser: open a box, write on the blank one, and find a new file in the folder.
 * The two pages are published as the site publishes them. The folder is the browser's own private one
 * (the same handles a picked folder gives); only the picker is stood in for, since no script may press it.
 * Skips cleanly when no chromium is available.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import fs from "fs-extra";
import os from "os";
import path from "path";
import { publishPages } from "../../../scripts/build-visualizer-editor.js";

const SITE = "http://localhost/visualizers";
const FOLDER = {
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

async function visit(where, { size = { width: 1200, height: 800 }, reducedMotion = "reduce", ...more } = {}) {
  const ctx = await browser.newContext({ viewport: size, reducedMotion, ...more });
  open.push(ctx);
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
const box = (page, name) => page.locator(".box", { has: page.getByRole("button", { name: new RegExp(`^${name},`) }) });
const opened = (page) => page.locator(".open:not(.is-closing)");
const words = (page) => page.locator(".open__things .note:not(.note--blank) .note__words").allInnerTexts();
const address = (page) => page.evaluate(() => decodeURIComponent(location.hash));

describe("the example haus", () => {
  it("shows rooms with their boxes, and an empty box has nothing peeking out", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/");
    expect(await page.locator("h1").innerText()).toBe("A small haus");
    expect(await page.locator(".room h2").allInnerTexts()).toEqual(["Garden room", "Kitchen", "Workshop"]);
    expect(await box(page, "Later").locator(".note").count()).toBe(0);
    expect(await box(page, "Seeds").locator(".note").count()).toBe(5);
    expect(page.errors).toEqual([]);
  });

  it("no box is cut off by its room, at any width", async (ctx) => {
    if (!browser) return ctx.skip();
    for (const size of [{ width: 320, height: 600 }, { width: 390, height: 800 }, { width: 700, height: 500 }, { width: 1200, height: 800 }, { width: 2200, height: 1100 }]) {
      const page = await visit("haus/", { size });
      const seen = await page.evaluate(() => [...document.querySelectorAll(".room")].flatMap((room) => {
        const r = room.getBoundingClientRect();
        return [...room.querySelectorAll(".box")].map((box) => box.getBoundingClientRect()).map((b) => b.width > 60 && b.left >= r.left && b.right <= r.right && b.bottom <= r.bottom && b.top >= r.top);
      }));
      expect(seen, `${size.width} wide`).toEqual(Array(5).fill(true)); // the example has five boxes
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${size.width} wide, sideways`).toBeLessThanOrEqual(0);
    }
  });

  it("a box opens with the blank one first, and its address is the folder's path", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/");
    await box(page, "Seeds").click();
    await expect.poll(() => opened(page).count()).toBe(1);
    expect(await address(page)).toBe("#Garden room/Seeds");
    expect(await page.locator(".open__things > li").first().locator("textarea").count()).toBe(1);
    expect(await words(page)).toHaveLength(5);
    expect(await page.locator("#haus").evaluate((n) => n.inert)).toBe(true);
  });

  it("empty space, Escape and the browser's back button all go back, and the box gets the focus again", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/");
    for (const back of [() => page.mouse.click(1190, 400), () => page.keyboard.press("Escape"), () => page.goBack()]) {
      await box(page, "Seeds").click();
      await expect.poll(() => opened(page).count()).toBe(1);
      await back();
      await expect.poll(() => opened(page).count()).toBe(0);
      expect(await address(page)).toBe("");
      expect(await page.evaluate(() => document.activeElement.getAttribute("aria-label"))).toMatch(/^Seeds,/);
      expect(await page.locator("#haus").evaluate((n) => n.inert)).toBe(false);
    }
  });

  it("a press that began on words is not a way back", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/");
    await box(page, "Seeds").click();
    const area = page.locator(".open textarea");
    await area.fill("some words to mark");
    const r = await area.boundingBox();
    await page.mouse.move(r.x + 40, r.y + 25);
    await page.mouse.down();
    await page.mouse.move(4, 400, { steps: 4 });
    await page.mouse.up();
    expect(await opened(page).count()).toBe(1);
    expect(await area.inputValue()).toBe("some words to mark");
  });

  it("a thing is read large, with its links, and going back leaves the box open", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/");
    await box(page, "Recipes").click();
    await page.getByRole("button", { name: "Read Lemon rice" }).click();
    expect(await address(page)).toBe("#Kitchen/Recipes/Lemon rice.md");
    expect(await page.locator(".reading .note__words").innerText()).toContain("Rub the lemon's skin into the butter.");
    await page.keyboard.press("Escape");
    await expect.poll(() => page.locator(".reading:not(.is-closing)").count()).toBe(0);
    expect(await opened(page).count()).toBe(1);
  });

  it("a link straight to a box opens it, and going back stays on the page", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/#Kitchen/Recipes");
    await expect.poll(() => opened(page).count()).toBe(1);
    await page.keyboard.press("Escape");
    await expect.poll(() => opened(page).count()).toBe(0);
    expect(page.url()).toContain("/visualizers/haus/");
  });

  it("what you write stays on the page, and the page says so", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/");
    await box(page, "Later").click();
    await page.locator(".open textarea").fill("A hammock");
    await page.getByRole("button", { name: "Keep" }).click();
    await expect.poll(() => words(page)).toEqual(["A hammock"]);
    expect(await page.locator("#said").innerText()).toMatch(/example/);
    expect(await page.locator(".open textarea").inputValue()).toBe("");
    await page.keyboard.press("Escape");
    await expect.poll(() => box(page, "Later").locator(".note").count()).toBe(1);
  });

  it("words not kept yet are never lost: they wait on the blank one, and peek out of their box", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/");
    await box(page, "Later").click();
    await page.locator(".open textarea").fill("half a thought");
    await page.keyboard.press("Escape");
    await expect.poll(() => box(page, "Later").locator(".note--draft").count()).toBe(1);
    expect(await page.locator("#said").innerText()).toMatch(/still/);
    await box(page, "Later").click();
    expect(await page.locator(".open textarea").inputValue()).toBe("half a thought");
  });

  it("there is no button to keep nothing", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/");
    await box(page, "Later").click();
    expect(await page.getByRole("button", { name: "Keep" }).count()).toBe(0);
    await page.locator(".open textarea").fill("   ");
    expect(await page.getByRole("button", { name: "Keep" }).count()).toBe(0);
    await page.locator(".open textarea").fill("x");
    expect(await page.getByRole("button", { name: "Keep" }).count()).toBe(1);
  });

  it("pointing at a note for feedback names where it is, never what it says", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/");
    await page.waitForFunction(() => document.querySelector(".bh-belt"));
    const said = await page.evaluate(async () => {
      const seen = [];
      const send = window.fetch;
      window.fetch = (url, o) => { if (o?.body) seen.push(String(o.body)); return url.includes("feedback") ? Promise.resolve(new Response("{}", { status: 200 })) : send(url, o); };
      window.__seen = seen;
      return true;
    });
    expect(said).toBe(true);
    await page.locator(".bh-belt__main").click();
    await page.getByRole("button", { name: /Feedback or a wish/ }).first().click();
    await page.getByRole("button", { name: /Point at something/ }).click();
    await page.locator(".room h2").first().click();
    await expect.poll(() => page.locator(".bh-belt").innerText()).toMatch(/h2|room/);
    expect(await page.locator(".bh-belt").innerText()).not.toMatch(/Garden/);
  });
});

/** Opens the holder with a folder in it, as if it had been picked. */
async function holding(files, options) {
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

describe("a folder of yours", () => {
  it("is a haus: rooms, boxes, and what the box says it holds", async (ctx) => {
    if (!browser) return ctx.skip();
    const { page, haus } = await holding({ ...FOLDER, "Workshop/Empty/": "" });
    expect(await haus.locator("h1").innerText()).toBe("My place");
    expect(await haus.locator(".room h2").allInnerTexts()).toEqual(["Kitchen", "Workshop"]);
    await haus.getByRole("button", { name: /^Shopping,/ }).click();
    expect(await haus.locator(".open__things .note--sticky:not(.note--blank)").count()).toBe(2);
    expect(await haus.locator("body").innerText()).not.toContain("Not in a room");
    expect(page.errors).toEqual([]);
  });

  it("writing on the blank one makes one new file with only those words, and changes nothing else", async (ctx) => {
    if (!browser) return ctx.skip();
    const { haus, now } = await holding(FOLDER);
    const before = await now();
    await haus.getByRole("button", { name: /^Shopping,/ }).click();
    await haus.locator(".open textarea").fill("Lemons, the small ones\nfrom the market");
    await haus.getByRole("button", { name: "Keep" }).click();
    await expect.poll(() => haus.locator("#said").innerText()).toContain("Lemons, the small ones.md");
    expect(await now()).toEqual({ ...before, "Kitchen/Shopping/Lemons, the small ones.md": "Lemons, the small ones\nfrom the market\n" });
    expect((await haus.locator(".open__things .note:not(.note--blank) .note__words").first().innerText()).split(/\s+/).join(" ")).toBe("Lemons, the small ones from the market");
  });

  it("a name that is taken gets a number, and the older note stays as it was", async (ctx) => {
    if (!browser) return ctx.skip();
    const { haus, now } = await holding(FOLDER);
    await haus.getByRole("button", { name: /^Shopping,/ }).click();
    await haus.locator(".open textarea").fill("rice");
    await haus.locator(".open textarea").press("ControlOrMeta+Enter");
    await expect.poll(async () => Object.keys(await now()).filter((f) => /rice/i.test(f)).sort()).toEqual(["Kitchen/Shopping/Rice.md", "Kitchen/Shopping/rice 2.md"]);
    expect((await now())["Kitchen/Shopping/Rice.md"]).toBe("Rice\n");
  });

  it("when the folder cannot keep it, the words stay and the page says why", async (ctx) => {
    if (!browser) return ctx.skip();
    const { page, haus } = await holding(FOLDER);
    await page.evaluate(() => { FileSystemFileHandle.prototype.createWritable = async () => { throw new DOMException("no", "NotAllowedError"); }; });
    await haus.getByRole("button", { name: /^Shopping,/ }).click();
    await haus.locator(".open textarea").fill("Salt");
    await haus.getByRole("button", { name: "Keep" }).click();
    await expect.poll(() => haus.locator("#said").innerText()).toMatch(/did not allow/);
    expect(await haus.locator(".open textarea").inputValue()).toBe("Salt");
    expect(await haus.getByRole("button", { name: "Keep" }).isEnabled()).toBe(true);
  });

  it("what changed in the folder meanwhile is there when you come back, and what you were writing stays", async (ctx) => {
    if (!browser) return ctx.skip();
    const { page, haus } = await holding(FOLDER);
    await haus.getByRole("button", { name: /^Shopping,/ }).click();
    await haus.locator(".open textarea").fill("still writing");
    await page.evaluate(async () => {
      const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("my folder");
      const shop = await (await root.getDirectoryHandle("Kitchen")).getDirectoryHandle("Shopping");
      const w = await (await shop.getFileHandle("Plums.md", { create: true })).createWritable();
      await w.write("Plums"); await w.close();
      dispatchEvent(new Event("focus"));
    });
    await expect.poll(() => haus.locator(".open__things .note--sticky:not(.note--blank)").count()).toBe(3);
    expect(await haus.locator(".open textarea").inputValue()).toBe("still writing");
    expect(await haus.locator(".open textarea").evaluate((n) => document.activeElement === n)).toBe(true);
  });

  it("the browser's back button closes the box, then the folder", async (ctx) => {
    if (!browser) return ctx.skip();
    const { page, haus } = await holding(FOLDER);
    await haus.getByRole("button", { name: /^Shopping,/ }).click();
    await expect.poll(() => haus.locator(".open:not(.is-closing)").count()).toBe(1);
    await page.evaluate(() => history.back());
    await expect.poll(() => haus.locator(".open:not(.is-closing)").count()).toBe(0);
    await page.evaluate(() => history.back());
    await expect.poll(() => page.getByRole("button", { name: "Choose a folder" }).isVisible()).toBe(true);
  });

  it("a folder without folders says what would make it a haus", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/folder/");
    await page.evaluate(async () => {
      const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("bare", { create: true });
      window.showDirectoryPicker = async () => root;
    });
    await page.getByRole("button", { name: "Choose a folder" }).click();
    await expect.poll(() => page.frameLocator("iframe").locator(".plan").innerText()).toMatch(/folders/i);
  });

  it("choosing nothing is fine, and a browser that cannot open a folder says so", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/folder/");
    await page.evaluate(() => { window.showDirectoryPicker = async () => { throw new DOMException("", "AbortError"); }; });
    await page.getByRole("button", { name: "Choose a folder" }).click();
    await expect.poll(() => page.locator("#said").innerText()).toMatch(/No folder/);
    const other = await visit("haus/folder/");
    await other.addInitScript(() => { delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker; });
    await other.reload();
    expect(await other.getByRole("button", { name: "Choose a folder" }).count()).toBe(0);
    expect(await other.locator("main").innerText()).toMatch(/Chrome|Edge/);
  });

  it("only the haus it holds is listened to, and only to add", async (ctx) => {
    if (!browser) return ctx.skip();
    const { page, haus, now } = await holding(FOLDER);
    const before = await now();
    await page.evaluate(() => postMessage({ type: "bloob-folder-change", id: 1, change: { kind: "add", folder: "Kitchen/Shopping", md: "from elsewhere" } }, "*"));
    await haus.locator("body").evaluate(() => {
      for (const change of [{ kind: "delete", folder: "Kitchen/Shopping" }, { kind: "add", folder: "Kitchen", md: "x" }, { kind: "add", folder: "../x", md: "x" }]) parent.postMessage({ type: "bloob-folder-change", id: 99, change }, "*");
    });
    await page.waitForTimeout(150);
    expect(await now()).toEqual(before);
  });
});

describe("with motion", () => {
  it("the same haus has the same plan, whether it arrives with motion or not", async (ctx) => {
    if (!browser) return ctx.skip();
    const plans = [];
    for (const reducedMotion of ["reduce", "no-preference"]) {
      const page = await visit("haus/", { reducedMotion, size: { width: 1360, height: 820 } });
      await page.waitForTimeout(900);
      plans.push(await page.locator(".room").evaluateAll((all) => all.map((r) => [r.style.left, r.style.top, r.style.width, r.style.height])));
    }
    expect(plans[1]).toEqual(plans[0]);
  });
  it("the glass of an opening box is clear or blurred from its first moment, and never jumps", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/", { reducedMotion: "no-preference" });
    await page.waitForTimeout(700);
    await box(page, "Seeds").click();
    // anything see-through around the sheet would switch its blur off while it lasts
    const around = await page.locator(".open__sheet").evaluate((sheet) => {
      const seen = [];
      for (let n = sheet.parentElement; n && n !== document.body; n = n.parentElement) seen.push(n.getAnimations().filter((a) => a.effect.getKeyframes().some((f) => "opacity" in f)).length + (getComputedStyle(n).opacity === "1" ? 0 : 1));
      return seen;
    });
    expect(around.every((n) => n === 0)).toBe(true);
  });
  it("the blank one waits until the box's name has passed over its place", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/", { reducedMotion: "no-preference" });
    await page.waitForTimeout(700);
    const crossed = await page.evaluate(() => {
      [...document.querySelectorAll(".box button")].find((b) => b.getAttribute("aria-label").startsWith("Seeds,")).click();
      const blank = document.querySelector(".note--blank"), name = document.querySelector(".open__name"), all = [blank, name].flatMap((n) => n.getAnimations()), seen = [];
      for (const a of all) a.pause();
      for (let t = 0; t <= 480; t += 12) {
        for (const a of all) a.currentTime = t;
        const b = blank.getBoundingClientRect(), n = name.getBoundingClientRect();
        if (getComputedStyle(blank).opacity > 0.03 && n.left < b.right && n.right > b.left && n.top < b.bottom && n.bottom > b.top) seen.push(t);
      }
      return { times: all.length, seen };
    });
    expect(crossed.times).toBeGreaterThan(1);
    expect(crossed.seen).toEqual([]);
  });
  it("what goes back to its place turns back on the way, and does not snap at the end", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/", { reducedMotion: "no-preference" });
    await page.waitForTimeout(700);
    // how far each thing still is from the angle it will lie at, just before it arrives
    const nearly = (shut, thing, lies) => page.evaluate(async ([shut, thing, lies]) => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      while (!document.querySelector(shut)) await new Promise((ok) => setTimeout(ok, 1));
      const end = [...document.querySelectorAll(lies)].map((n) => parseFloat(n.style.getPropertyValue(n.closest(".box") ? "--pa" : "--a")));
      return [...document.querySelectorAll(`${shut} ${thing}`)].map((n, i) => {
        const a = n.getAnimations().at(-1);
        a.currentTime = a.effect.getTiming().duration * 0.97;
        return { end: end[i], off: Math.abs(parseFloat(getComputedStyle(n).rotate) - end[i]) };
      });
    }, [shut, thing, lies]);
    await box(page, "Seeds").click();
    await page.waitForTimeout(700);
    await page.getByRole("button", { name: "Read What grows in shade" }).click();
    await page.waitForTimeout(700);
    const large = await nearly(".reading.is-closing", ".note", '.open__things [data-path$="What grows in shade.md"] .note');
    expect(large).toHaveLength(1);
    expect(Math.abs(large[0].end)).toBeGreaterThan(1); // it leans in the box, so there is something to turn back
    expect(large[0].off).toBeLessThan(0.3);
    await page.waitForTimeout(700);
    const small = await nearly(".open.is-closing", "li[data-path] .note", ".box.is-out .note");
    expect(small).toHaveLength(5);
    expect(Math.max(...small.map((x) => x.off))).toBeLessThan(0.3);
  });
  it("a box grows open and closes again, and leaves nothing behind", async (ctx) => {
    if (!browser) return ctx.skip();
    const page = await visit("haus/", { reducedMotion: "no-preference" });
    await page.waitForTimeout(700);
    await box(page, "Seeds").click();
    await page.waitForTimeout(700);
    await page.keyboard.press("Escape");
    await expect.poll(() => page.locator(".open").count()).toBe(0);
    await box(page, "Recipes").click();
    await page.keyboard.press("Escape");
    await box(page, "Seeds").click();
    await page.waitForTimeout(900);
    expect(await page.locator(".open").count()).toBe(1);
    expect(await page.locator(".open__name").innerText()).toBe("Seeds");
    expect(page.errors).toEqual([]);
  });
});
