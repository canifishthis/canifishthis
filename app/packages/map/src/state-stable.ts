/**
 * (T1365, f80d4555 / f529f965 / ecc016c1) A LIVE MAP KEEPS A FEATURE-STATE PAINT AN EXPRESSION IN EVERY MODE.
 *
 * MapLibre's `ProgramConfiguration.updatePaintArrays` asks a tile's binder whether ITS expression is state-dependent, then
 * assigns the layer's CURRENT paint value to it and evaluates it. A colour mode that turns a feature-state paint into a
 * plain constant while a tile built under the old one is still loading (or loaded) leaves `binder.expression` a number or a
 * colour, and the next feature-state write throws `this.expression.evaluate is not a function` (a line layer:
 * `interpolationFactor`). So a write that would take a state-dependent property to one that is not is written as the same
 * value behind a never-true feature-state test: it draws exactly as before, and stays state-dependent. Only the LIVE web map
 * needs it; the phone map is handed a whole style JSON per look, so no binder outlives its paint.
 *
 * (T1681) AND A ZOOM CURVE OVER DATA STAYS ONE. A tile built for a value that reads the zoom AND the feature asks the value
 * it is handed for its zoom steps (`interpolationFactor`), which a plain number or a value with no zoom has not: Satellite
 * back to Map threw there on every switch (the lake fills' fade, the opened streams' gap). So a write that would take such a
 * value to a simpler one is written as a flat curve over the same data test.
 */

/** the key tested; no feature ever carries it */
const KEEP = ["==", ["feature-state", "_keep"], "never"];

const mentionsState = (v: unknown): boolean => JSON.stringify(v ?? null).includes('"feature-state"');
/** (T1681) the same test on the feature's own data, for a value that reads no feature-state */
const KEEP_DATA = ["==", ["get", "_keep"], "never"];
const DATA = new Set(["get", "has", "feature-state", "id", "properties", "geometry-type"]);

/** Whether a paint value reads both the zoom and the feature. */
export function overZoomAndData(v: unknown): boolean {
  let zoom = false, data = false;
  const walk = (x: unknown): void => {
    if (!Array.isArray(x)) return;
    if (x[0] === "zoom") zoom = true;
    if (typeof x[0] === "string" && DATA.has(x[0])) data = true;
    x.forEach(walk);
  };
  walk(v);
  return zoom && data;
}

/** `next` as it must be written over `prev` (what the property holds now). */
export function keepStateful(prev: unknown, next: unknown): unknown {
  if (next === undefined || next === null) return next;
  const state = mentionsState(prev) && !mentionsState(next), curve = overZoomAndData(prev) && !overZoomAndData(next);
  if (!state && !curve) return next;
  const hold = (v: unknown): unknown => ["case", state ? KEEP : KEEP_DATA, v, v];
  if (curve && !JSON.stringify(next).includes('"zoom"')) return ["interpolate", ["linear"], ["zoom"], 0, hold(next), 22, hold(next)];
  if (!Array.isArray(next)) return hold(next);
  // a zoom ramp: the outputs carry the hold, the ramp stays the top-level expression
  if (next[0] === "interpolate" && JSON.stringify(next[2]) === '["zoom"]') {
    const out = [...next];
    for (let i = 4; i < out.length; i += 2) out[i] = hold(out[i]);
    return out;
  }
  if (next[0] === "step" && JSON.stringify(next[1]) === '["zoom"]') {
    const out = [...next];
    out[2] = hold(out[2]);
    for (let i = 4; i < out.length; i += 2) out[i] = hold(out[i]);
    return out;
  }
  // any other expression with no zoom in it
  return JSON.stringify(next).includes('"zoom"') ? next : hold(next);
}
