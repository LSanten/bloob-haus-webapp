/**
 * The trinity (ontology.md, shapes.md, visualizers.md) opens with one shared block, and the one
 * making guide (making-visualizers.md, served to every AI) carries the same seven rules. They drift
 * silently when someone edits one from memory; this test makes the drift loud.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DOCS = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../docs/architecture");
const read = (f) => readFileSync(path.join(DOCS, f), "utf-8");

/** The first of several end markers found after `from`. */
function endOf(md, from, markers) {
  const found = markers.map((m) => md.indexOf(m, from)).filter((i) => i >= 0);
  return found.length ? Math.min(...found) : md.length;
}

/** The shared block: from "> **The trinity.**" to the end of that blockquote. */
function sharedBlock(md) {
  const start = md.indexOf("> **The trinity.**");
  return start < 0 ? null : md.slice(start, endOf(md, start, ["\n\n"]));
}

/** The seven rules: from "> **The core that holds.**" to the end of rule 7. */
function coreRules(md) {
  const start = md.indexOf("> **The core that holds.**");
  if (start < 0) return null;
  return md.slice(start, endOf(md, md.indexOf("> 7. ", start), ["\n>\n", "\n\n"]));
}

describe("the trinity's shared core", () => {
  const ontology = read("ontology.md");

  it("ontology opens with the shared block, which holds the seven rules", () => {
    expect(sharedBlock(ontology)).toContain(coreRules(ontology));
  });

  for (const f of ["shapes.md", "visualizers.md"]) {
    it(`${f} opens with the same block, word for word`, () => {
      expect(sharedBlock(read(f))).toBe(sharedBlock(ontology));
    });
  }

  it("the making guide carries the same seven rules, word for word", () => {
    expect(coreRules(read("making-visualizers.md"))).toBe(coreRules(ontology));
  });

  it("rule 3 says everything has a shape", () => {
    expect(coreRules(ontology)).toContain("**Everything has a shape.**");
  });
});
