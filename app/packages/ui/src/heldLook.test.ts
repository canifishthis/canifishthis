/**
 * (T566, changed by T1303 B; owner 2026-12-07 "B: key moves at once") THE KEY MOVES AT ONCE, THE WAIT STAYS SHOWN. T566 held
 * the key until the map said it drew the new colours; the owner chose the new key at once while the map keeps the old
 * colours for about 0.5 s. `shown` is always the newest key; `drawn !== want` (the pressed button's busy) still waits for the
 * map's word. Pure steps, no clocks.
 */
import { describe, expect, it } from "vitest";
import { heldLook, HeldLookStore } from "./heldLook";

describe("the key moves at once; the button waits for the map (T1303 B)", () => {
  it("a press asks for salmon: the salmon key shows now, and painting stays until the map says salmon is drawn", () => {
    let s = heldLook.start("trout key", "trout");
    s = heldLook.asked(s, "salmon key", "salmon");
    expect([s.shown, s.drawn === s.want]).toEqual(["salmon key", false]);
    s = heldLook.asked(s, "salmon key", "salmon");          // a render while the map lays out: still salmon, still painting
    expect([s.shown, s.drawn === s.want]).toEqual(["salmon key", false]);
    s = heldLook.drawn(s, "salmon");
    expect([s.shown, s.drawn === s.want]).toEqual(["salmon key", true]);
  });

  it("the map saying an OLD look is drawn moves nothing: the wait stays shown", () => {
    let s = heldLook.start("trout key", "trout");
    s = heldLook.asked(s, "salmon key", "salmon");
    s = heldLook.asked(s, "runs key", "runs");
    expect(heldLook.drawn(s, "salmon")).toBe(s);
    expect([s.shown, s.drawn === s.want]).toEqual(["runs key", false]);
    s = heldLook.drawn(s, "runs");
    expect([s.shown, s.drawn === s.want]).toEqual(["runs key", true]);
  });

  it("back to the first look before the new one is drawn: its key shows at once and the button waits for the map again", () => {
    let s = heldLook.start("trout key", "trout");
    s = heldLook.asked(s, "salmon key", "salmon");
    s = heldLook.asked(s, "trout key 2", "trout");
    expect([s.shown, s.drawn === s.want]).toEqual(["trout key 2", false]);
    s = heldLook.drawn(s, "trout");
    expect([s.shown, s.drawn === s.want]).toEqual(["trout key 2", true]);
  });

  it("a drawn look's own updates (a legend tap, a new day) show at once", () => {
    let s = heldLook.start("trout key", "trout");
    s = heldLook.asked(s, "trout key, closed only", "trout");
    expect(s.shown).toBe("trout key, closed only");
  });
});

describe("the store tells only its readers, and only on the map's word (T566)", () => {
  it("asking a new look notifies nobody; its key is already shown; the map's word on it does, once", () => {
    const st = new HeldLookStore<string>();
    let told = 0;
    st.subscribe(() => { told++; });
    st.ask("trout key", "trout");
    st.ask("salmon key", "salmon");
    expect([st.get().shown, st.get().drawn === st.get().want, told]).toEqual(["salmon key", false, 0]);
    st.drawn("salmon");
    st.drawn("salmon");
    expect([st.get().shown, st.get().drawn === st.get().want, told]).toEqual(["salmon key", true, 1]);
  });

  it("a render asking for the same thing keeps the same snapshot (no re-render loop)", () => {
    const st = new HeldLookStore<string>();
    st.ask("trout key", "trout");
    const a = st.get();
    st.ask("trout key", "trout");
    expect(st.get()).toBe(a);
  });
});

describe("Info -> Spots -> Conditions draws Conditions' key first (T1369)", () => {
  const info = { tab: "runs" }, cond = { tab: "conditions" }, spots = { tab: "spots" };
  function walk(): HeldLookStore<{ tab: string }> {
    const st = new HeldLookStore<{ tab: string }>();
    st.ask(info, "info"); st.drawn("info");                 // the Info map is drawn
    st.ask(spots, "spots", false);                          // the Spots tab: no map on screen
    return st;
  }
  it("the first render back on the Conditions map holds Conditions, not the Info key the map had before", () => {
    const st = walk();
    st.ask(cond, "conditions");
    expect(st.get().shown).toEqual(cond);
  });
  it("an Info -> Conditions press (the map stays up) shows Conditions' key at once; the button waits for the map", () => {
    const st = new HeldLookStore<{ tab: string }>();
    st.ask(info, "info"); st.drawn("info"); st.ask(cond, "conditions");
    expect([st.get().shown, st.get().drawn === st.get().want]).toEqual([cond, false]);
    st.drawn("conditions"); expect(st.get().shown).toEqual(cond);
  });
});
