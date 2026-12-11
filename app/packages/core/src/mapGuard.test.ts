import { describe, expect, it } from "vitest";
import { GUARD_OPEN, MAP_GUARD_WORDS, heldWords, mapGuardView, parseGuardAnswer } from "./mapGuard";

describe("(T1386) the Mapbox usage guard's steps", () => {
  const view = (step: 0 | 1 | 2 | 3, admitted: boolean) => mapGuardView({ step, admitted });
  it("no answer changes nothing: a worker that is down never switches a map off", () => {
    expect(mapGuardView(null)).toBe(GUARD_OPEN);
    expect(GUARD_OPEN).toEqual({ map: true, held: null, satellite: true, saves: true });
  });
  it("step 0 everything on; step 1 satellite and offline saves off, the map stays", () => {
    expect(view(0, true)).toEqual(GUARD_OPEN);
    expect(view(1, true)).toEqual({ map: true, held: null, satellite: false, saves: false });
    expect(view(1, false).map).toBe(true);
  });
  it("step 2: an install the worker knew keeps its map, a new one gets none", () => {
    expect(view(2, true)).toEqual({ map: true, held: null, satellite: false, saves: false });
    expect(view(2, false)).toEqual({ map: false, held: "closed", satellite: false, saves: false });
  });
  it("step 3: every phone map is paused, known or not", () => {
    for (const admitted of [true, false]) expect(view(3, admitted)).toEqual({ map: false, held: "paused", satellite: false, saves: false });
  });
  it("reads the worker's answer, and nothing else", () => {
    expect(parseGuardAnswer({ ok: true, step: 2, admitted: false }, 5)).toEqual({ step: 2, admitted: false, at: 5 });
    for (const bad of [null, {}, { ok: false, step: 1, admitted: true }, { ok: true, step: 4, admitted: true }, { ok: true, step: 1 }, "x"]) expect(parseGuardAnswer(bad, 1)).toBeNull();
  });
  it("the placeholder's words, whole", () => {
    expect(heldWords("paused")).toEqual({ title: "Map is paused", body: "The map is off for now. Rules, lists and water pages still work." });
    expect(heldWords("closed")).toEqual({ title: "Map is not open", body: "The map is not open for new installs now. Rules, lists and water pages still work." });
    expect(MAP_GUARD_WORDS.satelliteOff).toBe("Satellite is off for now.");
    expect(MAP_GUARD_WORDS.savesOff).toBe("Saving satellite for offline use is off for now.");
  });
});
