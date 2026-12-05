/**
 * (T1155) THE MAPBOX ENGINE'S LOG, as the style-asset watch reads it (`../styleAssets.ts`, `EngineLog`). MapLibre Native (before T1433)
 * said a sprite, glyph range or source that would not load only in its log (`LogManager`); the Maps SDK says it as an
 * EVENT, `onMapLoadingError` (`{ error, type: style | sprite | source | glyphs | tile, sourceId?, tileId? }`, both
 * platforms), which `View.tsx` hands here (`mapLoadingError`). Each asset kind is put in the words the watch already
 * reads, so the same failure is reported the same way (once per asset a run) whichever engine drew it:
 *   sprite   "Failed to load sprite: <error>"
 *   glyphs   "Failed to load glyph range ? for font stack ?: <error>"  (the event names neither: one report per run)
 *   source   "Failed to load source <sourceId>: <error>"
 * A `style` failure is the map's own (`onFail`, the shell's "map failed to load"), and a `tile` failure is not a style
 * asset: MapLibre Native's (before T1433) log line for one was not read by the watch either (an offline phone's imagery tiles fail by
 * design), so neither is handed on here.
 *
 * Mapbox's own native log (`Logger`, `@rnmapbox/maps`) stays the binding's, printed as it prints it.
 */
import type { EngineLog, NativeLogEvent } from "../styleAssets";

/** What `onMapLoadingError` hands the map (`MapLoadingErrorPayload`, `@rnmapbox/maps`). */
export interface MapLoadingError { error: string; type?: string; sourceId?: string; tileId?: string }

let handler: ((e: NativeLogEvent) => boolean) | null = null;

/** The log the watch installs its one handler on. */
export const engineLog: EngineLog = { onLog: (h) => { handler = h; } };

/** A load error from the map, in the log's words (null: not a style asset's). */
export function assetLine(e: MapLoadingError): NativeLogEvent | null {
  const message = e.type === "sprite" ? `Failed to load sprite: ${e.error}`
    : e.type === "glyphs" ? `Failed to load glyph range ? for font stack ?: ${e.error}`
    : e.type === "source" ? `Failed to load source ${e.sourceId ?? "?"}: ${e.error}`
    : null;
  return message === null ? null : { level: "error", tag: "Mapbox", message };
}

/** The map's `onMapLoadingError`, after the style's own failure has gone to `onFail`. */
export function mapLoadingError(e: MapLoadingError | undefined): void {
  const line = e ? assetLine(e) : null;
  if (line) handler?.(line);
}
