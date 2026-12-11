import { describe, expect, it } from "vitest";
import { PAUSED_MAP_WORDS } from "./pausedMap";

describe("(T1386) the paused-map card's words, whole strings", () => {
  it("step 3 and step 2 differ only in the first line", () => {
    expect(PAUSED_MAP_WORDS.title[3]).toBe("The map is paused.");
    expect(PAUSED_MAP_WORDS.title[2]).toBe("This app has no map for now.");
    expect(PAUSED_MAP_WORDS.why).toBe("Maps cost us money when many people use them. We paused it to keep this app free.");
    expect(PAUSED_MAP_WORDS.still).toBe("Rules, lists and water pages still work.");
  });
});
