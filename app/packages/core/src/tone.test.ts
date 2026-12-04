/** (T1399) A tone is a name; this table pins every status to the tone each screen used before the move. */
import { describe, expect, it } from "vitest";
import { errorTone, headerDotTone, keepTone, notKeptTone, releaseKeyTone, salmonSoonTone, salmonTone, soonTone, stripTone, warnTone } from "./tone";

const STATUSES = ["open", "release", "closed", "other", null, undefined] as const;

describe("tone by status", () => {
  it("game-fish rows: release is restricted, closed is closed, the rest its own", () => {
    expect(STATUSES.map((s) => keepTone(s))).toEqual(["ink", "restricted", "closed", "ink", "ink", "ink"]);
    expect(STATUSES.map((s) => keepTone(s, "sub"))).toEqual(["sub", "restricted", "closed", "sub", "sub", "sub"]);
  });
  it("not-kept and plain rows, and the release key", () => {
    expect(STATUSES.map(notKeptTone)).toEqual(["restricted", "restricted", "closed", "restricted", "restricted", "restricted"]);
    expect(STATUSES.map(releaseKeyTone)).toEqual(["closed", "restricted", "closed", "closed", "closed", "closed"]);
  });
  it("the game-fish strip", () => {
    expect(STATUSES.map(stripTone)).toEqual(["salmonOpen", "closed", "closed", "closed", "closed", "closed"]);
    expect([soonTone("soonOpen"), soonTone("soonClosed"), soonTone(undefined)]).toEqual(["salmonOpen", "closed", "closed"]);
  });
  it("salmon: release is salmonRelease, unlike the game-fish rows", () => {
    expect(STATUSES.map(salmonTone)).toEqual(["salmonOpen", "salmonRelease", "salmonClosed", "sub", "sub", "sub"]);
    expect([salmonSoonTone("soonOpen"), salmonSoonTone("soonClosed")]).toEqual(["salmonOpen", "salmonClosed"]);
  });
  it("the header dot", () => {
    expect(STATUSES.map(headerDotTone)).toEqual(["salmonOpen", "sub", "closed", "sub", "sub", "sub"]);
  });
});

describe("tone by problem", () => {
  it("an error is error, else the line's own tone", () => {
    expect([errorTone(true, "ink"), errorTone(false, "ink"), errorTone(false, "sub"), errorTone(false, "line2")])
      .toEqual(["error", "ink", "sub", "line2"]);
  });
  it("a caveat's warning", () => {
    expect([warnTone(true, "restricted"), warnTone(false, "restricted"), warnTone(false, "sub")]).toEqual(["closed", "restricted", "sub"]);
  });
});
