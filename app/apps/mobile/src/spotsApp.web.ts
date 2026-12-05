/**
 * (T1423) The shipped web keeps no spots (they live in the phone app; the Shell draws the "Get the app" notice): nothing is
 * opened or read, and no spot code is imported. The phone twin is `spotsApp.native.ts`; `tools/spots-off-web.test.ts`
 * fails if spot code reaches the web graph from App.tsx.
 */
import type { SpotsAppDeps, SpotsApp } from "./spotsApp";

const NONE: SpotsApp = { spots: [], photos: undefined, refreshing: false, spotsError: null };

export function useSpotsApp(_deps: SpotsAppDeps): SpotsApp {
  return NONE;
}
