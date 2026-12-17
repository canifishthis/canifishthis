import { describe, expect, it } from "vitest";
import { CORRIDOR_NOTICE_WORDS as W } from "./corridorNoticeWords";

describe("(T1549) the satellite download's notices, whole", () => {
  it("the bar says what is downloading and how far", () => {
    expect(W.channel).toBe("Satellite map downloads");
    expect(W.title(["Fraser River"])).toBe("Downloading Fraser River");
    expect(W.title(["A", "B", "C"])).toBe("Downloading 3 satellite areas");
    expect(W.progress(42, 18_060_000, 43_000_000)).toBe("42% · 18 of 43 MB");
    expect(W.progress(0, 0, 43_000_000)).toBe("0% · 1 of 43 MB");
    expect(W.progress(100, 50_000_000, 43_000_000)).toBe("100% · 43 of 43 MB");
    expect(W.progress(42, 1, null)).toBe("42%");
    expect(W.starting).toBe("Starting the download");
  });
  it("the end says saved, not finished, or stopped", () => {
    expect(W.doneTitle(["Fraser River"])).toBe("Fraser River is saved");
    expect(W.doneTitle(["A", "B"])).toBe("2 satellite areas are saved");
    expect(W.doneText).toBe("You can use the satellite map with no connection.");
    expect([W.failTitle, W.failText]).toEqual(["The download did not finish", "Open the app to try again."]);
    expect([W.timeoutTitle, W.timeoutText]).toEqual(["The download stopped", "Open the app and it will go on."]);
  });
});

describe("(T1549, 1.0.1) the notice while a download waits for Wi-Fi (owner pick: A, plain)", () => {
  it("says it is waiting, and what to do", () => {
    expect([W.waitTitle, W.waitText]).toEqual(["Waiting for Wi-Fi", "Open the app on Wi-Fi and the download goes on."]);
  });
});
