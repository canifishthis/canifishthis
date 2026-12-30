/**
 * (T621, G-gate 2) BOTH MAP HALVES HONOUR EVERY `MapProps` KEY, or the key is named here as one platform's by design (or
 * as an open gap), with the reason. A new prop that only one half reads fails this test until it is wired or listed.
 *
 * "Honours" is read from the source: the key is taken out of the props AND used in the body (not renamed to an
 * underscore name, the way a phone accepts `onRegion` and never calls it).
 */
import { describe, expect, it } from "vitest";
import propsSrc from "./map-props.ts?raw";
import webSrc from "./web/WebMap.tsx?raw";
import nativeSrc from "./native/PhoneMap.tsx?raw";

const SOURCES: Record<string, string> = { "./map-props.ts": propsSrc, "./web/WebMap.tsx": webSrc, "./native/PhoneMap.tsx": nativeSrc };
const src = (f: string) => SOURCES[f]!;

/** The keys of `interface MapProps`, at its top level. */
function propKeys(): string[] {
  const t = src("./map-props.ts");
  const body = t.slice(t.indexOf("export interface MapProps"));
  return [...body.matchAll(/^ {2}([a-zA-Z]+)\??[:(<]/gm)].map((m) => m[1]!);
}

/** What a half's `Map` function takes out of its props, and the rest of its body. */
function half(file: string): { params: string; body: string } {
  const t = src(file);
  const end = t.indexOf("}: MapProps)");
  const start = t.lastIndexOf("function ", end);
  return { params: t.slice(start, end), body: t.slice(end) };
}

/** Honoured: destructured under its own name, and read somewhere in the body. */
function honours(h: { params: string; body: string }, key: string): boolean {
  const named = new RegExp(`[({,\\s]${key}(?=\\s*(?:[,=}]|$))`).test(h.params);
  return named && new RegExp(`\\b${key}\\b`).test(h.body);
}

/** Keys the phone does not honour, and why. */
const NATIVE_NOT: Record<string, string> = {
  onRegion: "web only by design: it feeds the web's tile prefetch; a phone holds the release installed",
  onImageryError: "web only by design: the binding has no per-tile error event; a phone learns of unreachable imagery from useImageryReach's probe",
  insetLeft: "web only by design (T856): the desktop's nav rail floats over the web map's left edge; a phone never floats it, so 0",
  insetBottom: "web only since T1497: the credits row stands UNDER the foot line at the map's own foot (`footRow(0, ...)`), so the phone has nothing to lift; the web's CSS reads it for the rail and the scale",
  onWhole: "web only by design (T1825): it takes back an \"asks again\" failure, which the phone's engine never names, so there is nothing to take back",
  zoomButtons: "web only by design (T1212): the phone's browse map never drew + / −; it zooms by pinch and double tap",
  // `trace` is honoured since T831 (T608B G5 closed): its pins, and its lines read from the installed atlas through the
  // app's tile server reader (`serverTiles.ts`).
};
/** Keys the web does not honour, and why. */
const WEB_NOT: Record<string, string> = {
  parked: "phone only (T2149): it saves the phone one bridge call per section on a tab switch; the web writes feature-state in the page",
  creditsWindow: "phone only (T1506): the browse map seen through the Facts window; the web has no such window",
  corridors: "phones only by design (T1411, owner 2026-12-05: \"remove corridors from web\"): the web map never draws one",
  litLine: "phones only by design (T1545): an unnamed reach's own read line, which comes from the corridor read the web never does",
  stretch: "phones only by design (T1411, owner 2026-12-06 pick A \"drag the rings\"): the stretch picker belongs to corridors, which the web never draws",
  spots: "native only by design (T1424, owner 2026-12-05): spot features are phone-only; the web draws no spot (T302 keeps none)",
};

describe("(T621) both map halves honour every MapProps key", () => {
  const keys = propKeys();
  it("reads the keys of the interface", () => {
    expect(keys.length).toBeGreaterThan(40);
    expect(keys).toEqual(expect.arrayContaining(["at", "onPressFeature", "zoomControls", "trace", "pins"]));
  });
  it("the web half honours every key it does not list", () => {
    const h = half("./web/WebMap.tsx");
    expect(keys.filter((k) => !(k in WEB_NOT) && !honours(h, k))).toEqual([]);
  });
  it("the phone half honours every key it does not list", () => {
    const h = half("./native/PhoneMap.tsx");
    expect(keys.filter((k) => !(k in NATIVE_NOT) && !honours(h, k))).toEqual([]);
  });
  it("a listed key is really not honoured (so a fix removes its line here), and every list entry is a key", () => {
    const h = half("./native/PhoneMap.tsx");
    expect(Object.keys(NATIVE_NOT).filter((k) => honours(h, k))).toEqual([]);
    expect([...Object.keys(NATIVE_NOT), ...Object.keys(WEB_NOT)].filter((k) => !keys.includes(k))).toEqual([]);
  });
});
