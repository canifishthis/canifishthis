/** P11: the start-up and first-run words, composed here and pinned whole (AGENTS 33). */
import { describe, expect, it } from "vitest";
import { UPDATE_WORDS } from "./updates";
import { APPLY_WORDS, applyLine, downloadFraction, DOWNLOAD_NOTE_WORDS, failedStartLine, keepsTryingByItself, restartsByItself, downloadLine, startNetLine, downloadNow, downloadRows, DOWNLOAD_WORDS, type DownloadPart, DOWNLOAD_SAYINGS, INSTALL_WORDS, WEB_RELOAD_WORDS, installLine, MOBILE_DATA_WORDS, mobileDataDecision, mobileDataFrom,
         rolledBackLine, SAYING_MS, sayingAt, SETUP_WORDS, setupFraction, setupLine, SMALL_DOWNLOAD_BYTES, spaceLine, startStage } from "./install";

describe("the first-run download line", () => {
  it("says how much of how much, in MB to one decimal, grouped", () => {
    expect(installLine({ bytes: 0, of: 1_461_200_000 })).toBe("0.0 of 1,461.2 MB downloaded");
    expect(installLine({ bytes: 12_460_000, of: 1_461_200_000 })).toBe("12.5 of 1,461.2 MB downloaded");
    expect(installLine({ bytes: 1_461_200_000, of: 1_461_200_000 })).toBe("1,461.2 of 1,461.2 MB downloaded");
  });
  it("says nothing when there is nothing to fetch (every file copied from the held set)", () => {
    expect(installLine({ bytes: 0, of: 0 })).toBe("");
  });
});

describe("the start-up stages", () => {
  it("has a line for every stage, and an unknown stage says nothing rather than a made-up one", () => {
    expect(startStage("manifest")).toBe("Checking for the latest regulations…");
    expect(startStage("install")).toBe("Downloading the map and regulations for offline use");
    expect(startStage("paint")).toBe("Opening the map…");
    expect(startStage("fonts")).toBe("Loading type…");
    expect(startStage("nope")).toBe("");
  });
  it("(T1465) the web's too-old words: reload the page, one Reload button", () => {
    expect(WEB_RELOAD_WORDS.line).toBe("New data needs a new page. Reload this page.");
    expect(WEB_RELOAD_WORDS.button).toBe("Reload");
  });
  it("the words a failed start shows", () => {
    expect(INSTALL_WORDS.failed).toBe("The map data could not be loaded.");
    expect(INSTALL_WORDS.slow).toBe("The connection is slow.");
    expect(INSTALL_WORDS.firstRunOffline)
      .toBe("The first start needs a connection: the map and regulations download once, then work offline.");
  });
});

describe("the rollback line (a new set would not open, so the one it replaced is used)", () => {
  it("names the set refused and the set in use, whole", () => {
    expect(rolledBackLine({ refused: "r-2b2b2b2b2b2b", using: "r-1a1a1a1a1a1a" }))
      .toBe("The app is using the older map data (r-1a1a1a1a1a1a). " +
            "The new map data (r-2b2b2b2b2b2b) did not open.");
  });
  it("leaves out a name it does not have rather than making one up", () => {
    expect(rolledBackLine({ refused: null, using: null }))
      .toBe("The app is using the older map data. The new map data did not open.");
  });
});

describe("(T746) a downloaded release put in use", () => {
  it("has five whole fish-pun lines, each saying the new regulations are being put in place, with the one-character ellipsis", () => {
    expect(APPLY_WORDS.lines).toEqual([
      "Reeling in the new regulations…",
      "Netting the latest regulations…",
      "Landing the new regulations…",
      "Tying on the new regulations…",
      "Casting the new regulations into place…",
    ]);
    for (const l of APPLY_WORDS.lines) {
      expect(l).toMatch(/regulations/);
      expect(l.endsWith("…")).toBe(true);
      expect(l).not.toMatch(/\.\.\./);
    }
    // the boot screen's own waiting lines use the same one character
    expect(startStage("paint").endsWith("…")).toBe(true);
  });

  it("picks one line per release, by its id: the same release always says the same line; no id, the first", () => {
    expect(applyLine("release-four")).toBe(applyLine("release-four"));
    expect(applyLine(null)).toBe("Reeling in the new regulations…");
    expect(applyLine(undefined)).toBe("Reeling in the new regulations…");
    expect(applyLine("")).toBe("Reeling in the new regulations…");
    // every line is reachable, and a handful of ids spread over more than one
    const seen = new Set(Array.from({ length: 200 }, (_, i) => applyLine(`r-${i.toString(16).padStart(12, "0")}`)));
    expect([...seen].sort()).toEqual([...APPLY_WORDS.lines].sort());
    // pinned whole for two ids (a change to the pick moves these on purpose)
    expect([applyLine("release-two"), applyLine("release-four")])
      .toEqual(["Netting the latest regulations…", "Casting the new regulations into place…"]);
  });

  it("a failed apply is said plainly, unchanged", () => {
    expect(APPLY_WORDS.failed).toBe("The app could not install the new regulations. The app is still using the old data.");
    expect(APPLY_WORDS.ok).toBe("OK");
  });
});

describe("the second stage of a first install (T272)", () => {
  it("has its own words and a bar that moves through its steps, never past 100 %", () => {
    expect(SETUP_WORDS.title).toBe("Setting up on this device");
    expect(setupLine({ step: "verify", done: 0, of: 100 })).toBe("Checking the downloaded files · 0 %");
    expect(setupLine({ step: "verify", done: 50, of: 100 })).toBe("Checking the downloaded files · 42 %");
    expect(setupLine({ step: "assets", done: 0, of: 2 })).toBe("Fetching the map's labels and symbols · 85 %");
    expect(setupLine({ step: "open", done: 3, of: 3 })).toBe("Opening the map · 100 %");
    const steps = [{ step: "verify", done: 100, of: 100 }, { step: "assets", done: 0, of: 9 }, { step: "open", done: 0, of: 3 }] as const;
    const f = steps.map(setupFraction);
    expect(f).toEqual([...f].sort((a, b) => a - b));
    expect(downloadFraction({ bytes: 5, of: 10 })).toBe(0.5);
    expect(downloadFraction({ bytes: 11, of: 10 })).toBe(1);
    expect(downloadFraction({ bytes: 0, of: 0 })).toBe(0);
  });
});

describe("(T298) the first download: mobile data, the notification, the fish sayings", () => {
  it("asks only for a large download on a metered line, and only on Ask", () => {
    const big = 498_000_000;
    expect(mobileDataDecision("ask", true, big)).toBe("ask");
    expect(mobileDataDecision("wifi", true, big)).toBe("wait");
    expect(mobileDataDecision("always", true, big)).toBe("go");
    expect(mobileDataDecision("ask", false, big)).toBe("go");
    expect(mobileDataDecision("wifi", true, SMALL_DOWNLOAD_BYTES - 1)).toBe("go");
    expect(mobileDataFrom(null)).toBe("ask");
    expect(mobileDataFrom("wifi\n")).toBe("wifi");
    expect(mobileDataFrom("sometimes")).toBe("ask");
  });

  it("the prompt names the size, and the saved line says where to change it", () => {
    expect(MOBILE_DATA_WORDS.prompt(498_812_345)).toBe("Download about 498.8 MB using mobile data?");
    expect(MOBILE_DATA_WORDS.saved).toBe("Saved. Change this any time in More → Settings.");
    expect(Object.values(MOBILE_DATA_WORDS.choices)).toEqual(["Always", "Ask", "Wi-Fi only"]);
    expect(DOWNLOAD_NOTE_WORDS.text(DOWNLOAD_NOTE_WORDS.files.basemap, 274_500_000)).toBe("Base map · 274.5 MB");
  });

  it("the sayings take turns, wrap both ways, and never promise fish", () => {
    expect(sayingAt(0)).toBe(DOWNLOAD_SAYINGS[0]);
    expect(sayingAt(DOWNLOAD_SAYINGS.length)).toBe(DOWNLOAD_SAYINGS[0]);
    expect(sayingAt(-1)).toBe(DOWNLOAD_SAYINGS.at(-1));
    expect(new Set(DOWNLOAD_SAYINGS).size).toBe(DOWNLOAD_SAYINGS.length);
    for (const s of DOWNLOAD_SAYINGS) {
      expect(s.length).toBeLessThan(40);
      expect(s).not.toMatch(/\b(catch|caught|limit|guarantee|will bite|fish on)\b/i);
    }
    expect(SAYING_MS).toBeGreaterThanOrEqual(3000);
  });
});

describe("(T722) iOS-truthful download words, and the full-disk sentence", () => {
  it("iOS says what its background download does and does not survive; Android's lines are unchanged", () => {
    expect(MOBILE_DATA_WORDS.closeOk).toBe("You can close the app. The download continues.");
    expect(MOBILE_DATA_WORDS.waiting).toBe("Waiting for Wi-Fi. The download starts by itself when you connect.");
    expect(MOBILE_DATA_WORDS.closeOkIos).toBe("You can leave the app or lock the phone. The download continues. "
      + "If you swipe the app away from the list of open apps, the download stops until you open the app again.");
    expect(MOBILE_DATA_WORDS.waitingIos).toBe("Waiting for Wi-Fi. The download starts by itself when you connect, "
      + "unless you swipe the app away from the list of open apps.");
  });
  it("a download that will not fit names the space it needs and the space free, whole", () => {
    expect(spaceLine(481_234_567, 120_000_000)).toBe("Not enough free space: the download needs about 481.2 MB and "
      + "this phone has 120.0 MB free. Free up some space and try again.");
    expect(spaceLine(1_461_200_000, 0)).toBe("Not enough free space: the download needs about 1,461.2 MB and this "
      + "phone has 0.0 MB free. Free up some space and try again.");
  });
});

describe("(T760) a first-install download that does not move", () => {
  it("a start failed on a file that would not download says so above Try again; other failures keep their words", () => {
    expect(failedStartLine(INSTALL_WORDS.stuck, false)).toBe("A file would not download after several tries. Check your connection, then tap Try again.");
    expect(failedStartLine(INSTALL_WORDS.stuck, true)).toBe("A file would not download after several tries. Check your connection, then tap Try again.");
    expect(failedStartLine("release: x does not match the manifest", false)).toBe("Check the connection and try again. What has downloaded is kept.");
    expect(failedStartLine("first run: the manifest could not be read (no answer)", true)).toBe("The first start needs a connection: the map and regulations download once, then work offline.");
  });
  it("(T760) a stuck download is shown at once: the app does not start over from it by itself; any other failure does", () => {
    expect(restartsByItself(INSTALL_WORDS.stuck)).toBe(false);
    expect(restartsByItself("release: x does not match the manifest")).toBe(true);
    expect(restartsByItself("first run: the manifest could not be read (no answer)")).toBe(true);
  });
  it("(T760) a failure that is the connection's keeps trying by itself once on screen; no other failure does", () => {
    const line = Object.assign(new Error("down-x.sqlite.gz: no answer in 20000 ms"), { environment: true });
    const noLine = Object.assign(new TypeError("Network request failed"), { name: "TypeError" });
    const http = Object.assign(new Error("HTTP 503 for x"), { environment: false });
    // the connection's: the first run's manifest unread, a dropped / timed-out line, the platform's "no connection"
    expect(keepsTryingByItself(new Error("first run: the manifest could not be read (manifest: no answer in 5000 ms)"), true)).toBe(true);
    expect(keepsTryingByItself(line, false)).toBe(true);
    expect(keepsTryingByItself(noLine, false)).toBe(true);
    // never: the stuck download (even with the manifest unread), an app too old, a file that failed its check, an HTTP
    // refusal, the system downloader's own failure, an unknown error
    expect(keepsTryingByItself(new Error(INSTALL_WORDS.stuck), false)).toBe(false);
    expect(keepsTryingByItself(Object.assign(new Error(INSTALL_WORDS.stuck), { environment: true }), true)).toBe(false);
    expect(keepsTryingByItself(new Error(UPDATE_WORDS.row.appTooOld), false)).toBe(false);
    expect(keepsTryingByItself(new Error("release: r/x.sqlite does not match the manifest (the same size, other bytes)"), false)).toBe(false);
    expect(keepsTryingByItself(http, false)).toBe(false);
    expect(keepsTryingByItself(new Error("https://x/atlas.pmtiles: the download failed (reason 1008)"), false)).toBe(false);
    expect(keepsTryingByItself(new Error("boom"), false)).toBe(false);
  });
});

describe("(T1109) the first download, said", () => {
  const MB = 1e6, part = (kind: DownloadPart["kind"], had: number, of: number, o: Partial<DownloadPart> = {}): DownloadPart => ({ kind, had: had * MB, of: of * MB, wait: null, again: false, ...o });
  const four = (data: Partial<DownloadPart> = {}, base: Partial<DownloadPart> = {}) =>
    [part("tiles", 138, 138), part("basemap", 84.3, 118.5, base), part("synopsis", 10.6, 10.6), part("data", 37.9, 50.2, data)];
  const moving = { offline: false, still: false, stillLong: false };
  it("the figure says what is left", () => {
    expect(downloadLine({ bytes: 305 * MB, of: 317.3 * MB })).toBe("305.0 of 317.3 MB downloaded · 12.3 MB left");
    expect(downloadLine({ bytes: 0, of: 0 })).toBe("");
    expect([DOWNLOAD_WORDS.tryNow, DOWNLOAD_WORDS.details]).toEqual(["Try again now", "What is downloading"]);
  });
  it("why nothing comes: only once it stands still, no signal before Wi-Fi before stopped", () => {
    expect(downloadNow(four({ wait: "stopped" }), moving)).toEqual({ kind: "run", line: null });
    expect(downloadNow(four({ wait: "stopped" }), { ...moving, still: true })).toEqual({ kind: "stopped", line: "The download stopped. The app will try again by itself." });
    expect(downloadNow(four({ wait: "stopped" }, { wait: "wifi" }), { ...moving, still: true })).toEqual({ kind: "wifi", line: null });
    expect(downloadNow(four({ wait: "offline" }, { wait: "wifi" }), { ...moving, still: true, offline: true })).toEqual({ kind: "offline", line: "No signal. The download continues when the signal is back." });
    expect(downloadNow(four(), { ...moving, still: true, offline: true }).kind).toBe("offline");
    // Android still says "no network" of a file while the phone has one: never "No signal", and after a minute the button
    expect(downloadNow(four({ wait: "offline" }), { ...moving, still: true }).kind).toBe("run");
    expect(downloadNow(four({ wait: "offline" }), { ...moving, still: true, stillLong: true }).kind).toBe("stopped");
    expect(downloadNow(four(), { ...moving, still: true }).kind).toBe("run");                       // the system says nothing: not for a minute
    expect(downloadNow(four(), { ...moving, still: true, stillLong: true }).kind).toBe("stopped");
  });
  it("a file that began again is named, until the download stands still", () => {
    const say = (kind: DownloadPart["kind"]) => downloadNow([part(kind, 1, 2, { again: true })], moving).line;
    expect((["tiles", "basemap", "synopsis", "data"] as const).map(say)).toEqual([
      "The map of the waters did not finish. It is downloading again.", "The base map did not finish. It is downloading again.",
      "The B.C. Synopsis (PDF) did not finish. It is downloading again.", "The regulations data did not finish. It is downloading again."]);
    expect(downloadNow(four({ again: true }, { again: true }), moving).line).toBe(                    // each on its own line
      "The base map did not finish. It is downloading again.\nThe regulations data did not finish. It is downloading again.");
    expect(downloadNow(four({ again: true, wait: "stopped" }), { ...moving, still: true }).kind).toBe("stopped");
  });
  it("the list: each part's name, how it stands and how much", () => {
    const lines = (ps: DownloadPart[], now: Parameters<typeof downloadRows>[1]) => downloadRows(ps, now).map((r) => `${r.name}: ${r.line} (${r.state})`);
    expect(lines(four({ wait: "stopped" }, { again: true }), "again")).toEqual(["Map of the waters: Done · 138.0 MB (done)", "Base map: Downloading again · 84.3 of 118.5 MB (run)",
      "B.C. Synopsis (PDF): Done · 10.6 MB (done)", "Regulations data: Downloading · 37.9 of 50.2 MB (run)"]);
    expect(lines(four({ wait: "stopped" }, { wait: "wifi" }), "wifi").filter((_, i) => i % 2)).toEqual(["Base map: Waiting for Wi-Fi · 84.3 of 118.5 MB (held)", "Regulations data: Stopped · 37.9 of 50.2 MB (held)"]);
  });
  it("(T1109) the start screen speaks of saved data only when a saved set is opening", () => {
    const slow = { low: true, why: "measured", offline: false } as const, off = { low: false, why: null, offline: true } as const;
    const first = { saved: false, web: false, slowSaid: false };
    expect([startNetLine(slow, first), startNetLine(off, first)]).toEqual(["The connection is slow.", null]);
    expect([startNetLine(slow, { ...first, saved: true }), startNetLine(off, { ...first, saved: true })])
      .toEqual(["Slow connection. Showing saved data.", "Offline. Showing data saved on this device."]);
    expect([startNetLine(slow, { ...first, web: true }), startNetLine(slow, { ...first, web: true, slowSaid: true }), startNetLine(off, { ...first, web: true })])
      .toEqual(["The connection is slow.", null, "Offline. The page loads when you are back online."]);
    expect(startNetLine({ low: false, why: null, offline: false }, first)).toBeNull();
    expect(startNetLine({ low: true, why: "save-data", offline: false }, first)).toBeNull();
  });
});
