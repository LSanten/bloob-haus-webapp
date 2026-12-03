import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

// 1bbc576e (Leon, 2026-12-02): the catalog opens with a real "Your visualizers" section, the newest
// drawn small, instead of a link in a sentence. The list comes from the post office via bloob.haus/viz.
const ui = readFileSync(new URL("../../lib/visualizer-editor/ui.js", import.meta.url), "utf-8");
const yours = ui.slice(ui.indexOf("// ---- Your visualizers"), ui.indexOf("function mountCatalog"));

describe("the catalog's Your visualizers", () => {
  it("is a section at the top, right under the header, not a link in a sentence", () => {
    expect(ui).toMatch(/el\("header", \{ class: "top" \}[\s\S]*?\),\n\s*yoursSection\(\),/);
    expect(ui).not.toContain("sign in there to see the ones you made and opened");
  });
  it("asks bloob.haus itself for the list, with this site's cookie only", () => {
    expect(ui).toContain('fetch("/viz/mine.json", { credentials: "same-origin", cache: "no-store" })');
    // asked once: the list and the tool belt share the answer (mine())
    expect(ui.match(/fetch\("\/viz\/mine\.json"/g)).toHaveLength(1);
    expect(yours).toContain("mine()");
  });
  it("draws the newest six as their outsides, from their own notes, and each opens with a motion", () => {
    expect(yours).toContain(".slice(0, 6)");
    expect(yours).toContain("outsideThumb(it.visualizer, it.md, title)");
    expect(yours).toContain("card(`/viz/${it.code}`, thumb,");
    expect(yours).not.toContain("/viz/lens/"); // no live minis any more: the outside is the object, closed
  });
  it("checks the code, the visualizer's name and the sign-in address before putting them in a link", () => {
    expect(yours).toContain("/^[A-Za-z0-9]{8,40}$/.test(it.code)");
    expect(yours).toContain("/^[a-z0-9-]{1,40}$/.test(it.visualizer)");
    expect(yours).toMatch(/x\.protocol === "https:" && \(x\.hostname === "bloob\.haus" \|\| x\.hostname\.endsWith\("\.bloob\.haus"\)\)/);
  });
  it("always ends in a real button: sign in, make one, or all of yours", () => {
    for (const label of ['"Sign in"', '"Make a compass"', '"All your visualizers"', '"Open your visualizers"']) expect(yours).toContain(label);
  });
  it("uses no em dashes in what it says", () => {
    expect(yours.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n")).not.toContain("—");
  });
});
