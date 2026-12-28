import { describe, expect, it } from "vitest";
import { CREDITS_FOLD_MS, KEY_WORD_MIN_WIDTH, MAP_CHROME_WORDS as W, PLACE_MISSED_WORDS, placeLine } from "./mapChromeWords";

describe("(T1497, T1483) the map chrome's words, whole", () => {
  it("the credits button and the confirm sheet say these strings", () => {
    expect(W.creditsFold).toBe("Show the map credits");
    expect(W.confirmTitle("Fraser River")).toBe("Go to Fraser River?");
    expect(W.confirmBody).toBe("You will leave this water's map.");
    expect([W.go, W.stay]).toEqual(["Go", "Stay"]);
    expect(W.goTo("Fraser River")).toBe("Go to Fraser River");
  });
  it("the place under the name reads as one short sentence", () => {
    expect(W.placeFrom("Hope", "Agassiz")).toBe("From Hope to Agassiz");
    expect(placeLine("Hope → Agassiz")).toBe("From Hope to Agassiz");
    expect(placeLine("Inside Baynes Island Ecological Reserve")).toBe("Inside Baynes Island Ecological Reserve");
    expect(placeLine("A → B → C")).toBe("A → B → C");
  });
  it("(T1658) a place picked in search that the map could not be opened at", () => {
    expect(PLACE_MISSED_WORDS).toEqual({
      gone: "We could not find that place on this water. Pick your part below.",
      unread: "That place did not load (no connection?). Pick your part below.",
    });
  });
  it("the numbers: five seconds, a 360 px window", () => {
    expect([CREDITS_FOLD_MS, KEY_WORD_MIN_WIDTH]).toEqual([5000, 360]);
  });
});
