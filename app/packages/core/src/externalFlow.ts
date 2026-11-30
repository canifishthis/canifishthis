/**
 * (T1330 review) THE READER IS IN ONE OF THE PHONE'S OWN FLOWS, not away from the app. A permission dialog, the camera or
 * the photo picker, the share chooser: Android puts the app in the background while each is up and brings it back when
 * it closes — which the app would otherwise read as a return from the background, and restart onto a downloaded update
 * (losing, say, the spot being made). Every caller of such a flow brackets it (`duringExternalFlow`, a counter: flows
 * may overlap); `inExternalFlow()` is true while one is open and for `EXTERNAL_FLOW_GRACE_MS` after the last one ended
 * (the flow's answer and the app's "active" can land in either order). Only the return-from-background restart reads it;
 * "Apply now" always restarts.
 */
import { now } from "./clock";

/** How long after a flow ended its return to the app is still that flow's. */
export const EXTERNAL_FLOW_GRACE_MS = 2000;

let open = 0;
let endedAt = Number.NEGATIVE_INFINITY;

/** Run `f`, one of the phone's own flows, marked open until it settles (a failure is passed on as it is). */
export async function duringExternalFlow<T>(f: () => Promise<T>): Promise<T> {
  open += 1;
  try { return await f(); }
  finally { open -= 1; endedAt = now(); }
}

/** Is a phone's own flow open, or did one end a moment ago? */
export function inExternalFlow(): boolean {
  return open > 0 || now() - endedAt < EXTERNAL_FLOW_GRACE_MS;
}
