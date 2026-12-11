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
    expect(note).toBe('Dear you,\n\nhello.\n\n## Attachments\n\n![a \\[red\\] lamp \\\\ "two"](media/aa-1080x720.jpg)\n\n![](media/bb.gif)\n');
    expect(splitPictures(note)).toEqual({ words: "Dear you,\n\nhello.\n", pictures: [odd, B] });
    expect(joinPictures("only words", [])).toBe("only words");
    expect(splitPictures(joinPictures("", [A])).pictures).toEqual([A]);
  });
  it("the picture lines are the rule, not the heading", () => {
    const pics = "![x](media/a.png)\n![y](media/b.png)\n";
    expect(splitPictures(`hello\n\n${pics}`)).toEqual({ words: "hello\n", pictures: [{ name: "media/a.png", says: "x" }, { name: "media/b.png", says: "y" }] });
    expect(splitPictures(`hello\n\n## Bilder\n\n${pics}`).words).toBe("hello\n\n## Bilder\n");
  });
  it("the writer's own words stay on the paper", () => {
    for (const t of ["## Attachments\n\nsee the post", "![x](media/a.png)\nand words", "![x](https://a.org/x.png)", "## Attachments\n", "no section", "milk: two\neggs: six", ""])
      expect(splitPictures(t), t).toEqual({ words: t, pictures: [] });
    expect(splitPictures("milk: two\n\n![x](media/a.png)\n").words).toBe("milk: two\n");
  });
});

describe("facts under a picture", () => {
  const full = { ...A, look: "plain", date: "2026-12-10", place: { name: "the barn (old)", lat: 52.5163, lon: -13.3777 } };
  it("are written only when there, and read back the same", () => {
    const note = joinPictures("hi", [full, B]);
    expect(note).toContain("(media/aa-1080x720.jpg)\nlook: plain\ndate: 2026-12-10\nplace: the barn (old) (52.51630, -13.37770)\n\n![](media/bb.gif)\n");
    expect(splitPictures(note).pictures).toEqual([full, B]);
    expect(joinPictures("hi", [B])).not.toContain("date");
  });
  it("one nobody knows yet is passed over; a picture never breaks", () => {
    expect(splitPictures("hi\n\n![x](media/a.png)\ntilt: 3\ndate: 2026-01-02\n").pictures).toEqual([{ name: "media/a.png", says: "x", date: "2026-01-02" }]);
    expect(splitPictures("![x](media/a.png)\nplace: home (95, 200)\n").pictures[0].place).toEqual({ name: "home (95, 200)" });
  });
  it("draws the day on the photo, and the place as a link to a map, escaped", () => {
    const html = renderPolaroids([{ ...full, place: { ...full.place, name: "<b>barn</b>" } }]);
    expect(html).toContain('<span class="bh-polaroid__date">10 Dec 2026</span>');
    expect(html).toContain("https://www.openstreetmap.org/?mlat=52.51630&amp;mlon=-13.37770#map=16/52.51630/-13.37770");
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).not.toContain("<b>");
    expect(renderPolaroids([{ ...A, place: { lat: -1.5, lon: 2 } }])).toContain(">1.5000° S, 2.0000° E</a>");
    expect(renderPolaroids([{ ...A, place: { name: "home" } }])).not.toContain("<a ");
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
