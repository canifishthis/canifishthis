/** (T2149) The look on the map is the look asked for, whatever order the style loads end in (`mapbox/useStyleJson.ts`). */
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveTheme } from "../style";
import { useStyleJson } from "./mapbox/useStyleJson";
import { atlasHandle } from "./mapbox/handle";
import { AGAIN_GAP_MS, AGAIN_MS, LOOK_WAIT_MS, LookWait, STALE_IDLE_MS, UNANSWERED_MS } from "./mapbox/lookWait";

const look = (color: unknown) => ({ version: 8, sources: {}, layers: [{ id: "stream", type: "line", paint: { "line-color": color } }] });
/** a look with Temp's colours; `b`, `c`: two of them */
const temp = (b: string) => look(["match", ["feature-state", "temp"], "t1", b, "grey"]);
function mount(first: object, again = false) {
  const wait = new LookWait(() => true, () => again), sent: string[] = [], onPatched = vi.fn(), report = vi.fn();
  const view = { current: { setStyleLayerProperty: async (_l: string, _p: string, v: unknown) => { sent.push(Array.isArray(v) ? String(v[3]) : String(v)); },
                            setFeatureState: async (id: string) => { sent.push(`#${id}`); }, removeFeatureState: async () => {} } };
  const atlas = atlasHandle(() => view.current as never, () => undefined, wait);
  const r = renderHook((p: { style: object; labelling: number }) =>
    useStyleJson({ view: view as never, held: [], wait, onPatched, report, ...p }), { initialProps: { style: first, labelling: 0 } });
  return { r, sent, wait, view, atlas, label: (id: string) => { void atlas.setFeatureStates("stream", [id], [{}]); }, one: (id: string) => { void atlas.setFeatureState({ sourceLayer: "stream", id }, {}); }, onPatched, hand: (style: object, labelling = 0) => r.rerender({ style, labelling }), json: () => r.result.current.json,
           loadEnds: () => act(async () => { r.result.current.loaded(); }) };
}

it("a load event that belongs to an older style leaves no older look: what was written is written again at the next one", async () => {
  const m = mount(look("a"));
  m.hand(look("b"));              // a is still loading: b is loaded whole
  await m.loadEnds();             // a's event
  m.hand(look("c"));              // written, perhaps on the style that b then replaces
  expect(JSON.parse(m.json())).toEqual(look("b"));
  expect(m.sent).toEqual(["c"]);
  await m.loadEnds();             // b's event: the map wears b
  expect(m.sent).toEqual(["c", "c"]);
});

it("the same look in a new object while it loads starts no second load", () => {
  const m = mount(look("a")), first = m.json();
  m.hand(look("a"));
  expect(m.json()).toBe(first);
});

it("a look whose sections are labelled anew is loaded whole, also with the text it was loaded with", async () => {
  const m = mount(look("a")), first = m.json();
  await m.loadEnds();
  m.hand(look("b"));
  expect(m.json()).toBe(first);   // the same labelling: written
  m.hand(look("a"), 1);
  expect(m.json()).not.toBe(first);
  expect(JSON.parse(m.json())).toEqual(look("a"));
  await m.loadEnds();
  m.hand(look("b"), 1);
  expect(m.sent).toEqual(["b", "b"]);
});

describe("(T2151) section labels and Temp's colours", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }); });
  afterEach(() => { vi.useRealTimers(); });
  const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  /** Temp's colours on the map, and how far off its grey each writing after that is */
  async function underTemp(again = true) {
    const grey = resolveTheme("light")["color.water.ungauged"] as string, m = mount(look("a"), again), greys: number[] = [];
    const style = (more: object = {}) => { const s = look(["match", ["feature-state", "temp"], "t1", "b", grey]); return { ...s, layers: [...s.layers, { id: "other", type: "line", paint: { "line-width": 1, ...more } }] }; };
    const digit = (x: unknown) => parseInt(String(x).slice(-1), 16);
    const plain = { ...look("a"), layers: [...look("a").layers, { id: "other", type: "line", paint: { "line-width": 1 } }] };
    m.hand(plain);
    await m.loadEnds();
    m.hand(style());
    await pass(LOOK_WAIT_MS);
    m.view.current.setStyleLayerProperty = async (l, _p, v) => { if (l === "stream") greys.push(Array.isArray(v) ? digit(v[4]) ^ digit(grey) : -1); };
    return { ...m, style, plain, greys };
  }
  // MUTATION: no writing after the labels -> the Fraser wears the Rules' orange under Temp until the map is moved (Mac, 2026-12-30)
  it("its colours are written again once the labels have landed, each time another value, and not under another look", async () => {
    const m = await underTemp();
    m.label("1"); await pass(AGAIN_MS - 1);
    m.label("2"); await pass(AGAIN_MS - 1);
    expect(m.greys).toEqual([]);
    await pass(1);
    m.one("3"); await pass(AGAIN_GAP_MS - 1);
    expect(m.greys).toEqual([1]);           // never sooner than the gap
    await pass(1);
    expect(m.greys).toEqual([1, 2]);
    m.label("4"); await pass(0);
    m.hand(m.plain);                        // left, as a tab switch does it, before they were written again
    m.label("5"); await pass(AGAIN_GAP_MS * 2);
    expect(m.greys).toEqual([1, 2, -1]);    // the other look itself, and no more
  });
  it("never with the value the map wears: not after a new look with the same colours, nor after a second load", async () => {
    const m = await underTemp();
    m.label("1"); await pass(AGAIN_GAP_MS);
    m.hand(m.style({ "line-width": 2 }));
    m.label("2"); await pass(AGAIN_GAP_MS);
    expect(m.greys).toEqual([1, 2]);
    await m.loadEnds();                     // the look's own colours come back
    await pass(LOOK_WAIT_MS);
    m.greys.length = 0;
    m.label("3"); await pass(AGAIN_GAP_MS);
    expect(m.greys).toEqual([1]);
  });
  it("also when one label of the burst is refused, or labels are taken off; not for a burst of none", async () => {
    const m = await underTemp(), set = m.view.current.setFeatureState;
    m.view.current.setFeatureState = async (id) => { if (id === "bad") throw new Error("refused"); return set(id); };
    await expect(m.atlas.setFeatureStates("stream", ["bad", "1"], [{}, {}])).rejects.toThrow("refused");
    await pass(AGAIN_GAP_MS);
    expect(m.greys).toEqual([1]);
    void m.atlas.removeFeatureState({ sourceLayer: "stream", id: "1" }); await pass(AGAIN_GAP_MS);
    expect(m.greys).toEqual([1, 2]);
    void m.atlas.setFeatureStates("stream", [], []); await pass(AGAIN_GAP_MS * 2);
    expect(m.greys).toEqual([1, 2]);
  });
  it("while labels go on landing they are written once a second, and once more after the last", async () => {
    const m = await underTemp();
    for (let k = 0; k < 35; k++) { m.label(String(k)); await pass(100); }     // a map moved for 3.5 s
    const during = m.greys.length;
    expect(during).toBe(3);
    await pass(AGAIN_GAP_MS);
    expect(m.greys.length).toBe(during + 1);
    await pass(AGAIN_GAP_MS * 5);
    expect(m.greys.length).toBe(during + 1);
  });
  // MUTATION (T2214): Temp alone written again -> on an iPhone the Fraser comes back in colour on another day, though only the picked rivers should (Mac, 2 of 9)
  it("so is a Conditions map that greys all but a few rivers, colour and opacity, when another day's labels land; not once every river has its colour again, nor a water's Facts map", async () => {
    const t = resolveTheme("light"), grey = t["color.water.context"] as string, blue = t["color.water.ungauged"] as string;
    const near = ["boolean", ["feature-state", "near"], false], m = mount(look("a"), true), wrote: unknown[] = [];
    const style = (key: string, focus = true) => { const c = ["match", ["feature-state", key], 1, blue, blue];
      return { ...look(c), layers: [{ id: "stream", type: "line", paint: focus ? { "line-color": ["case", near, c, grey], "line-opacity": ["case", near, 1, 0.5] } : { "line-color": c, "line-opacity": 1 } }] }; };
    const hand = async (s: object) => { m.hand(s); await pass(0); wrote.length = 0; m.label("1"); await pass(AGAIN_GAP_MS * 2); return [...wrote]; };
    m.hand(style("standing", false));
    await m.loadEnds();
    m.view.current.setStyleLayerProperty = async (_l, p, v) => { const end = (v as unknown[]).at(-1); wrote.push(p === "line-opacity" ? end : parseInt(String(end).slice(-1), 16) ^ parseInt(grey.slice(-1), 16)); };
    expect(await hand(style("standing"))).toEqual([1, 0.501]);
    m.label("2"); await pass(AGAIN_GAP_MS);
    expect(wrote).toEqual([1, 0.501, 2, 0.502]);
    expect(await hand(style("standing", false))).toEqual([]);
    expect(await hand(style("p"))).toEqual([]);
  });
  it("the lab's switch leaves them out", async () => {
    const m = await underTemp(false);
    m.label("1"); await pass(AGAIN_GAP_MS * 2);
    expect(m.greys).toEqual([]);
  });
  async function switched() {
    const m = mount(look("a"));
    await m.loadEnds();
    m.label("1");
    m.hand(temp("b"));
    m.label("2");
    m.label("3");
    await pass(0);
    return m;
  }

  it("wait until the map has drawn the look, and then go in the order asked", async () => {
    const m = await switched();
    expect(m.sent).toEqual(["#1", "b"]);
    m.wait.idle();                    // under way before the map had begun
    await pass(STALE_IDLE_MS);
    expect(m.sent).toEqual(["#1", "b"]);
    m.wait.idle();
    await pass(0);
    expect(m.sent).toEqual(["#1", "b", "#2", "#3"]);
    m.label("4");
    await pass(0);
    expect(m.sent.at(-1)).toBe("#4");
  });
  it("wait again for a look written meanwhile", async () => {
    const m = await switched();
    await pass(LOOK_WAIT_MS - 1);
    m.hand(temp("c"));
    await pass(LOOK_WAIT_MS - 1);
    expect(m.sent).toEqual(["#1", "b", "c"]);
  });
  it("go after the time limit on a map that never rests", async () => {
    const m = await switched();
    await pass(LOOK_WAIT_MS);
    expect(m.sent).toEqual(["#1", "b", "#2", "#3"]);
  });
  it("are dropped by a style loaded whole, which has them all sent again", async () => {
    const m = await switched();
    m.hand(temp("b"), 1);             // another labelling: loaded whole
    await m.loadEnds();
    m.label("5");
    await pass(LOOK_WAIT_MS);
    expect(m.sent).toEqual(["#1", "b", "#5"]);
  });
  it("go at once when Temp is left before the map has drawn it", async () => {
    const m = await switched();
    m.hand(look("d"));
    await pass(0);
    expect(m.sent).toEqual(["#1", "b", "d", "#2", "#3"]);
  });
  it("wait from the map's answer on, and are not held for good by writes with no answer", async () => {
    const w = new LookWait(), sent: boolean[] = [];
    w.writing();
    void w.turn().then((x) => sent.push(x));
    await pass(LOOK_WAIT_MS);
    w.written();
    await pass(LOOK_WAIT_MS - 1);
    expect(sent).toEqual([]);
    await pass(1);
    expect(sent).toEqual([true]);
    w.writing();
    void w.turn().then((x) => sent.push(x));
    await pass(UNANSWERED_MS - 1);
    expect(sent.length).toBe(1);
    await pass(1);
    expect(sent.length).toBe(2);
  });
  it("do not wait for any other look: the start of the app and a first visit are no slower", async () => {
    const m = mount(look("a"));
    await m.loadEnds();
    m.hand(look("b"));
    m.label("1");
    await pass(0);
    expect(m.sent).toEqual(["b", "#1"]);
  });
  it("do not wait for a look that writes nothing", async () => {
    const m = mount(look("a"));
    await m.loadEnds();
    m.hand(look("a"));
    m.label("1");
    await pass(0);
    expect(m.sent).toEqual(["#1"]);
  });
});
