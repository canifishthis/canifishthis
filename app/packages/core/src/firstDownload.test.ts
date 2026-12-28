/** (T1603) The first download's page: its words whole, and which start asks. */
import { describe, expect, it } from "vitest";
import { FIRST_DOWNLOAD_WORDS as W, firstStartState } from "./firstDownload";

describe("the first download's page", () => {
  it("says its words, whole", () => {
    expect(W.title).toBe("Download the map and rules?");
    expect(W.body(291_812_345, false)).toBe("About 292 MB, one time. Then the map and rules work with no cell service.");
    expect(W.body(291_812_345, true)).toBe("You are on mobile data. About 292 MB, one time. Then the map and rules work with no cell service.");
    expect(W.sends).toBe("What the app sends us");
    expect(W.count.title).toBe("A random number");
    expect(W.count.body).toBe("It counts how many people use the map. Mapbox, who makes the map, also counts with its own random number. They do not have your name or your location.");
    expect(W.crash).toBe("When the app has an error, we get a short report so we can fix it. It never has your location, spots or photos.");
  });
  it("asks a new install, and one that has not answered; never an install from before the page, or one that answered", () => {
    expect(firstStartState(null, false)).toBe("pending");
    expect(firstStartState("pending", true)).toBe("pending");   // the first start made the id: still not answered
    expect(firstStartState(null, true)).toBe("yes");
    expect(firstStartState("yes\n", false)).toBe("yes");
    expect(firstStartState("junk", false)).toBe("pending");
  });
});
