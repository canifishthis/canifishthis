/** (T2149) The look on the map is the look asked for, whatever order the style loads end in (`mapbox/useStyleJson.ts`). */
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useStyleJson } from "./mapbox/useStyleJson";

const look = (color: string) => ({ version: 8, sources: {}, layers: [{ id: "stream", type: "line", paint: { "line-color": color } }] });
function mount(first: object) {
  const sent: string[] = [], onPatched = vi.fn(), report = vi.fn();
  const view = { current: { setStyleLayerProperty: async (_l: string, _p: string, v: string) => { sent.push(v); } } };
  const r = renderHook((p: { style: object; labelling: number }) =>
    useStyleJson({ view: view as never, held: [], onPatched, report, ...p }), { initialProps: { style: first, labelling: 0 } });
  return { r, sent, onPatched, hand: (style: object, labelling = 0) => r.rerender({ style, labelling }), json: () => r.result.current.json,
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
