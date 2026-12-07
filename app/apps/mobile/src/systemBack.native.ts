/**
 * Android's system back — the button and the edge gesture both arrive as `hardwareBackPress` — calls the one back
 * (G1). Returning false at the browse root hands the press back to Android, which leaves the app as usual. iOS has no
 * system back; its left-edge swipe is `@app/ui-native` `<EdgeBack>`.
 */
import { BackHandler } from "react-native";
import type { ReleaseLoader } from "@app/data/release";
import type { RegsStore } from "@app/data/regs";
import type { Camera } from "@app/map";
import type { AddressState, Route, SystemBack } from "@app/ui";

export const systemBack: SystemBack = (back) => {
  const sub = BackHandler.addEventListener("hardwareBackPress", () => back());
  return { sync: () => {}, dispose: () => sub.remove() };
};

/** (T221) No address bar on a phone: the route has nothing to follow. */
export function routeUrl(_r: Route): void {}

/** (T369) No address bar: the day and horizon have nowhere to go (the app's own hold keeps them). */
export function routeAddress(_a: AddressState): void {}

/** (T369) No address bar: no place to make. */
export function routeLinks(_open: (() => Promise<RegsStore>) | null, _loader: ReleaseLoader | null): void {}

/** (T1264) No address bar: the map's camera has nowhere to go. */
export function routeCamera(_c: Camera): void {}
