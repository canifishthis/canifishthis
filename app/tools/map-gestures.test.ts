import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";

/** The web map as built: the map is made in `web/useMapInstance.ts` (T62 split Map.web.tsx by concern). */
const MADE = new URL("../packages/map/src/web/useMapInstance.ts", import.meta.url);

/**
 * G1: the web map is CONSTRUCTED with the one gesture policy (`@app/map` maplibreGestures, from `@app/core`
 * MAP_GESTURES). The options themselves are tested beside them; this holds that they are applied, which no unit test
 * of the options can see. In tools/ because it reads source off disk (see no-per-frame-animation.test.ts).
 */
describe("the web map applies the gesture policy", () => {
  it("spreads the options into the constructor and turns pinch-rotation off after it", () => {
    const src = readFileSync(MADE, "utf8");
    const ctor = src.slice(src.indexOf("new maplibregl.Map({"), src.indexOf("});", src.indexOf("new maplibregl.Map({")));
    expect([ctor.includes("...maplibreGestures(),"),
            src.includes("if (!touchRotation()) m.touchZoomRotate.disableRotation();")]).toEqual([true, true]);
  });
  it("turns keyboard rotation off and shows the compass only where the map may turn", () => {
    const src = readFileSync(MADE, "utf8");
    expect([src.includes("if (!keyboardRotation()) m.keyboard.disableRotation();"),
            /showCompass: compassShown\(\)/.test(src), /showCompass: true/.test(src)]).toEqual([true, true, false]);
  });
});

/**
 * N2: the NATIVE map is mounted with the same policy (`mapboxMapGestures()`, onto the Mapbox `MapView`, T1433) and
 * colours sections by feature-state on the tiles' MVT id, through the handle both maps share. The behaviour is proved
 * against a recording binding in `packages/map/src/adapter-contract.render.test.tsx`; this holds the wiring in the file
 * that ships, so a later edit cannot quietly route around it.
 */
describe("the native map applies the gesture policy and feature-state by id", () => {
  // (T1433) the phone map: its shell (`native/PhoneMap.tsx`) and the hooks and parts beside it, tests aside
  const NATIVE = new URL("../packages/map/src/native/", import.meta.url);
  const src = readdirSync(NATIVE).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)).sort()
    .map((f) => readFileSync(new URL(f, NATIVE), "utf8")).join("\n");
  // (T1154) the map element and its children are the engine's tree (`native/mapbox/View.tsx`); the shell decides
  const view = readFileSync(new URL("../packages/map/src/native/mapbox/View.tsx", import.meta.url), "utf8");
  const mapEl = view.slice(view.indexOf("<MapView"), view.indexOf("</MapView>"));
  it("hands the policy to the map element (no switch set beside it), and says the tap slop is the Maps SDK's own", () => {
    expect([view.includes("const GESTURES = mapboxMapGestures();"),
            mapEl.includes("gestureSettings={GESTURES.gestureSettings}"),
            mapEl.includes("compassEnabled={GESTURES.compassEnabled}"),
            /(rotateEnabled|pitchEnabled|compassEnabled)=\{(true|false)\}/.test(mapEl),
            src.includes("The 8 px TAP SLOP is the Maps SDK's own here")]).toEqual([true, true, true, false, true]);
  });
  it("sets feature-state on the atlas source by { id, sourceLayer }, through the contract's native renderer", () => {
    const adapter = readFileSync(new URL("../packages/map/src/native/renderer.ts", import.meta.url), "utf8");
    expect([src.includes("nativeRenderer({"),
            src.includes("renderer.states("),
            adapter.includes("stateHandle(sink, lit)"),
            // (T1446) to the feature's tile KEY (`featureOfSection`), never the handle itself
            adapter.includes("src.setFeatureState({ id: f, sourceLayer: t.sourceLayer }, s)"),
            // (T345) a key is unset by a WRITE, never by a per-feature removeFeatureState (Native drops all but
            // the first removal per source-layer in a frame); (T826) of `unsetValue(key)`: false for a highlight key, as
            // iOS's bridge drops a null-valued key
            adapter.includes("src.setFeatureState({ id: f, sourceLayer: t.sourceLayer }, { [key]: unsetValue(key) })")
              && !adapter.includes("src.removeFeatureState("),
            // only where a phone has an id: the section source-layers (MVT ids); area values go into the style
            adapter.includes("SECTION_SOURCE_LAYERS.includes(t.sourceLayer)"),
            src.includes("areaLayer(layerId) ? area : sec"),
            // (T876) the atlas source element now holds the adopted label layers: the same source by id, the same ref
            /<VectorSource id="atlas" existing>/.test(view),
            src.includes("nativeStyle({")]).toEqual([true, true, true, true, true, true, true, true, true]);
  });
  it("draws the web's metric scale bar, not the binding's", () => {
    expect([mapEl.includes("scaleBarEnabled={false}"), src.includes("metricScale(")]).toEqual([true, true]);
  });
});
