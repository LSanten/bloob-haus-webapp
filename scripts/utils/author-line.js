/**
 * The author line under an article's title (6d859cda, Leon 2026-11-24). A plain name reads
 * "By Leon Santen". An author written as a phrase of its own ("Yours, [Leon](…),<br>in
 * collaboration with …") is shown as written: putting "By" in front of it reads wrong.
 *
 * A phrase is anything that is more than a name: a link, or a line break or other HTML. A comma
 * alone is still a list of names ("Leon Santen, Odalys Benitez" reads "By Leon Santen, …").
 * The words are rendered as inline markdown by the template (| mdinline), so links in YAML work.
 */
export function needsBy(author) {
  const a = String(author ?? "").trim();
  if (!a) return false;
  if (/^by\s/i.test(a)) return false;
  return !/\[[^\]]*\]\([^)]*\)|<[^>]+>|\n/.test(a);
}
