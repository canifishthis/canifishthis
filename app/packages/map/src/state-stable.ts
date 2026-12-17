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
 */

/** the key tested; no feature ever carries it */
const KEEP = ["==", ["feature-state", "_keep"], "never"];

const mentionsState = (v: unknown): boolean => JSON.stringify(v ?? null).includes('"feature-state"');
const hold = (v: unknown): unknown => ["case", KEEP, v, v];

/** `next` as it must be written over `prev` (what the property holds now). */
export function keepStateful(prev: unknown, next: unknown): unknown {
  if (!mentionsState(prev) || mentionsState(next) || next === undefined || next === null) return next;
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
