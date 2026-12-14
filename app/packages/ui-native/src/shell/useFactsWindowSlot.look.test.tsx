/**
 * (T1570) A SLOT THAT GAINS ITS LOOK ASKS AGAIN. The card's map slot says what it needs of the browse map (`FactsWindowAsk`); the look (this
 * water lit, every other water grey) is part of that. The ask was re-sent only when its box, room, marks or place changed, so a slot whose
 * look appeared or went (the phone proof of T1570: the look switch did nothing on the phone) kept the browse map's old colours. Now its being
 * there is part of the ask. `look` itself is a new object each render and must not make the slot ask every render.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { useEffect } from "react";
import { factsWindowStore, type FactsWindowStore } from "./factsWindow";
import { useFactsWindowSlot, type FactsWindowAsk } from "./useFactsWindowSlot";

afterEach(cleanup);
const BASE = { key: "k", box: [0, 0, 1, 1], maxZoom: 12, room: null, info: null } as unknown as FactsWindowAsk;
const withLook = (): FactsWindowAsk => ({ ...BASE, look: { modes: undefined, groups: undefined, sections: [1] } } as unknown as FactsWindowAsk);
function Slot({ store, ask }: { store: FactsWindowStore; ask: FactsWindowAsk }) {
  const s = useFactsWindowSlot(store, ask, 200);
  (s.ref as { current: unknown }).current = { measureInWindow: (cb: (x: number, y: number) => void) => cb(0, 50) };
  useEffect(() => { s.onLayout(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- once, as the first layout
  return null;
}

describe("(T1570) the Facts map slot and its look", () => {
  it("a slot that gains its look asks again, with the look", () => {
    const store = factsWindowStore();
    const { rerender } = render(<Slot store={store} ask={BASE} />);
    expect(store.get()?.look).toBeUndefined();
    rerender(<Slot store={store} ask={withLook()} />);
    expect(store.get()?.look?.sections).toEqual([1]);
    rerender(<Slot store={store} ask={BASE} />);
    expect(store.get()?.look).toBeUndefined();
  });
  it("a new look object each render, the same look, is no new ask", () => {
    const store = factsWindowStore();
    const { rerender } = render(<Slot store={store} ask={withLook()} />);
    const first = store.get();
    rerender(<Slot store={store} ask={withLook()} />);
    expect(store.get()).toBe(first);
  });
});
