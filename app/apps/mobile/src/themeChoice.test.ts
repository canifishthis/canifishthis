/** (T1695) The Settings "Colours" choice outlives the app: read at the start, written on a tap, and a bad store is said. */
import { afterEach, describe, expect, it } from "vitest";
import { setFailureSink } from "@app/core";
import { keepTheme, readTheme } from "./themeChoice";

const mem = (text: string | null = null) => { const s = { text, read: () => s.text, write: (t: string) => { s.text = t; } }; return s; };
afterEach(() => { setFailureSink(null); });

describe("the colours chosen in Settings", () => {
  it("nothing chosen is null (the device's light or dark); a choice is there at the next start", () => {
    const s = mem();
    expect(readTheme(s)).toBeNull();
    keepTheme(s, "cvd");
    expect(readTheme(s)).toBe("cvd");
  });
  it("a word that is no theme, and a store that throws, give null and say why", () => {
    const seen: string[] = [];
    setFailureSink((e) => seen.push((e as Error).message));
    const broken = { read: () => { throw new Error("disk"); }, write: () => { throw new Error("disk full"); } };
    expect([readTheme(mem("toString")), readTheme(broken)]).toEqual([null, null]);
    keepTheme(broken, "dark");
    expect(seen).toEqual(["the kept colours are no theme of this app: toString", "disk", "disk full"]);
  });
});
