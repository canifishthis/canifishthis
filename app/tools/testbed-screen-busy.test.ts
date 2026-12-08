/**
 * (T1451) Android's More → Help draws the sync icon's "Checking" state as an example, and that spinner turns for as
 * long as it is shown, so uiautomator never sees the screen idle ("could not get idle state"). `look(d, { busyOk })`
 * then reads the screen through Maestro's hierarchy, in the same node shape; without `busyOk`, or when Maestro cannot
 * read it either, the error is thrown. A fake device here; no emulator.
 */
import { describe, expect, it, vi } from "vitest";
// @ts-expect-error plain .mjs, no types
import { look, parse, parseHierarchy } from "./testbed/lib/screen.mjs";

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
    sh: vi.fn((cmd: string) => (cmd.startsWith("uiautomator dump") ? dump : XML)),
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
    expect(d.sh.mock.calls.filter(([c]) => c.startsWith("uiautomator dump"))).toHaveLength(5);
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
