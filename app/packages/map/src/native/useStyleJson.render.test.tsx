/** (T2149) The look on the map is the look asked for, whatever order the style loads end in (`mapbox/useStyleJson.ts`). */
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useStyleJson } from "./mapbox/useStyleJson";
import { atlasHandle } from "./mapbox/handle";
import { LOOK_WAIT_MS, LookWait, STALE_IDLE_MS } from "./mapbox/lookWait";

const look = (color: string) => ({ version: 8, sources: {}, layers: [{ id: "stream", type: "line", paint: { "line-color": color } }] });
function mount(first: object) {
  const wait = new LookWait(), sent: string[] = [], onPatched = vi.fn(), report = vi.fn();
  const view = { current: { setStyleLayerProperty: async (_l: string, _p: string, v: string) => { sent.push(v); },
                            setFeatureState: async (id: string) => { sent.push(`#${id}`); } } };
  const atlas = atlasHandle(() => view.current as never, () => undefined, wait);
  const r = renderHook((p: { style: object; labelling: number }) =>
    useStyleJson({ view: view as never, held: [], wait, onPatched, report, ...p }), { initialProps: { style: first, labelling: 0 } });
  return { r, sent, wait, label: (id: string) => { void atlas.setFeatureStates("stream", [id], [{}]); }, onPatched, hand: (style: object, labelling = 0) => r.rerender({ style, labelling }), json: () => r.result.current.json,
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

describe("(T2149) section labels and a written look", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }); });
  afterEach(() => { vi.useRealTimers(); });
  const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  async function switched() {
    const m = mount(look("a"));
    await m.loadEnds();
    m.label("1");
    m.hand(look("b"));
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
    m.hand(look("c"));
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
    m.hand(look("b"), 1);             // another labelling: loaded whole
    await m.loadEnds();
    m.label("5");
    await pass(LOOK_WAIT_MS);
    expect(m.sent).toEqual(["#1", "b", "#5"]);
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
