/**
 * belt-inline.js: puts the one tool belt (belt.js, belt.css) into a one-page visualizer
 * (compass/page.html, cells/page.html), so those pages wear the same belt as every other page
 * (Leon, 2026-12-03: one belt per page, the same everywhere).
 *
 * A page stays one self-contained file: where it says BELT_MARK, the belt's look goes in as a
 * <style> and its code as an inline module script, which hands mountBelt and sendNote to the page
 * as window.BloobBelt and says so with a "bloob-belt" event (a module runs after the page's own
 * classic script, so the page waits for it: see onBelt in each page).
 *
 * Used in two places, one function: the webapp's build (scripts/build-visualizer-editor.js) and the
 * post office's lens (app/src/lib/viz-host.ts, from its copy). Self-contained, no imports.
 */

export const BELT_MARK = "<!-- bh:belt -->";

/** The page with the belt put in at its mark. A page without the mark comes back as it was. */
export function withBelt(html, beltJs, beltCss) {
  const page = String(html);
  if (!page.includes(BELT_MARK)) return page;
  if (/<\/script/i.test(beltJs) || /<\/style/i.test(beltCss)) throw new Error("the belt would end its own tag");
  const parts = `<style>${beltCss}</style>\n<script type="module">${beltJs}\nwindow.BloobBelt = { mountBelt, sendNote };\ndispatchEvent(new Event("bloob-belt"));\n</script>`;
  return page.replace(BELT_MARK, () => parts);
}
