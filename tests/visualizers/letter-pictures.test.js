import { describe, it, expect } from "vitest";
import { splitPictures, joinPictures, renderPolaroids, renderPaper, renderPaperBody } from "../../lib/visualizers/letter/paper.js";

// Pictures that go with a letter (Leon, 6e9fd1e8, 2026-12-10): the note's last section, drawn as
// polaroids under the sheet.
const A = { name: "media/aa-1080x720.jpg", says: "the lamp", w: 1080, h: 720 };
const B = { name: "media/bb.gif", says: "" };

describe("the note's last section holds the pictures", () => {
  it("what is put together comes apart the same, whatever the description holds", () => {
    const odd = { ...A, says: 'a [red] lamp \\ "two"' };
    const note = joinPictures("Dear you,\n\nhello.\n", [odd, B]);
    expect(note).toBe('Dear you,\n\nhello.\n\n## Attachments\n\n![a \\[red\\] lamp \\\\ "two"](media/aa-1080x720.jpg)\n![](media/bb.gif)\n');
    expect(splitPictures(note)).toEqual({ words: "Dear you,\n\nhello.\n", pictures: [odd, B] });
    expect(joinPictures("only words", [])).toBe("only words");
    expect(splitPictures(joinPictures("", [A])).pictures).toEqual([A]);
  });
  it("a section of the writer's own stays on the paper", () => {
    for (const t of ["## Attachments\n\nsee the post", "## Attachments\n\n![x](media/a.png)\nand words", "## Attachments\n\n![x](https://a.org/x.png)", "## Attachments\n", "no section"])
      expect(splitPictures(t), t).toEqual({ words: t, pictures: [] });
  });
  it("only the last such section counts", () => {
    const t = "## Attachments\n\nmy thoughts on email\n\n## Attachments\n\n![x](media/a.png)\n";
    expect(splitPictures(t)).toEqual({ words: "## Attachments\n\nmy thoughts on email\n", pictures: [{ name: "media/a.png", says: "x" }] });
  });
});

describe("polaroids", () => {
  it("lie under the sheet, never on it, and keep their place before the picture is there", () => {
    const html = renderPaper({}, joinPictures("hello", [A]));
    expect(html.indexOf("bh-polaroids")).toBeGreaterThan(html.indexOf("</article>"));
    expect(html).toContain('style="--w:1080;--ratio:1.500"');
    expect(html).toContain('<img alt="the lamp">');
    expect(renderPaperBody(joinPictures("hello", [A]))).toBe("<p>hello</p>\n");
    expect(renderPaper({}, joinPictures("hello", [A]), { pictures: false })).not.toContain("polaroid");
  });
  it("shows only bytes the host holds: an address elsewhere would be a read receipt", () => {
    expect(renderPolaroids([A], { [A.name]: "blob:https://x/1" })).toContain('src="blob:https://x/1"');
    for (const bad of ["https://a.org/x.png", "//a.org/x", "data:text/html;base64,AA", "data:image/svg+xml;base64,AA", "javascript:1"])
      expect(renderPolaroids([A], { [A.name]: bad }), bad).not.toContain("src=");
  });
  it("a description is text, never markup", () => {
    expect(renderPolaroids([{ ...A, says: '"><script>x</script>' }])).not.toContain("<script>");
  });
});
