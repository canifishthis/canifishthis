/** (T1554, PROPOSAL) the four looks of the pinned header: which ground, which rule, and when. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { LIGHT } from "../theme";
import { headerGround, headerLook } from "./headerLook";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const g = (look: Parameters<typeof headerGround>[0], scrolled: boolean) => headerGround(look, scrolled, LIGHT);

describe("T1554 header looks", () => {
  it("A: the tint over the whole block always, the hairline", () => {
    expect(g("A", false)).toEqual({ ground: LIGHT.tint, rule: LIGHT.line, ruleWidth: 1 });
    expect(g("A", true)).toEqual({ ground: LIGHT.tint, rule: LIGHT.line, ruleWidth: 1 });
  });
  it("B: the card until the page scrolls under it, then the tint and the heavier rule", () => {
    expect(g("B", false)).toEqual({ ground: LIGHT.card, rule: LIGHT.line, ruleWidth: 1 });
    expect(g("B", true)).toEqual({ ground: LIGHT.tint, rule: LIGHT.faint, ruleWidth: 1 });
  });
  it("C: the page ground always, the heavier rule once scrolled", () => {
    expect(g("C", false)).toEqual({ ground: LIGHT.page, rule: LIGHT.line, ruleWidth: 1 });
    expect(g("C", true)).toEqual({ ground: LIGHT.page, rule: LIGHT.faint, ruleWidth: 1 });
  });
  it("D, Today: the card and the hairline, scrolled or not", () => {
    expect(g("D", true)).toEqual({ ground: LIGHT.card, rule: LIGHT.line, ruleWidth: 1 });
  });
  it("the switch: the address's hdr, else the build's, else A; an unknown letter is A", () => {
    expect(headerLook()).toBe("A");
    vi.stubEnv("EXPO_PUBLIC_HEADER_LOOK", "c");
    expect(headerLook()).toBe("C");
    vi.stubGlobal("location", { search: "?hdr=D" });
    expect(headerLook()).toBe("D");
    vi.stubGlobal("location", { search: "?hdr=Z" });
    expect(headerLook()).toBe("A");
  });
});
