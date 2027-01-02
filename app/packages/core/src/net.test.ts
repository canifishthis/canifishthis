// (T254) bad connections in words: the Data line, the banner, a page waiting, a part missing, the B.C. Synopsis offer.
import { describe, expect, it } from "vitest";
import { dataModeLine, duration, NET_WORDS, netBanner, partLine, progressWords, rateWords, waitingLine } from "./net";

describe("bad connections in words", () => {
  it("the offline bar's close button is named Close (T1470)", () => { expect(NET_WORDS.banner.close).toBe("Close"); });
  it("durations and rates", () => {
    expect([duration(0.2), duration(40), duration(500), duration(4800)]).toEqual(["1 s", "40 s", "8 min", "1 h 20 min"]);
    expect([rateWords(50_000), rateWords(1_025_000)]).toEqual(["400 kbit/s", "8.2 Mbit/s"]);
  });
  it("the Data setting's line says what it is doing and why", () => {
    expect(dataModeLine({ low: true, why: "measured" }, 50_000)).toBe("On now — slow connection (400 kbit/s)");
    expect(dataModeLine({ low: true, why: "setting" }, 50_000)).toBe("On now — you turned it on");
    expect(dataModeLine({ low: true, why: "save-data" }, null)).toBe("On now — your device is saving data");
    expect(dataModeLine({ low: false, why: null }, 1_025_000)).toBe("Off now — connection is good (8.2 Mbit/s)");
    expect(dataModeLine({ low: false, why: null }, null)).toBe("Off now — connection not measured yet");
  });
  it("the banner: offline first; a slow line the app found; never the reader's own On", () => {
    expect(netBanner({ low: false, why: null, offline: true })).toBe(NET_WORDS.banner.offline);
    expect(netBanner({ low: true, why: "measured", offline: false })).toBe(NET_WORDS.banner.slow);
    expect(netBanner({ low: true, why: "setting", offline: false })).toBeNull();
    expect(netBanner({ low: true, why: "save-data", offline: false })).toBeNull();            // (T2042) Data Saver is not a slow line
    expect(netBanner({ low: true, why: "save-data", offline: true })).toBe(NET_WORDS.banner.offline);
    expect(netBanner({ low: false, why: null, offline: false })).toBeNull();
  });
  it("a page waiting: how far, offline, a retry", () => {
    expect(waitingLine({ loaded: 1_200_000, total: 3_400_000, offline: false })).toBe("Loading the regulations… 1.2 MB of 3.4 MB");
    expect(waitingLine({ loaded: 0, total: null, offline: false })).toBe("Loading the regulations…");
    expect(waitingLine({ loaded: 5, total: 9, offline: true })).toBe(NET_WORDS.waiting.offline);
    expect(waitingLine({ loaded: 5, total: 9, offline: false, attempt: 3 })).toBe("Connection lost. Trying again (2)");
    expect([progressWords(812, null), progressWords(0, null)]).toEqual(["812 B", ""]);
  });
  it("a missing part says whether it is coming — never a silent gap", () => {
    expect(partLine(NET_WORDS.part.salmon, "loading", false)).toBe("The app is still loading the salmon rules (slow connection)");
    expect(partLine(NET_WORDS.part.inSeason, "loading", false)).toBe("The app is still loading in-season changes (slow connection)");   // (T1960)
    expect(partLine(NET_WORDS.part.salmon, "failed", true)).toBe("The app cannot show the salmon rules offline");
    expect(partLine(NET_WORDS.part.salmon, "failed", false)).toBe("The app could not load the salmon rules");
    expect(partLine(NET_WORDS.part.salmon, "ready", false)).toBeNull();
  });
  it("(T2211) a wait past five seconds, and the stocked fish that did not come", () => {
    expect([NET_WORDS.waiting.still, NET_WORDS.part.failed(NET_WORDS.part.stocked), NET_WORDS.part.retry]).toEqual(["Still loading", "The app could not load the stocked fish", "Try again"]);
  });
  it("the B.C. Synopsis is offered with its size and time", () => {
    expect(NET_WORDS.pdf.offer(25_041_728, 500)).toBe("The B.C. Synopsis is 25.0 MB — about 8 min on this connection.");
    expect(NET_WORDS.pdf.offer(25_041_728, null)).toBe("The B.C. Synopsis is 25.0 MB.");
  });
});

describe("(T298) a phone's slow-line banner: only while live data loads", () => {
  const slow = { low: true, why: "measured" as const, offline: false };
  it("the web says it whenever the mode is low; a phone only while something live is loading; offline always", () => {
    expect(netBanner(slow)).toBe(NET_WORDS.banner.slow);
    expect(netBanner(slow, { live: true })).toBe(NET_WORDS.banner.slow);
    expect(netBanner(slow, { live: false })).toBeNull();
    expect(netBanner({ ...slow, offline: true }, { live: false })).toBe(NET_WORDS.banner.offline);
  });
});
