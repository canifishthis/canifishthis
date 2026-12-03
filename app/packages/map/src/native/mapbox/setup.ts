/**
 * (T1155) THE MAPS SDK, SET UP ONCE before any map mounts (imported first by `index.ts`, so it runs when the phone's
 * map module loads):
 *   - the trial's public token, which Metro inlined from the build's environment (`apps/mobile/map-engine.js`
 *     `mapboxToken`: the environment, else `~/.canifishthis/mapbox-token`; a build without one is never made);
 *   - telemetry OFF from the first launch, on every start: on iOS the SDK reads the `MGLMapboxMetricsEnabled` user
 *     default this writes; on Android it sets the SDK's telemetry state (T1155's token plan). The map-load event Mapbox
 *     bills monthly users by is not telemetry and is sent regardless.
 * A missing token (a bundle made outside the build's config) is reported, and the map shows no Mapbox tiles.
 */
import { setAccessToken, setTelemetryEnabled } from "@rnmapbox/maps";
import { reportFailure } from "@app/core";

const token = process.env.EXPO_PUBLIC_MAPBOX_TOKEN;
setTelemetryEnabled(false);
if (token) setAccessToken(token).catch((e: unknown) => reportFailure(e));
else reportFailure(new Error("map: this Mapbox build carries no EXPO_PUBLIC_MAPBOX_TOKEN (apps/mobile/map-engine.js, T1155)"));
