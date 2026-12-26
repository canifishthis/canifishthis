/**
 * (T282) A PART OF THE APP LOADED LATER: on the web its code is a separate chunk (Metro splits on `import()`), fetched
 * when the part is first drawn or when the browser is idle after the first screen (`preloadParts`), so the first screen
 * arrives first on a slow line (the 4 MB bundle took 43 s on Fast 3G). (T910) The map is the first screen of a start on
 * `/`; a start on a water's page asks for the chunk at once (its Regulations page is a part). On a phone
 * the bundle is one file: the part is asked for at once and is in long before anything draws it.
 *
 * No Suspense: until its code is in the part draws nothing (what an unopened sheet draws anyway), then the component
 * itself — no fallback, no look change. (T910) A SCREEN loaded later (the water's Regulations page) is never an empty
 * box while its code comes: `loading` draws its own loading state (the same one it draws while its data comes), shown
 * only while the code is not in.
 *
 * A PART WHOSE CODE CANNOT LOAD IS SHOWN AND REPORTED (owner: no silent fallbacks): every failed load goes to
 * `reportFailure`, and a part that is wanted draws the error line with "Try again" in its place — never nothing. (Before,
 * a failed chunk was swallowed by `.catch(() => undefined)` and the part stayed blank for the rest of the run.)
 * (T1929, Dawson 2026-12-25 "yes": "Each page gets the swimming fish, as the Rules page has. After 20 seconds comes the line with “Try again”
 * that we already have.") A page's `loading` is handed that line as its `trouble`, when its code failed or has not come for `LATE_MS`, so the
 * water's name, tabs and way back stay on screen.
 */
import { createElement, useEffect, useState, type ComponentType, type ReactNode } from "react";
import { View } from "react-native";
import { NET_WORDS, loadOnce } from "@app/core";
import { reportFailure } from "@app/ui";
import { ErrorState } from "./ErrorState";
import { ASK_AT_ONCE, askPart, startOver } from "./partAsk";
import { LIGHT, SPACE, type Palette } from "./theme";

const all: (() => Promise<boolean>)[] = [];

export { unguarded } from "./unguarded";

/** A page's code that has not come for this long: the line with "Try again" under the fish. */
export const LATE_MS = 20_000;

/** What a page's loading face is handed beside its props: the line with "Try again", or null while there is nothing to say. */
export interface PartWait { readonly trouble: ReactNode | null; /** the code failed: no fish swims for it */ readonly failed: boolean }

/** what a part whose code cannot load draws in its place */
export const PART_FAILED = NET_WORDS.part.code;

/**
 * `when`: whether these props draw anything (a sheet's open state). An always-mounted closed sheet must not fetch its
 * code the moment the Shell mounts — on a water's own page that competes with the files the hand-over waits for.
 * Absent: drawn whenever mounted.
 */
export function part<P extends object>(load: () => Promise<ComponentType<P>>, when?: (props: P) => boolean,
                                       /** (T910) what a wanted part draws until its code is in (absent: nothing) */
                                       loading?: ComponentType<P & PartWait>):
    ((props: P) => ReturnType<typeof createElement> | null) & { preload(): Promise<void> } {
  let C: ComponentType<P> | null = null;
  // a failed load is reported here, once per attempt, and forgotten so the next ask tries again; the rejection still
  // reaches every caller (a drawn part shows it)
  const preload = loadOnce((): Promise<void> => askPart(load).then((c) => {
    // a chunk that hands back nothing (Metro's importAll when the module is still unknown) is a failure
    if (typeof c !== "function" && (typeof c !== "object" || c === null)) throw new Error("a part's code is not in its chunk");
    C = c;
  }), { failed: reportFailure });
  // reported in preload; a wanted part shows it when drawn
  const settle = () => preload().then(() => true, () => false);
  all.push(settle);
  // a phone: one bundle, asked for at once (in by the first render); the web waits to be drawn or idle (partAsk)
  if (ASK_AT_ONCE) void settle();
  function Part(props: P) {
    const [, loaded] = useState(C !== null);
    const [failed, setFailed] = useState(false);
    const [tries, setTries] = useState(0);
    const [late, setLate] = useState(false);
    const wanted = !when || when(props);
    useEffect(() => {
      if (C || !wanted) return;
      let live = true;
      preload().then(() => { if (live) loaded(true); }, () => { if (live) setFailed(true); });
      const t = loading ? setTimeout(() => setLate(true), LATE_MS) : null;
      return () => { live = false; if (t !== null) clearTimeout(t); };
    }, [wanted, tries]);
    if (C) return createElement(C, props);
    if (!wanted) return null;
    const palette = (props as { palette?: Palette }).palette ?? LIGHT;
    // a request that never ends is not asked for beside itself: the web loads the page again (`startOver`)
    const again = () => { if (!failed) startOver(); setFailed(false); setLate(false); setTries((t) => t + 1); };
    const trouble = failed || late ? (
      <View testID="part-failed" style={{ padding: SPACE.s4, gap: SPACE.s2, backgroundColor: palette.card }}>
        <ErrorState palette={palette} size="body" message={PART_FAILED} retryLabel={NET_WORDS.part.retry} retryTestID="part-retry" onRetry={again} />
      </View>
    ) : null;
    return loading ? createElement(loading, { ...props, trouble, failed }) : trouble;
  }
  return Object.assign(Part, { preload });
}

/**
 * (T282) Every part's code, fetched one after another (the web, once the first screen is up and the browser idle). Every
 * part is in the one chunk, so the first failure ends the walk (reported once, not once per part); a part drawn later
 * asks again and shows its own failure.
 */
export async function preloadParts(): Promise<void> {
  for (const f of all.slice()) if (!(await f())) return;
}
