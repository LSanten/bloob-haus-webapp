/**
 * The haus in a real browser: doors between rooms, and things picked up and put down, by mouse, finger and keys.
 */
import { describe, it, expect } from "vitest";
import { inBrowser, FOLDER, visit, holding, box, opened, carry, byFinger, middle, inRoom, inBox, note } from "./in-browser.js";

const there = inBrowser();

describe("doors", () => {
  it("there is one between each two rooms that lie next to each other; it opens both rims and covers no box and no name", async (ctx) => {
    if (!there()) return ctx.skip();
    // three rooms: one beside the two others, all in a row on a very wide screen, all in a pile on a phone
    for (const [size, how] of [[{ width: 1200, height: 800 }, 3], [{ width: 2200, height: 1100 }, 2], [{ width: 390, height: 800 }, 2], [{ width: 320, height: 600 }, 2]]) {
      const page = await visit("haus/", { size });
      const doors = await page.evaluate(() => {
        const rect = (n) => n.getBoundingClientRect(), rooms = [...document.querySelectorAll(".room")].map(rect);
        const words = [...document.querySelectorAll(".room h2")].map((n) => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); });
        const over = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        return [...document.querySelectorAll(".door")].map((n) => {
          const d = rect(n), [a, b] = n.dataset.rooms.split(" ").map((i) => rooms[i]);
          const gap = n.classList.contains("door--under") ? [[a, b].sort((p, q) => p.top - q.top), "bottom", "top"] : [[a, b].sort((p, q) => p.left - q.left), "right", "left"];
          const [[first, second], end, start] = gap;
          return { opens: d[start] <= first[end] - 1 && d[end] >= second[start] + 1, covers: [...[...document.querySelectorAll(".box")].map(rect), ...words].filter((r) => over(d, r)).length, hit: document.elementFromPoint((d.left + d.right) / 2, (d.top + d.bottom) / 2) === n };
        });
      });
      expect(doors, `${size.width} wide`).toEqual(Array(how).fill({ opens: true, covers: 0, hit: false }));
    }
  });
});

describe("picking things up", () => {
  it("a box carried to another's place takes it, the others make room, and it is still there the next time", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await visit("haus/");
    expect(await inRoom(page, 0)).toEqual(["Drawings", "Later", "Seeds"]);
    const rooms = () => page.locator(".room, .door").evaluateAll((all) => all.map((n) => n.getAttribute("style")));
    const still = await rooms();
    await carry(page, box(page, "Seeds"), await middle(box(page, "Drawings")));
    expect(await inRoom(page, 0)).toEqual(["Seeds", "Drawings", "Later"]); // while it is in the hand
    await page.mouse.up();
    expect(await opened(page).count()).toBe(0); // putting down is not a click
    expect(await page.locator(".carried").count()).toBe(0);
    expect(await inRoom(page, 0)).toEqual(["Seeds", "Drawings", "Later"]);
    expect(await rooms()).toEqual(still); // rooms and doors hold still
    await page.reload();
    expect(await inRoom(page, 0)).toEqual(["Seeds", "Drawings", "Later"]);
    expect(page.errors).toEqual([]);
  });

  it("a click still opens, even one that slips a little", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await visit("haus/"), at = await middle(box(page, "Seeds"));
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + 3, at.y + 2);
    await page.mouse.up();
    await expect.poll(() => opened(page).count()).toBe(1);
    const n = await middle(note(page, "Moon.md"));
    await page.mouse.click(n.x, n.y);
    await expect.poll(() => page.locator(".reading").count()).toBe(1);
  });

  it("after something was put down, the very next click works", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await visit("haus/");
    await carry(page, box(page, "Seeds"), await middle(box(page, "Drawings")));
    await page.mouse.up();
    await box(page, "Later").click();
    await expect.poll(() => page.locator(".open__name").innerText()).toBe("Later");
  });

  it("a note moves in its open box, the blank one stays first, and the closed box shows them in that order", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await visit("haus/");
    await box(page, "Seeds").click();
    expect(await inBox(page)).toEqual(["(blank)", "A bench under the plum tree", "Rain barrel", "What grows in shade", "Moon", "Frogs"]);
    await carry(page, note(page, "Frogs.md"), await middle(page.locator(".note--blank")));
    expect(await inBox(page)).toEqual(["(blank)", "Frogs", "A bench under the plum tree", "Rain barrel", "What grows in shade", "Moon"]);
    await page.mouse.up();
    expect(await page.locator(".reading").count()).toBe(0);
    await page.keyboard.press("Escape");
    await expect.poll(() => opened(page).count()).toBe(0);
    expect((await box(page, "Seeds").locator(".note").evaluateAll((all) => all.map((n) => n.dataset.path.split("/").pop())))[0]).toBe("Frogs.md");
    await page.reload();
    await box(page, "Seeds").click();
    expect((await inBox(page)).slice(0, 2)).toEqual(["(blank)", "Frogs"]);
  });

  it("let go outside its room, or Escape, and it goes back to where it was", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await visit("haus/");
    await carry(page, box(page, "Seeds"), await middle(box(page, "Drawings")));
    await page.mouse.move((await middle(page.locator(".room").nth(1))).x, 200, { steps: 4 });
    expect(await inRoom(page, 0)).toEqual(["Drawings", "Later", "Seeds"]);
    await page.mouse.up();
    expect(await inRoom(page, 0)).toEqual(["Drawings", "Later", "Seeds"]);
    expect(await inRoom(page, 1)).toEqual(["Recipes"]);
    await box(page, "Seeds").click();
    await carry(page, note(page, "Frogs.md"), await middle(note(page, "Rain barrel.md")));
    await page.keyboard.press("Escape");
    expect((await inBox(page)).at(-1)).toBe("Frogs");
    await page.mouse.up();
    expect(await opened(page).count()).toBe(1); // Escape put the note back, and only that
    expect(await page.locator(".reading").count()).toBe(0);
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /haus/.test(k)))).toEqual([]);
  });

  it("near the window's edge the page goes along, but only once your hand goes there", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await visit("haus/", { size: { width: 390, height: 420 } }), far = () => page.evaluate(() => scrollY);
    const seeds = await box(page, "Seeds").boundingBox(), at = { x: seeds.x + 60, y: 350 }; // it looks out at the foot of the window
    expect(seeds.y).toBeLessThan(at.y);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + 12, at.y, { steps: 3 });
    expect(await page.locator(".carried").count()).toBe(1);
    await page.waitForTimeout(250);
    expect(await far()).toBe(0);
    await page.mouse.move(at.x + 12, 416, { steps: 3 });
    await expect.poll(far).toBeGreaterThan(40);
    await page.mouse.move(at.x, 12, { steps: 3 });
    await expect.poll(far).toBe(0);
    // and with the wheel, the gap goes along although the hand holds still
    await page.mouse.move(at.x, 200, { steps: 3 });
    expect(await inRoom(page, 0)).toEqual(["Seeds", "Drawings", "Later"]);
    await page.mouse.wheel(0, 120);
    await expect.poll(() => inRoom(page, 0)).toEqual(["Drawings", "Later", "Seeds"]);
    await page.keyboard.press("Escape");
    await page.mouse.up();
  });

  it("nothing sticks to the pointer when the page never heard the button come up", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await visit("haus/"), at = await middle(box(page, "Seeds"));
    await page.mouse.move(at.x, at.y);
    await box(page, "Seeds").locator(".press").evaluate((n, { x, y }) => n.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, isPrimary: true, pointerId: 1, pointerType: "mouse", button: 0, buttons: 1, clientX: x, clientY: y })), at);
    await page.mouse.move(at.x + 80, at.y - 60, { steps: 4 });
    expect(await page.locator(".carried").count()).toBe(0);
    await box(page, "Later").click();
    await expect.poll(() => opened(page).count()).toBe(1);
  });

  it("a swipe scrolls the page and picks nothing up, and neither does a finger that only stops it", async (ctx) => {
    if (!there()) return ctx.skip();
    const { page, touch, slide } = await byFinger(), seeds = await middle(box(page, "Seeds"));
    await touch("touchStart", seeds);
    await slide(seeds, { x: seeds.x, y: seeds.y - 160 }, 8);
    await touch("touchEnd");
    await touch("touchStart", { x: seeds.x, y: 300 }); // the page is still running on
    await page.waitForTimeout(450);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(60);
    expect(await page.locator(".carried").count()).toBe(0);
    await touch("touchEnd");
    expect(await inRoom(page, 0)).toEqual(["Drawings", "Later", "Seeds"]);
  });

  it("a finger that rests on a thing picks it up, and the page holds still under it", async (ctx) => {
    if (!there()) return ctx.skip();
    const { page, touch, slide } = await byFinger(), seeds = await middle(box(page, "Seeds"));
    await touch("touchStart", seeds);
    await expect.poll(() => page.locator(".carried").count()).toBe(1);
    await slide(seeds, await middle(box(page, "Drawings")), 8);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await touch("touchEnd");
    await expect.poll(() => inRoom(page, 0)).toEqual(["Seeds", "Drawings", "Later"]);
    expect(await page.locator(".open, .carried").count()).toBe(0);
    await box(page, "Later").tap();
    await expect.poll(() => opened(page).count()).toBe(1);
  });

  it("works without dragging: Alt and an arrow key, and the page says where it lies now", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await visit("haus/");
    await box(page, "Seeds").getByRole("button").focus();
    await page.keyboard.press("Alt+ArrowLeft");
    expect(await inRoom(page, 0)).toEqual(["Drawings", "Seeds", "Later"]);
    expect(await page.locator("#said").innerText()).toBe("Seeds is now 2 of 3.");
    expect(await page.locator("#said").evaluate((n) => getComputedStyle(n).clipPath)).toBe("inset(50%)"); // to someone who cannot see it: the others saw it move
    expect(await page.evaluate(() => document.activeElement.getAttribute("aria-label"))).toMatch(/^Seeds,/);
    await page.keyboard.press("Alt+ArrowLeft");
    await page.keyboard.press("Alt+ArrowLeft"); // already the first: it stays
    expect(await inRoom(page, 0)).toEqual(["Seeds", "Drawings", "Later"]);
    await page.keyboard.press("Enter");
    await expect.poll(() => opened(page).count()).toBe(1);
    await page.getByRole("button", { name: "Read Moon" }).focus();
    await page.keyboard.press("Alt+ArrowRight");
    expect((await inBox(page)).slice(-2)).toEqual(["Frogs", "Moon"]);
    await page.locator(".open textarea").focus();
    await page.keyboard.press("Alt+ArrowLeft"); // in the words, the key is the writer's
    expect((await inBox(page)).slice(-2)).toEqual(["Frogs", "Moon"]);
  });

  it("the folder hears nothing of it, and what the browser keeps has no names in it", async (ctx) => {
    if (!there()) return ctx.skip();
    const { page, haus, now } = await holding({ ...FOLDER, "Kitchen/Shopping/list.pdf": "x" });
    const before = await now();
    await page.evaluate(() => { window.asked = []; addEventListener("message", (e) => asked.push(e.data?.type)); });
    await haus.getByRole("button", { name: /^Shopping,/ }).click();
    const first = await inBox(haus);
    await carry(page, note(haus, "list.pdf"), await middle(note(haus, "Tea.md"))); // a thing that is not a note, too
    await page.mouse.up();
    const then = await inBox(haus);
    expect(then).not.toEqual(first);
    expect([...then].sort()).toEqual([...first].sort());
    expect(await now()).toEqual(before);
    expect(await page.evaluate(() => asked)).toEqual([]);
    const kept = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => /haus/.test(k)).flat().join("\n"));
    expect(kept.length).toBeGreaterThan(10);
    expect(kept).not.toMatch(/kitchen|shopping|recipes|tea|rice|list|pdf|my folder|my place/i);
    // another folder has its own places
    await page.reload();
    expect(await page.frameLocator("iframe").locator("h1").innerText()).toBe("A small haus");
  });

  it("what is in the hand goes back when the folder changes meanwhile, and nothing is lost", async (ctx) => {
    if (!there()) return ctx.skip();
    const { page, haus } = await holding(FOLDER);
    await haus.getByRole("button", { name: /^Shopping,/ }).click();
    await carry(page, note(haus, "Tea.md"), await middle(note(haus, "Rice.md")));
    await page.evaluate(async () => {
      const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("my folder");
      const shop = await (await root.getDirectoryHandle("Kitchen")).getDirectoryHandle("Shopping");
      const w = await (await shop.getFileHandle("Plums.md", { create: true })).createWritable();
      await w.write("Plums"); await w.close();
      dispatchEvent(new Event("focus"));
    });
    await expect.poll(() => inBox(haus).then((x) => x.length)).toBe(4);
    expect(await haus.locator(".carried, .is-carried").count()).toBe(0);
    await page.mouse.move(600, 500);
    await page.mouse.up();
    expect((await inBox(haus)).sort()).toEqual(["(blank)", "Plums", "Rice", "Tea"]);
    expect(page.errors).toEqual([]);
  });
});
