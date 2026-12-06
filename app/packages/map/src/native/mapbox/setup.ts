/**
 * (T1155) THE MAPS SDK, SET UP ONCE when the phone's map module loads (imported first by `../PhoneMap.tsx`): telemetry OFF from
 * the first launch, on every start. On iOS the SDK reads the `MGLMapboxMetricsEnabled` user default this writes; on
 * Android it sets the SDK's telemetry state (T1155's token plan). The map-load event Mapbox bills monthly users by is not
 * telemetry and is sent regardless.
 * The token is NOT set here: the build writes it into the native project (`apps/mobile/plugins/with-mapbox-trial.js`),
 * where the SDK reads it itself before any JavaScript runs. (rnmapbox's Android `setTelemetryEnabled` builds a
 * throwaway MapView, which needs the token already there.)
 */
import { setTelemetryEnabled } from "@rnmapbox/maps";

setTelemetryEnabled(false);
