import { describe, expect, it } from "vitest";
import { accessKindTone, foldAccessTags } from "./accessFold";
import type { AccessTag } from "./accessTags";

const tag = (tier: AccessTag["tier"], text: string, warn = false): AccessTag => ({ tier, tag: text, warn, areas: [] });
const reserve = tag("reserve", "Crosses Indigenous land");
const priv = tag("private", "Crosses private land");
const none = tag("no_access", "No public access", true);

describe("(T1489) the land tags fold into one at large text, whole strings", () => {
  it("two gentle tags say one tag with the count", () => {
    const f = foldAccessTags([reserve, priv]);
    expect(f.folded?.text).toBe("Crosses 2 kinds of land");
    expect(f.folded?.tags).toEqual([reserve, priv]);
    expect(f.loose).toEqual([]);
  });
  it("the warning tag is never folded", () => {
    const f = foldAccessTags([none, reserve, priv]);
    expect(f.folded?.text).toBe("Crosses 2 kinds of land");
    expect(f.loose).toEqual([none]);
  });
  it("one gentle tag alone stays as it is", () => {
    expect(foldAccessTags([reserve, none])).toEqual({ loose: [reserve, none], folded: null });
  });
  it("each kind wears the map's own colour", () => {
    expect(["no_access", "permit", "reserve", "private", "other"].map(accessKindTone)).toEqual(["closed", "restricted", "indigenous", "private", null]);
  });
});
