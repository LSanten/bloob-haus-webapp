/**
 * The haus in a real browser: open a box, write on the blank one, and find a new file in the folder.
 */
import { describe, it, expect } from "vitest";
import { inBrowser, FOLDER, visit, holding, box, opened, words, address, note, byFinger, middle } from "./in-browser.js";

const there = inBrowser();

describe("the example haus", () => {
  it("shows rooms with their boxes, and an empty box has nothing peeking out", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await visit("haus/");
    expect(await page.locator("h1").innerText()).toBe("A small haus");
    expect(await page.locator(".room h2").allInnerTexts()).toEqual(["Garden room", "Kitchen", "Workshop"]);
    expect(await box(page, "Later").locator(".note").count()).toBe(0);
    expect(await box(page, "Seeds").locator(".note").count()).toBe(5);
    expect(page.errors).toEqual([]);
  });

  it("what a room is for stands under its name, and a room that says nothing shows nothing", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await visit("haus/");
    const said = await page.evaluate(() => [...document.querySelectorAll(".room")].map((room) => {
      const name = room.querySelector("h2").getBoundingClientRect(), it = room.querySelector(".room__for"), first = room.querySelector(".box")?.getBoundingClientRect();
      const r = it?.getBoundingClientRect();
      return it ? [it.textContent, r.top >= name.bottom - 1 && (!first || r.bottom <= first.top)] : null;
    }));
    expect(said).toEqual([["Where things grow, and nothing has to be finished", true], ["What we cook for each other", true], null]);
  });

  it("no box is cut off by its room, at any width", async (ctx) => {
    if (!there()) return ctx.skip();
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
    if (!there()) return ctx.skip();
    const page = await visit("haus/");
    await box(page, "Seeds").click();
    await expect.poll(() => opened(page).count()).toBe(1);
    expect(await address(page)).toBe("#Garden room/Seeds");
    expect(await page.locator(".open__things > li").first().locator("textarea").count()).toBe(1);
    expect(await words(page)).toHaveLength(5);
    expect(await page.locator("#haus").evaluate((n) => n.inert)).toBe(true);
  });

  it("empty space, Escape and the browser's back button all go back, and the box gets the focus again", async (ctx) => {
    if (!there()) return ctx.skip();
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
    if (!there()) return ctx.skip();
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
    if (!there()) return ctx.skip();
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
    if (!there()) return ctx.skip();
    const page = await visit("haus/#Kitchen/Recipes");
    await expect.poll(() => opened(page).count()).toBe(1);
    await page.keyboard.press("Escape");
    await expect.poll(() => opened(page).count()).toBe(0);
    expect(page.url()).toContain("/visualizers/haus/");
  });

  it("what you write stays on the page, and the page says so", async (ctx) => {
    if (!there()) return ctx.skip();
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
    if (!there()) return ctx.skip();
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
    if (!there()) return ctx.skip();
    const page = await visit("haus/");
    await box(page, "Later").click();
    expect(await page.getByRole("button", { name: "Keep" }).count()).toBe(0);
    await page.locator(".open textarea").fill("   ");
    expect(await page.getByRole("button", { name: "Keep" }).count()).toBe(0);
    await page.locator(".open textarea").fill("x");
    expect(await page.getByRole("button", { name: "Keep" }).count()).toBe(1);
  });

  it("pointing at a note for feedback names where it is, never what it says", async (ctx) => {
    if (!there()) return ctx.skip();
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

  it("on a phone the ground comes up under the round button: a tap there opens no box you cannot see, and still leads back", async (ctx) => {
    if (!there()) return ctx.skip();
    const { page, touch, slide } = await byFinger({ width: 390, height: 500 });
    await box(page, "Recipes").evaluate((n) => { const r = n.getBoundingClientRect(); scrollBy(0, r.top + r.height / 2 - 492); });
    const under = await box(page, "Recipes").boundingBox(), foot = { x: 150, y: 492 };
    expect(under.y < foot.y && under.y + under.height > foot.y).toBe(true); // it does lie there
    await page.touchscreen.tap(foot.x, foot.y);
    await page.waitForTimeout(300);
    expect(await page.locator(".open").count()).toBe(0);
    await box(page, "Seeds").tap();
    await expect.poll(() => opened(page).count()).toBe(1);
    expect(await page.locator(".hint").innerText()).toBe("Tap the empty space to go back. Rest a finger on a note to move it.");
    await touch("touchStart", foot); // but a swipe from there scrolls the box, as from anywhere
    await slide(foot, { x: foot.x, y: foot.y - 160 }, 8);
    await touch("touchEnd");
    await expect.poll(() => page.locator(".open").evaluate((n) => n.scrollTop)).toBeGreaterThan(60);
    await page.waitForTimeout(600);
    const frogs = page.locator('.open__things > li[data-path$="/Frogs.md"]');
    await frogs.evaluate((n) => { const r = n.getBoundingClientRect(); n.closest(".open").scrollTop += r.top + r.height / 2 - 470; });
    const hidden = await middle(frogs);
    expect(Math.round(hidden.y)).toBe(470); // a note lies there, under the ground
    await page.touchscreen.tap(hidden.x, hidden.y);
    await expect.poll(() => opened(page).count()).toBe(0);
    expect(await page.locator(".reading").count()).toBe(0);
    // a very short window (a page zoomed to 300%) keeps its room
    await page.setViewportSize({ width: 390, height: 300 });
    expect(await page.locator(".ground").isVisible()).toBe(false);
  });
});

describe("a folder of yours", () => {
  it("a purpose as long as a sentence can be read whole, in a narrow room too, and pushes no box out", async (ctx) => {
    if (!there()) return ctx.skip();
    const room = (name, purpose, boxes) => Object.fromEntries([[`${name}/_index.md`, `# ${name}\n## ${purpose}\n`], ...boxes.map((b) => [`${name}/${b}/_index.md`, `# ${b}\n`])]);
    const { page, haus } = await holding({
      ...room("Planning", "The larger planning: how our work relates to the larger project, and what is blocking other things", ["Goals", "Decisions", "Ties", "Pages"]),
      ...room("Drawing", "We are just exploring flows and things here", ["Shelf", "Wishes", "Ideas"]),
      ...room("Making", "What gets built", ["Questions", "To build"]),
      ...room("Outside", "Our values and outside communications, where we probably design parts of our website", ["Values"]),
    });
    for (const size of [{ width: 1280, height: 900 }, { width: 1024, height: 700 }, { width: 390, height: 800 }, { width: 320, height: 600 }]) {
      await page.setViewportSize(size);
      await page.waitForTimeout(250);
      const seen = await haus.locator(".room").evaluateAll((rooms) => rooms.map((room) => {
        const it = room.querySelector(".room__for"), r = room.getBoundingClientRect(), boxes = [...room.querySelectorAll(".box")].map((b) => b.getBoundingClientRect());
        return [it.scrollHeight <= it.clientHeight + 1, boxes.every((b) => b.bottom <= r.bottom && b.right <= r.right && b.top >= it.getBoundingClientRect().bottom)];
      }));
      expect(seen, `${size.width} wide`).toEqual(Array(4).fill([true, true]));
    }
  });

  it("is a haus: rooms, boxes, and what the box says it holds", async (ctx) => {
    if (!there()) return ctx.skip();
    const { page, haus } = await holding({ ...FOLDER, "Workshop/Empty/": "" });
    expect(await haus.locator("h1").innerText()).toBe("My place");
    expect(await haus.locator(".room h2").allInnerTexts()).toEqual(["Kitchen", "Workshop"]);
    await haus.getByRole("button", { name: /^Shopping,/ }).click();
    expect(await haus.locator(".open__things .note--sticky:not(.note--blank)").count()).toBe(2);
    expect(await haus.locator("body").innerText()).not.toContain("Not in a room");
    expect(page.errors).toEqual([]);
  });

  it("writing on the blank one makes one new file with only those words, and changes nothing else", async (ctx) => {
    if (!there()) return ctx.skip();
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
    if (!there()) return ctx.skip();
    const { haus, now } = await holding(FOLDER);
    await haus.getByRole("button", { name: /^Shopping,/ }).click();
    await haus.locator(".open textarea").fill("rice");
    await haus.locator(".open textarea").press("ControlOrMeta+Enter");
    await expect.poll(async () => Object.keys(await now()).filter((f) => /rice/i.test(f)).sort()).toEqual(["Kitchen/Shopping/Rice.md", "Kitchen/Shopping/rice 2.md"]);
    expect((await now())["Kitchen/Shopping/Rice.md"]).toBe("Rice\n");
  });

  it("when the folder cannot keep it, the words stay and the page says why", async (ctx) => {
    if (!there()) return ctx.skip();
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
    if (!there()) return ctx.skip();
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
    if (!there()) return ctx.skip();
    const { page, haus } = await holding(FOLDER);
    await haus.getByRole("button", { name: /^Shopping,/ }).click();
    await expect.poll(() => haus.locator(".open:not(.is-closing)").count()).toBe(1);
    await page.evaluate(() => history.back());
    await expect.poll(() => haus.locator(".open:not(.is-closing)").count()).toBe(0);
    await page.evaluate(() => history.back());
    await expect.poll(() => page.getByRole("button", { name: "Choose a folder" }).isVisible()).toBe(true);
  });

  it("a folder without folders says what would make it a haus", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await visit("haus/folder/");
    await page.evaluate(async () => {
      const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("bare", { create: true });
      window.showDirectoryPicker = async () => root;
    });
    await page.getByRole("button", { name: "Choose a folder" }).click();
    await expect.poll(() => page.frameLocator("iframe").locator(".plan").innerText()).toMatch(/folders/i);
  });

  it("choosing nothing is fine, and a browser that cannot open a folder says so", async (ctx) => {
    if (!there()) return ctx.skip();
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
    if (!there()) return ctx.skip();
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
