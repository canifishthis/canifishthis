/**
 * (T1155) THE MAPS SDK, SET UP ONCE before any map mounts (imported first by `index.ts`, so it runs when the phone's
 * map module loads):
 *   - the trial's public token, which Metro inlined from the build's environment (`apps/mobile/map-engine.js`
 *     `mapboxToken`: the environment, else `~/.canifishthis/mapbox-token`; a build without one is never made);
 *   - telemetry OFF from the first launch, on every start: on iOS the SDK reads the `MGLMapboxMetricsEnabled` user
 *     default this writes; on Android it sets the SDK's telemetry state (T1155's token plan). The map-load event Mapbox
 *     bills monthly users by is not telemetry and is sent regardless.
 * A missing token (a bundle made outside the build's config) is reported, and no map is mounted (`tokenSet`).
 */
import { setAccessToken, setTelemetryEnabled } from "@rnmapbox/maps";
import { reportFailure } from "@app/core";

const token = process.env.EXPO_PUBLIC_MAPBOX_TOKEN;
setTelemetryEnabled(false);
/**
 * Whether the SDK holds the token yet. rnmapbox's Android `setAccessToken` only POSTS the work to the UI thread, so a map
 * created in the same start can be inflated first and the SDK throws (MapboxConfigurationException: the first Mapbox
 * test-bed APK, 2026-12-03): `View.tsx` mounts no map until this is true. It stays false when the token cannot be set.
 */
let tokenIsSet = false;
/** Resolves once the SDK holds the token; never resolves if it cannot (the failure is reported). */
export const tokenSet: Promise<void> = token
  ? setAccessToken(token).then(() => { tokenIsSet = true; }, (e: unknown) => { reportFailure(e); return new Promise<void>(() => {}); })
  : (reportFailure(new Error("map: this Mapbox build carries no EXPO_PUBLIC_MAPBOX_TOKEN (apps/mobile/map-engine.js, T1155)")),
     new Promise<void>(() => {}));
export const tokenReady = () => tokenIsSet;
