/**
 * The haus in a real browser, with motion on: what grows, flies and glides ends where it should.
 */
import { describe, it, expect } from "vitest";
import { inBrowser, visit, moving, settled, box, carry, middle, inRoom, note } from "./in-browser.js";

const there = inBrowser();

describe("with motion", () => {
  it("what you carry stays under your hand, and the others glide aside", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await moving();
    const from = await box(page, "Seeds").boundingBox(), to = await middle(box(page, "Drawings")), grab = { x: from.x + 30, y: from.y + 70 };
    await page.mouse.move(grab.x, grab.y);
    await page.mouse.down();
    await page.mouse.move(grab.x + 9, grab.y, { steps: 2 });
    await page.mouse.move(to.x, to.y, { steps: 6 });
    const seen = await page.evaluate(() => ({ at: (({ left, top }) => [Math.round(left), Math.round(top)])(document.querySelector(".carried").getBoundingClientRect()), gliding: [...document.querySelectorAll(".box")].filter((b) => b.getAnimations().some((a) => a.effect.getKeyframes().some((f) => "translate" in f))).length }));
    expect(seen.at).toEqual([Math.round(to.x - 30), Math.round(to.y - 70)]);
    expect(seen.gliding).toBeGreaterThan(0);
    await page.mouse.up();
    await expect.poll(() => page.locator(".carried, .is-carried").count()).toBe(0);
    expect(await inRoom(page, 0)).toEqual(["Seeds", "Drawings", "Later"]);
  });
  it("a note straightens under the pointer, also after its box grew open", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await moving();
    await box(page, "Seeds").click();
    await settled(page);
    const shade = note(page, "What grows in shade.md").locator(".note"), angle = () => shade.evaluate((n) => Math.abs(parseFloat(getComputedStyle(n).rotate) || 0));
    await page.mouse.move(5, 5);
    await expect.poll(angle).toBeGreaterThan(1);
    const at = await middle(shade);
    await page.mouse.move(at.x, at.y);
    await expect.poll(angle).toBe(0);
  });
  it("the same haus has the same plan, whether it arrives with motion or not", async (ctx) => {
    if (!there()) return ctx.skip();
    const plans = [];
    for (const reducedMotion of ["reduce", "no-preference"]) {
      const page = await visit("haus/", { reducedMotion, size: { width: 1360, height: 820 } });
      await settled(page);
      plans.push(await page.locator(".room").evaluateAll((all) => all.map((r) => [r.style.left, r.style.top, r.style.width, r.style.height])));
    }
    expect(plans[1]).toEqual(plans[0]);
  });
  it("the glass of an opening box is clear or blurred from its first moment, and never jumps", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await moving();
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
    if (!there()) return ctx.skip();
    const page = await moving();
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
    if (!there()) return ctx.skip();
    const page = await moving();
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
    await settled(page);
    await page.getByRole("button", { name: "Read What grows in shade" }).click();
    await settled(page);
    const large = await nearly(".reading.is-closing", ".note", '.open__things [data-path$="What grows in shade.md"] .note');
    expect(large).toHaveLength(1);
    expect(Math.abs(large[0].end)).toBeGreaterThan(1); // it leans in the box, so there is something to turn back
    expect(large[0].off).toBeLessThan(0.3);
    await expect.poll(() => page.locator(".reading").count()).toBe(0);
    const small = await nearly(".open.is-closing", "li[data-path] .note", ".box.is-out .note");
    expect(small).toHaveLength(5);
    expect(Math.max(...small.map((x) => x.off))).toBeLessThan(0.3);
  });
  it("a box grows open and closes again, and leaves nothing behind", async (ctx) => {
    if (!there()) return ctx.skip();
    const page = await moving();
    await box(page, "Seeds").click();
    await settled(page);
    await page.keyboard.press("Escape");
    await expect.poll(() => page.locator(".open").count()).toBe(0);
    await box(page, "Recipes").click();
    await page.keyboard.press("Escape");
    await box(page, "Seeds").click();
    await settled(page);
    await expect.poll(() => page.locator(".open").count()).toBe(1);
    expect(await page.locator(".open__name").innerText()).toBe("Seeds");
    expect(page.errors).toEqual([]);
  });
});
