import { describe, it, expect } from "vitest";
import { needsBy } from "../scripts/utils/author-line.js";

describe("the author line (6d859cda)", () => {
  it("puts By before a plain name", () => {
    expect(needsBy("Leon Santen")).toBe(true);
    expect(needsBy("Leon Santen, Odalys Benitez")).toBe(true);
  });
  it("leaves a phrase as written", () => {
    expect(needsBy("Yours, [Leon](https://leonsanten.info/),<br>in collaboration with my brother")).toBe(false);
    expect(needsBy("[Leon](https://leonsanten.info/)")).toBe(false);
    expect(needsBy("By Leon")).toBe(false);
    expect(needsBy("")).toBe(false);
  });
});
