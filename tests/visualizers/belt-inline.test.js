import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { withBelt, BELT_MARK } from "../../lib/visualizers/_engine/belt-inline.js";
import { publishPages } from "../../scripts/build-visualizer-editor.js";
import fs from "fs-extra";
import os from "os";
import path from "path";

// One-page visualizers wear the one tool belt, put in at their mark (Leon, 2026-12-03: one belt per page).
describe("putting the belt into a page", () => {
  const page = `<html><body><script>page()</script>\n${BELT_MARK}\n</body></html>`;
  it("puts the look and the code in at the mark, and hands them to the page", () => {
    const out = withBelt(page, "export function mountBelt() {}\nexport async function sendNote() {}", ".bh-belt{}");
    expect(out).not.toContain(BELT_MARK);
    expect(out).toContain("<style>.bh-belt{}</style>");
    expect(out).toMatch(/<script type="module">export function mountBelt[\s\S]*window\.BloobBelt = \{ mountBelt, sendNote \};[\s\S]*"bloob-belt"[\s\S]*<\/script>/);
  });
  it("a page without the mark comes back as it was", () => {
    expect(withBelt("<html></html>", "x", "y")).toBe("<html></html>");
  });
  it("never lets the belt end its own tag", () => {
    expect(() => withBelt(page, "a</script>b", "")).toThrow();
    expect(() => withBelt(page, "", "a</style>b")).toThrow();
  });
  it("$-patterns in the belt stay as written", () => {
    expect(withBelt(page, "const a = '$&';", "")).toContain("const a = '$&';");
  });
  it("the build publishes compass and cells with the belt in", async () => {
    const out = await fs.mkdtemp(path.join(os.tmpdir(), "pages-"));
    const names = await publishPages(out);
    for (const name of ["compass", "cells"]) {
      expect(names).toContain(name);
      const html = await fs.readFile(path.join(out, name, "index.html"), "utf-8");
      expect(html).not.toContain(BELT_MARK);
      expect(html).toContain(readFileSync(new URL("../../lib/visualizers/_engine/belt.css", import.meta.url), "utf-8").slice(0, 200));
      expect(html).toContain("window.BloobBelt = { mountBelt, sendNote };");
    }
    await fs.remove(out);
  });
});
