import { describe, it, expect } from "vitest";
import { settingsFrom, readConfig, accountLinks, signInFrom, SETTINGS } from "../../lib/visualizers/_engine/toolbelt.js";

// The haus's mount of the one tool belt (2026-12-03).
describe("the haus's tool belt", () => {
  it("a setting is the visitor's own on/off, else where it starts", () => {
    expect(settingsFrom(() => null)).toEqual({ "bh-peek": false, "bh-peek-eyes": true });
    expect(settingsFrom((k) => (k === "bh-peek" ? "on" : "off"))).toEqual({ "bh-peek": true, "bh-peek-eyes": false });
    expect(settingsFrom(() => { throw new Error("no storage"); })).toEqual({ "bh-peek": false, "bh-peek-eyes": true });
    expect(SETTINGS.map((s) => s.label)).toEqual(["Peek first", "Peek eyes"]);
  });
  it("notes go where the site says, over https only; otherwise to the post office", () => {
    expect(readConfig('{"feedbackUrl":"https://example.org/api/feedback"}').feedbackUrl).toBe("https://example.org/api/feedback");
    expect(readConfig('{"feedbackUrl":"javascript:alert(1)"}').feedbackUrl).toBe("https://post-office.bloob.haus/api/feedback");
    expect(readConfig("not json").feedbackUrl).toBe("https://post-office.bloob.haus/api/feedback");
    expect(readConfig(undefined).feedbackUrl).toBe("https://post-office.bloob.haus/api/feedback");
  });
  it("the account card says Post Office Lockers, or the way to the post office when there are none (5b6c048f)", () => {
    expect(accountLinks().map((l) => l.label)).toEqual(["Your visualizers", "Post Office Lockers"]);
    expect(accountLinks({ lockers: 3 })[1]).toEqual({ label: "Post Office Lockers", href: "https://post-office.bloob.haus/counter/history" });
    expect(accountLinks({ lockers: 0 })[1]).toEqual({ label: "Write letters at the post office", href: "https://post-office.bloob.haus/counter" });
  });
  it("every haus can sign you in and bring you back to the page, without what the address carried (2026-12-10)", () => {
    expect(signInFrom("https://leons.bloob.haus", "/marbles/")).toBe("https://post-office.bloob.haus/login?callbackURL=" + encodeURIComponent("https://leons.bloob.haus/marbles/"));
    expect(signInFrom("https://bloob.haus", "/")).toContain("callbackURL=");
    for (const elsewhere of ["http://localhost:8080", "https://example.org", "https://bloob.haus.example.org", "https://notbloob.haus"]) expect(signInFrom(elsewhere, "/")).toBeNull();
  });
});
