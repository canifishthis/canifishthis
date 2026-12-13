import { now } from "@app/core";
import { openProbe } from "@app/data";

/** (T1545) See `./pickMark.d.ts`. */

/**
 * (T1545) A TIMING MARK for the pick -> card -> offer -> window path, test bed only (on with `EXPO_PUBLIC_PAN_PROBE=1` like the
 * open probe; otherwise a no-op): one `[t1545] <epoch ms> <tag>` line in the JS log, which `t1545-pick` reads (not uiautomator).
 */
export function pickMark(tag: string): void {
  if (openProbe.on()) console.log(`[t1545] ${now()} ${tag}`);
}
