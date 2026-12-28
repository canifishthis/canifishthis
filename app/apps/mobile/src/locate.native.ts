/**
 * Where the phone is, for the Spots menu's "At my location" (owner 2026-10-21; T74 adds the module): expo-location,
 * foreground only (deps.md).
 *
 * NEVER ASKS SILENTLY, as on the web (`locate.web.ts`). `permission()` reads the current grant, which raises no prompt:
 * granted → offered; not yet asked (or asked and the system will ask again) → offered with "Asks for your location
 * first", and the system prompt comes from the reader's own tap through `here()`; refused for good, or location
 * services off → not offered.
 */
import * as Location from "expo-location";
import { AppState } from "react-native";
import { duringExternalFlow, environmentError, isLocationSettingsOff } from "@app/core";
import type { Locate, LocatePermission } from "@app/ui";

/** (T1093) the phone's Location is off: marked the environment's where it is thrown (shown by the callers' own line, never reported) */
const deviceOff = (e: unknown): unknown => isLocationSettingsOff(e) ? environmentError(e instanceof Error ? e : new Error(String(e))) : e;

export const locate: Locate | null = {
  permission: async (): Promise<LocatePermission> => {
    try {
      const p = await Location.getForegroundPermissionsAsync();
      if (p.granted) return "granted";
      return p.canAskAgain ? "prompt" : "denied";
    } catch {
      return "unavailable";
    }
  },
  here: async (o) => {
    // (T1330 review) the permission dialog is the phone's own flow: its return is not a return from the background
    const p = await duringExternalFlow(() => Location.requestForegroundPermissionsAsync());
    // (T368) a refusal is the environment's: shown (the rail's line), never reported
    if (!p.granted) throw environmentError(new Error("location permission refused"));
    // (T1093) Location switched off or on "device only": the system's own "turn on location" prompt comes FIRST (Android; the
    // call does nothing on iPhone and where the provider is already on). Only if the reader declines does the caller show its note.
    // OPT-IN (`ask`): the open's centring and the distance read never ask; their refusal stays the environment's.
    if (o?.ask) await duringExternalFlow(() => Location.enableNetworkProviderAsync())
      .catch((e: unknown) => { throw environmentError(e instanceof Error ? e : new Error(String(e))); });
    // (T1813) Android's position calls raise the same question by themselves unless told not to: the app's open and the add page's distance
    // read asked each time while Location was off. Only the line above asks, on a press that needs the place.
    // a recent fix is good enough to pin a spot by (as the web's maximumAge 60 s); otherwise a fresh one
    const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 100 }).catch((e: unknown) => { throw deviceOff(e); });
    // (T1163) no fix (services off, no signal, timed out) is the environment's, as the web half's: shown, never reported
    const fix = last ?? await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false })
      .catch((e: unknown) => { throw environmentError(e instanceof Error ? e : new Error(String(e))); });
    return { lat: fix.coords.latitude, lon: fix.coords.longitude, accuracy: fix.coords.accuracy ?? undefined };
  },
  // (T303) following: only after the reader's tap has been allowed (`here()`), foreground only — the updates stop while
  // the app is in the background and start again when it comes back; the returned function stops them for good
  watch: (on, failed) => {
    let sub: Location.LocationSubscription | null = null;
    let stopped = false;
    /** counts each start and pause: a subscription that arrives after a later pause or start is removed at once */
    let gen = 0;
    const pause = () => { gen += 1; sub?.remove(); sub = null; };
    const start = () => {
      if (stopped) return;
      pause();
      const mine = gen;
      Location.watchPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false, timeInterval: 2_000, distanceInterval: 2 },
        (p) => { if (mine === gen) on({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy ?? undefined }); },
        (reason) => { if (mine === gen) failed(deviceOff(new Error(reason))); })
        .then((s) => { if (mine === gen) sub = s; else s.remove(); }, (e) => { if (mine === gen) failed(deviceOff(e)); });
    };
    const app = AppState.addEventListener("change", (st) => { if (st === "active") start(); else if (st === "background") pause(); });
    start();
    return () => { stopped = true; pause(); app.remove(); };
  },
};
