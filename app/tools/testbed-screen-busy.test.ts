/**
 * (T1451) Android's More → Help draws the sync icon's "Checking" state as an example, and that spinner turns for as
 * long as it is shown, so uiautomator never sees the screen idle ("could not get idle state"). `look(d, { busyOk })`
 * then reads the screen through Maestro's hierarchy, in the same node shape; without `busyOk`, or when Maestro cannot
 * read it either, the error is thrown. A fake device here; no emulator.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
// @ts-expect-error plain .mjs, no types
import { look, parse, parseHierarchy, screenNow, screenWords, wordNodes } from "./testbed/lib/screen.mjs";
// @ts-expect-error plain .mjs, no types
import { dumpXml, orUnread, ScreenUnread } from "./testbed/lib/dump.mjs";
// @ts-expect-error plain .mjs, no types
import { treeNodes, treeWords } from "./testbed/lib/device-ios.mjs";
// @ts-expect-error plain .mjs, no types
import { makeWaits } from "./testbed/lib/waits.mjs";

const HIER = {
  attributes: { bounds: "[0,0][1080,2400]", class: "android.widget.FrameLayout" },
  children: [
    { attributes: { "resource-id": "help-sync-checking", class: "android.view.ViewGroup", accessibilityText: "Checking: looking for new data",
                    bounds: "[42,610][1038,700]" },
      children: [{ attributes: { text: "Checking", class: "android.widget.TextView", bounds: "[160,630][400,680]" } }] },
    { attributes: { "resource-id": "regs-paint-salmon", class: "android.widget.RadioButton", checked: "true", bounds: "[0,0][1,1]" } },
    { attributes: { text: "no bounds" } },
  ],
};
const XML = '<hierarchy><node resource-id="more-screen" class="android.widget.ScrollView" text="" content-desc="" bounds="[0,0][1080,2400]"/></hierarchy>';

function fakeDevice({ dump, hierarchy }: { dump: string; hierarchy?: () => unknown }) {
  return {
    sh: vi.fn((cmd: string) => (cmd.includes("uiautomator dump") ? dump : XML)),
    sleep: vi.fn(async () => {}),
    hierarchy: vi.fn(hierarchy ?? (() => HIER)),
  };
}
const IDLE = "ERROR: could not get idle state.";

describe("parseHierarchy: Maestro's JSON in parse's node shape", () => {
  it("ids, the class's tail, text, content-desc, checked and the box, in document order; a node without bounds is left out", () => {
    expect(parseHierarchy(HIER)).toEqual([
      { id: "", cls: "FrameLayout", text: "", desc: "", checked: false, box: { x0: 0, y0: 0, x1: 1080, y1: 2400 } },
      { id: "help-sync-checking", cls: "ViewGroup", text: "", desc: "Checking: looking for new data", checked: false,
        box: { x0: 42, y0: 610, x1: 1038, y1: 700 } },
      { id: "", cls: "TextView", text: "Checking", desc: "", checked: false, box: { x0: 160, y0: 630, x1: 400, y1: 680 } },
      { id: "regs-paint-salmon", cls: "RadioButton", text: "", desc: "", checked: true, box: { x0: 0, y0: 0, x1: 1, y1: 1 } },
    ]);
    expect(Object.keys(parseHierarchy(HIER)[0]).sort()).toEqual(Object.keys(parse(XML)[0]).sort());
  });
});

describe("look: a screen that never goes idle", () => {
  it("an idle screen is read by uiautomator; Maestro is never asked", async () => {
    const d = fakeDevice({ dump: "UI hierchary dumped to: /sdcard/tb-screen.xml" });
    expect((await look(d, { busyOk: true }))[0].id).toBe("more-screen");
    expect(d.hierarchy).not.toHaveBeenCalled();
  });

  it("without busyOk the idle error is thrown after five tries, as before", async () => {
    const d = fakeDevice({ dump: IDLE });
    await expect(look(d)).rejects.toThrow("uiautomator: ERROR: could not get idle state.");
    expect(d.sh.mock.calls.filter(([c]) => c.includes("uiautomator dump"))).toHaveLength(5);
    expect(d.hierarchy).not.toHaveBeenCalled();
  });

  it("with busyOk the screen is read through Maestro after the five tries, and the log says so", async () => {
    const d = fakeDevice({ dump: IDLE });
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const ns = await look(d, { busyOk: true });
    expect(ns.map((n: { id: string }) => n.id)).toEqual(["", "help-sync-checking", "", "regs-paint-salmon"]);
    expect(log).toHaveBeenCalledWith("[screen] uiautomator: could not get idle state; read through maestro hierarchy (4 nodes)");
    log.mockRestore();
  });

  it("any other dump error is thrown even with busyOk; so is Maestro's own failure, with both causes", async () => {
    await expect(look(fakeDevice({ dump: "ERROR: null root node returned by UiTestAutomationBridge." }), { busyOk: true }))
      .rejects.toThrow("uiautomator: ERROR: null root node returned by UiTestAutomationBridge.");
    await expect(look(fakeDevice({ dump: IDLE, hierarchy: () => { throw new Error("maestro: no device"); } }), { busyOk: true }))
      .rejects.toThrow("maestro hierarchy failed: maestro: no device (after uiautomator: ERROR: could not get idle state.)");
    await expect(look(fakeDevice({ dump: IDLE, hierarchy: () => ({ attributes: {} }) }), { busyOk: true }))
      .rejects.toThrow("maestro hierarchy gave no nodes (after uiautomator: ERROR: could not get idle state.)");
  });
});

/**
 * (T542) A phone with a FILE SYSTEM: `uiautomator dump F` writes F only when the screen can be read, `rm -f F` removes it,
 * `cat F` prints what is there. An earlier run left its dump in every file the bench ever used (1.1.0 rc 5: the release gate's
 * "unfinished spot" sheet, which the speed bench then tried to close). `screens`: what each look finds, the last one kept;
 * null = refused.
 */
const withId = (id: string) => `<?xml version='1.0'?><hierarchy rotation="0"><node resource-id="${id}" class="android.view.View" text="" content-desc="" bounds="[0,0][10,10]"/></hierarchy>`;
function phone(screens: (string | null)[], hierarchy: () => unknown = () => { throw new Error("maestro: no device"); }) {
  const left = withId("unfinished-spot"), files = new Map<string, string>();
  let i = 0;
  const sh = vi.fn((cmd: string) => cmd.split(";").map((part) => {
    const file = /\/sdcard\/\S+/.exec(part)?.[0] ?? "";
    if (/\brm -f /.test(part)) { files.set(file, ""); return ""; }
    if (/uiautomator dump/.test(part)) {
      const now = screens[Math.min(i++, screens.length - 1)];
      if (now === null) return IDLE;
      files.set(file, now);
      return `UI hierchary dumped to: ${file}`;
    }
    if (/\bcat /.test(part)) return files.get(file) ?? left;
    return "";
  }).join(""));
  return { sh, sleep: async () => {}, hierarchy: vi.fn(hierarchy), screenText: () => [] as string[] };
}

describe("T542 a refused dump is never answered from an earlier one", () => {
  const quiet = () => vi.spyOn(console, "log").mockImplementation(() => {});

  it("hasId: the sheet of an earlier run's dump is not on this screen (rc 5's speed step)", () => {
    const log = quiet();
    const { hasId } = makeWaits(phone([null], () => HIER));
    expect(hasId("unfinished-spot")).toBe(false);
    expect(hasId("help-sync-checking")).toBe(true);
    log.mockRestore();
  });

  it("hasId on a screen nobody can read throws: neither there nor gone", () => {
    const d = phone([null]);
    expect(() => makeWaits(d).hasId("unfinished-spot")).toThrow(ScreenUnread);
    expect(() => makeWaits(d).hasId("water-close")).toThrow("maestro hierarchy failed: maestro: no device (after uiautomator: ERROR: could not get idle state.)");
  });

  it("hasId matches the whole id, from this look's dump, without Maestro", () => {
    const d = phone([withId("water-close")]);
    const { hasId } = makeWaits(d);
    expect([hasId("water-close"), hasId("water"), hasId("unfinished-spot")]).toEqual([true, false, false]);
    expect(d.hierarchy).not.toHaveBeenCalled();
  });

  it("a dump that says written but is not whole is unread; an adb failure stays its own error", () => {
    expect(() => dumpXml(phone(["<hierarchy><node"]))).toThrow(ScreenUnread);
    const dead = { sh: () => { throw new Error("adb: device offline"); } };
    expect(() => dumpXml(dead)).toThrow("adb: device offline");
    expect(() => screenNow(dead)).toThrow("adb: device offline");
    try { dumpXml(dead); } catch (e) { expect(e).not.toBeInstanceOf(ScreenUnread); }
  });

  it("until looks again after an unread screen, and a wait for something to GO never ends on one", async () => {
    const w = makeWaits(phone([withId("water-close"), null, null, withId("spots-screen")]));
    let looks = 0;
    expect(await w.until(() => { looks++; return !w.hasId("water-close"); }, { ms: 5000, every: 1 })).toBe(true);
    expect(looks).toBe(4);
  });

  it("until at its limit on an unread screen throws and says so, soft too; any other error is thrown at once", async () => {
    const w = makeWaits(phone([null]));
    for (const soft of [false, true])
      await expect(w.until(() => !w.hasId("water-close"), { ms: 20, every: 5, what: "the water closed", soft })).rejects.toThrow(
        "no the water closed in 0.02 s: the screen could not be read (maestro hierarchy failed: maestro: no device (after uiautomator: ERROR: could not get idle state.))");
    let n = 0;
    await expect(w.until(() => { n++; throw new Error("a broken step"); }, { ms: 5000, every: 1 })).rejects.toThrow("a broken step");
    expect(n).toBe(1);
  });
});

describe("T542 an unread screen is never an empty one (the word check)", () => {
  const SPOT = '<hierarchy><node resource-id="" class="a.T" text="Cultus &amp; Vedder" content-desc="" bounds="[10,20][30,60]"/></hierarchy>';
  const pause = vi.fn();
  const none = () => ({ attributes: {} });

  it("words and nodes from uiautomator; a screen that was read and has no words is []", () => {
    const d = phone([SPOT]);
    expect(screenWords(d, pause)).toEqual(["Cultus & Vedder"]);
    expect(wordNodes(d, pause)).toEqual([{ text: "Cultus & Vedder", x1: 10, y1: 20, x2: 30, y2: 60, cx: 20, cy: 40 }]);
    expect(screenWords(phone([withId("x")]), pause)).toEqual([]);
    expect(d.hierarchy).not.toHaveBeenCalled();
  });

  it("refused: Maestro's words, and its nodes in the same shape", () => {
    const d = phone([null], () => HIER);
    expect(screenWords(d, pause)).toEqual(["Checking: looking for new data", "Checking", "no bounds"]);
    expect(wordNodes(d, pause)[1]).toEqual({ text: "Checking", x1: 160, y1: 630, x2: 400, y2: 680, cx: 280, cy: 655 });
  });

  it("neither reads it, three times: ScreenUnread, never []; one good look in between is the answer", () => {
    for (const read of [screenWords, wordNodes]) for (const h of [undefined, none]) {
      const d = phone([null], h);
      expect(() => read(d, pause)).toThrow(ScreenUnread);
      expect(d.hierarchy).toHaveBeenCalledTimes(3);
    }
    expect(screenWords(phone([null, null, SPOT]), pause)).toEqual(["Cultus & Vedder"]);
  });

  it("\"the spot is gone\" does not pass on an unread screen, soft or not", async () => {
    const d = phone([null]);
    const w = makeWaits({ ...d, screenText: () => screenWords(d, pause) });
    for (const soft of [false, true])
      await expect(w.until(() => !screenWords(d, pause).includes("Cultus & Vedder"), { ms: 20, every: 5, what: "the spot gone", soft })).rejects.toThrow(/^no the spot gone in 0\.02 s: the screen could not be read/);
    expect(await w.settle({ ms: 30, every: 5 })).toBe(false);
  });

  it("orUnread: null for an unread screen only; any other error is thrown", () => {
    expect(orUnread(() => screenWords(phone([null]), pause))).toBeNull();
    expect(orUnread(() => [])).toEqual([]);
    expect(() => orUnread(() => { throw new Error("a broken step"); })).toThrow("a broken step");
  });

  it("device.mjs hands its words on from these readers, with no empty answer of its own", () => {
    const src = readFileSync(join(__dirname, "testbed/lib/device.mjs"), "utf8");
    expect(src).toContain("export const screenText = () => screenWords({ sh, hierarchy });");
    expect(src).toContain("export const screenNodes = () => wordNodes({ sh, hierarchy });");
  });
});

describe("T542 the iPhone: an unread screen is never an empty one", () => {
  const pause = vi.fn();
  const quiet = () => vi.spyOn(console, "log").mockImplementation(() => {});
  const tree = (...kids: Record<string, string>[]) => ({ attributes: {}, children: kids.map((attributes) => ({ attributes })) });
  const PAGE = tree({ "resource-id": "water-back", accessibilityText: "Back", bounds: "[0,50.5][40,90]" }, { text: "Cultus Lake", bounds: "[50,50][200,90]" }, { text: "Cultus Lake" });
  /** Maestro's answers in turn, the last one kept: a tree, or null = it does not answer */
  const maestro = (...answers: unknown[]) => {
    let i = 0;
    return vi.fn(() => { const a = answers[Math.min(i++, answers.length - 1)]; if (a === null) throw new Error("no answer in 90 s"); return a; });
  };

  it("the words once each with the ids beside them, and the nodes that have a box", () => {
    const w = treeWords(maestro(PAGE), pause);
    expect([...w]).toEqual(["Back", "Cultus Lake"]);
    expect((w as unknown as { ids: string[] }).ids).toEqual(["water-back"]);
    expect(treeNodes(maestro(PAGE), pause)).toEqual([
      { id: "water-back", cls: "", text: "", desc: "Back", box: { x0: 0, y0: 50.5, x1: 40, y1: 90 } },
      { id: "", cls: "", text: "Cultus Lake", desc: "", box: { x0: 50, y0: 50, x1: 200, y1: 90 } }]);
  });

  it("no answer, or a tree without a word, three times: ScreenUnread, never []; one good look in between is the answer", () => {
    const log = quiet();
    for (const read of [treeWords, treeNodes]) for (const [bad, said] of [[null, "maestro hierarchy failed: no answer in 90 s"], [tree({ bounds: "[0,0][402,874]" }), "maestro hierarchy gave an empty tree"]] as const) {
      const m = maestro(bad);
      expect(() => read(m, pause)).toThrow(ScreenUnread);
      expect(m).toHaveBeenCalledTimes(3);
      expect(() => read(maestro(bad), pause)).toThrow(said);
      expect(read(maestro(bad, bad, PAGE), pause)).toHaveLength(2);
    }
    log.mockRestore();
  });

  it("\"the page is gone\" does not pass on an unread screen, soft or not", async () => {
    const log = quiet();
    const w = makeWaits({ sleep: async () => {} });
    for (const soft of [false, true])
      await expect(w.until(() => !treeWords(maestro(null), pause).includes("Cultus Lake"), { ms: 20, every: 5, what: "the page gone", soft })).rejects.toThrow(/^no the page gone in 0\.02 s: the screen could not be read/);
    log.mockRestore();
  });

  it("device-ios.mjs answers only from these readers", () => {
    const src = readFileSync(join(__dirname, "testbed/lib/device-ios.mjs"), "utf8");
    expect(src).toContain("export const screenText = () => treeWords(hierarchy);");
    expect(src).toContain("export const nodes = () => treeNodes(hierarchy);");
    expect(src).toContain("export const hasId = (id) => screenText().ids.includes(id);");
  });
});
