/**
 * jsdom has no `matchMedia`, and react-native-web reads it AT MODULE LOAD to answer
 * `AccessibilityInfo.isReduceMotionEnabled()`. With it missing that call resolves to
 * `true` — so without this file every component under test would render in its
 * reduced-motion state and the animated path would never be exercised.
 *
 * The stub reads a mutable flag through a getter rather than capturing a boolean, because
 * react-native-web holds one MediaQueryList for the life of the module. That lets a test
 * flip `reduceMotion` and have the next query see it.
 */
declare global {
  var reduceMotion: boolean;
  var setReduceMotion: (on: boolean) => void;
}
globalThis.reduceMotion = false;

const listeners = new Set<(e: { matches: boolean }) => void>();

globalThis.matchMedia = ((query: string) => ({
  get matches() {
    return query.includes("prefers-reduced-motion") ? globalThis.reduceMotion : false;
  },
  media: query,
  onchange: null,
  addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => { listeners.add(fn); },
  removeEventListener: (_: string, fn: (e: { matches: boolean }) => void) => { listeners.delete(fn); },
  addListener: (fn: (e: { matches: boolean }) => void) => { listeners.add(fn); },
  removeListener: (fn: (e: { matches: boolean }) => void) => { listeners.delete(fn); },
  dispatchEvent: () => true,
})) as unknown as typeof globalThis.matchMedia;

/**
 * Flip the preference and tell everyone listening, the way a real browser would.
 *
 * Hung on the global rather than exported, because a test importing it would reach out of
 * its own package into tools/ — which is exactly the boundary violation the checker exists
 * to stop. Tests declare the shape locally instead.
 */
globalThis.setReduceMotion = (on: boolean) => {
  globalThis.reduceMotion = on;
  for (const fn of listeners) fn({ matches: on });
};

/**
 * jsdom has no `URL.createObjectURL`, and maplibre-gl calls it AT MODULE LOAD to spin up
 * its worker. Any test that so much as imports `@app/map` dies during collection with
 * "no tests" — which reads like a broken test file rather than a missing browser API.
 *
 * The worker never runs here (nothing mounts a real map under jsdom; see packages/ui-native/RENDER-TESTS.md),
 * so the URL only has to exist.
 */
if (typeof URL.createObjectURL !== "function") {
  URL.createObjectURL = () => "blob:jsdom/00000000-0000-0000-0000-000000000000";
  URL.revokeObjectURL = () => {};
}

/**
 * Metro defines `__DEV__` for every React Native bundle, and react-native-gesture-handler (G1) reads it at module
 * load. False here: what it guards is dev-only warnings, and every other reader treats a missing one as false too.
 */
(globalThis as { __DEV__?: boolean }).__DEV__ ??= false;

/**
 * (T282) The parts the web loads later (`ui-native` part.tsx) are in before a test renders: a render test reads the
 * screen as it stands once its code is here, as a phone does (its parts are asked for at once).
 */
import { beforeAll } from "vitest";
// imported here, after the test file's own imports (a static import would load react-native before a test's setup)
beforeAll(async () => { await (await import("../packages/ui-native/src/part")).preloadParts(); });

/**
 * (T1493 B2) A WAIT ENDS ONLY WHEN REACT HAS FINISHED ITS SCHEDULED WORK. react-native-web hands a Pressable its press
 * handler in a passive effect (`usePressEvents`: `useEffect(() => pressResponder.configure(config))`), so for a moment
 * after a commit the DOM says "enabled" while the press still runs the old config (disabled, no onPress). A `waitFor` that
 * saw the DOM change outside act resolved on Testing Library's `setTimeout(0)` drain, and under load that timer can fire
 * before the Scheduler's task that runs the effects: the next click was dropped. Seen as the "kept Stocked-or-other"
 * (T1189.info-depth) and "(review 7) Download saves the stretch" (useCorridorSave.native) flakes: 2-4 of 56-70 runs, the
 * click on an element whose aria-disabled was already off doing nothing. Every async wait (waitFor, findBy*) now also waits
 * for a Scheduler task of its own at Normal priority: the Scheduler runs tasks by deadline, so it runs after every task of
 * that priority or higher queued before it (the effects' task is Normal), and never waits on ones queued after it (an Idle
 * task starved behind a hook that re-renders for ever, e.g. a `renderHook` handed a new source each render).
 */
beforeAll(async () => {
  const { configure, getConfig } = await import("@testing-library/react");
  const { unstable_scheduleCallback: schedule, unstable_NormalPriority: normal } = await import("scheduler");
  const drained = () => new Promise<void>((done) => { schedule(normal, () => { done(); }); });
  const wrap = getConfig().asyncWrapper;
  configure({ asyncWrapper: async (cb) => { const out = await wrap(cb); await drained(); return out; } });
});
