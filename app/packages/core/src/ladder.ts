/**
 * The zoom ladder — which water is drawn at which zoom, as a number rather than a picture.
 *
 * WHY THE APP NEEDS IT AT ALL. Every water on the map is a tile feature, and tippecanoe
 * already stamped each one with the first zoom it appears at, so the atlas thins itself out
 * as you zoom away with nothing in the app deciding anything. The gauge dots are the one
 * exception: they are a GeoJSON source refreshed every half hour, and a GeoJSON source has
 * no ladder. Left alone every station in the province drew at every zoom, so at z6 a dot for
 * a creek gauge floated over country where its creek had thinned out four zooms earlier — a
 * reading with no water under it, which is precisely the "nearest gauge" mistake this whole
 * subsystem exists to refuse.
 *
 * So a dot appears exactly when the reach it measures appears. Same input (FWA stream
 * magnitude), same stops, and the stops are NOT retyped here from memory: they are generated
 * into `pipeline/deliver/tiles/tile-contract.json` and `app/tools/tile-contract.test.ts` fails if
 * this copy and that one disagree. Drift is a red test rather than a floating dot.
 */

/** (minimum magnitude, first zoom drawn), descending — mirrors `pipeline/deliver/tiles/ladder.py`. */
export const MAGNITUDE_LADDER: readonly (readonly [number, number])[] = [
  [20000, 4], [5000, 5], [1000, 6], [250, 7], [100, 8],
  [50, 9], [20, 10], [10, 11], [5, 12], [0, 13],
];

export const MIN_ZOOM = 4;

/**
 * THE LADDER'S LAST RUNG, z13: the zoom the smallest features are first drawn at (T85). Since T1438 it is one past the atlas's
 * deepest zoom (`ATLAS_MAX_ZOOM`): such a feature is in the z12 tile, marked `lt`, and the style shows it from z13. Every zoom the
 * tiles NAME (a stream polygon's `lz` and a stub's `pz`, `MAGNITUDE_LADDER`'s own rungs) is a ladder zoom, so what compares
 * itself with one steps up to here, not to the atlas's top.
 */
export const LADDER_LAST_ZOOM = MAGNITUDE_LADDER[MAGNITUDE_LADDER.length - 1]![1];

/**
 * THE DEEPEST ZOOM THE ATLAS ARCHIVE THE PIPELINE BUILDS HOLDS. (T1438 review) NOT a number the map's sources or reads
 * use: the atlas source states no `maxzoom` and the corridor reads its archive's header, so the app draws a z13-top
 * archive (before T1438) and a z12-top one alike (`runtime-style.ts`); the last zoom every feature is drawn by, on
 * either, is `LADDER_LAST_ZOOM`. NOT the ladder's bottom
 * rung any more (`MAGNITUDE_LADDER` still ends at z13): the z12 tile is the top pass and holds every feature, and what the
 * ladder puts at z13 is stamped z12 and carries the tile property `lt` (`pipeline/deliver/tiles/layers.py` LATE_ATTR), for
 * the style to hide below z13. Read from the archive's own header and from `pipeline/deliver/tiles/tile-contract.json`;
 * `tools/overzoom.test.ts` holds this to both. z12 since T1438 (owner 2026-12-06: z13 was 256 of the 434 MB of tiles);
 * z13 since T85 (decisions D32, 2026-10-24), when z14 was 58% of the archive. The top tile is cut on the ground grid the
 * z13 one had (`tippe.TOP_DETAIL`), so the camera's overzoom draws it no coarser. AN ARCHIVE BUILT TO z13 STILL SERVES,
 * to its own z13: the source reads the header.
 *
 * There used to be one `MAX_ZOOM` here, used for the ladder, the camera and the fit alike. Those are three different
 * questions, and overzoom (owner 2026-10-21) is exactly where they come apart: the camera goes past the tiles, the
 * tiles do not. So there is no bare MAX_ZOOM any more — every caller names which ceiling it means.
 */
export const ATLAS_MAX_ZOOM = 12;

/**
 * The basemap archive's deepest zoom as the pipeline builds it (`basemap.pmtiles` header; `pipeline/deliver/tiles/basemap.py`
 * MAX_ZOOM); the basemap source, like the atlas's, takes its archive's header (T1438 review). z12 since
 * T1438 (owner 2026-12-06): its z12 tile is rebuilt from the z13 one, every layer, so no road kind and no place name is
 * lost. z13 since T202 (owner 2026-10-27), when z14 was 274 of 629 MB; the z13 roads are rebuilt from the source's z14
 * so every trail and forest-service-road name survives the overzoom. AN ARCHIVE BUILT TO z13 STILL SERVES, to its own
 * z13: the source reads the header.
 */
export const BASEMAP_MAX_ZOOM = 12;

/**
 * HOW FAR THE CAMERA MAY GO — past the tiles (six zooms past the atlas's and the basemap's z12), which
 * MapLibre OVERZOOMS: the deepest tile is drawn magnified
 * (vector geometry re-tessellated, so lines and labels stay sharp; rasters scaled), no tile past a source's own
 * `maxzoom` is ever requested. "Keeps the resolution of the lower zoom", as the owner asked.
 *
 * WHY 18 AND NOT MapLibre's DEFAULT 22. A z14 tile is 4,096 units across and drawn 512 px wide, so one unit is 1/8 px
 * at z14 and 2 px at z18: z18 is the last zoom at which the archive's coordinate grid is still finer than a few
 * pixels (z19 is 4 px steps, z22 32 px). The ground agrees: z18 is about 0.2 m a pixel at 50°N and a phone is ~80 m
 * across — already finer than the Freshwater Atlas's own 1:20,000 source (~10 m), so a closer camera shows nothing a
 * reader can use, only the data's corners. The archive is also simplified at its top zoom (`tippe.py`, 10 units ≈
 * 4 m on the ground): at z18 that is up to 20 px of corner-cutting on a river bend, visible, and the price of going
 * this close without a tile rebuild.
 */
export const CAMERA_MAX_ZOOM = 18;

/**
 * THE CLOSEST A FIT GOES — a searched water, a highlighted section, a town. z14 (the atlas's deepest zoom until T85,
 * kept when the archive moved to z13 so no fit changed; z14 overzooms the z13 tile): a fit frames
 * the subject in its country (z14 is a phone ~2.5 km across), and anything closer is the reader's choice to make with a
 * pinch, not ours to make for a 40 m pond. The web passes it as `fitBounds`'s `maxZoom`; the native binding's
 * `fitBounds` takes no such option, so the box is widened first (`fitAtMost`).
 */
export const FIT_MAX_ZOOM = 14;

/**
 * (T443, owner 2026-11-06) A WATER'S PART IS FRAMED IN ITS COUNTRY, AND A STEP DOES NOT LUNGE. Stepping ▲/▼ along the
 * Fraser moved the camera up to 5 zoom levels at a time (each part framed tight: z9 → z14 → z9), which the owner found
 * disorienting. Every water map: a part is framed no closer than `PART_FIT_MAX_ZOOM`. Zooming out to fit a big part is
 * not bounded: the part must be seen whole.
 *
 * (owner 2026-11-06, on 0.6.6) BUT A PART IS ALWAYS SEEN: the Fraser's smallest part, held at z12, was a dot under
 * overlapping labels. So the cap may never leave a part smaller than half the screen across (`PART_MIN_FILL` levels out
 * from the zoom that frames it), up to `FIT_MAX_ZOOM`.
 *
 * (owner 2026-11-06, on 0.6.7) ONE FRAMING PER PART, whatever the way in: the first open of a water's Map tab framed a
 * part differently from the same part reached by ▲ then ▼. The step's own bound — at most 2 levels in from where the
 * camera was (`STEP_ZOOM_IN`, 7f36eb73a) — made a part's frame depend on the part before it: 61 of the release's 968
 * ▲-then-▼ round trips came back up to a level further out than the first open (r-67b456b5e64b). It is gone: a part's
 * frame is a function of the part and the map's size only (the cap and the floor above, which already keep a step from
 * lunging into a mid-sized part).
 */
export const PART_FIT_MAX_ZOOM = 12;
export const PART_MIN_FILL = 1;

/** (T443) The zoom that frames `b` in a `width` x `height` map with `padding` on every side (512 px world tiles). */
export function fitZoomOf(b: readonly [number, number, number, number], width: number, height: number,
                          padding: number): number {
  const w = Math.max(1, (width || 400) - 2 * padding), h = Math.max(1, (height || 800) - 2 * padding);
  const sx = Math.max(1e-12, (b[2] - b[0]) / 360), sy = Math.max(1e-12, mercY(b[1]) - mercY(b[3]));
  return Math.min(Math.log2(w / (512 * sx)), Math.log2(h / (512 * sy)));
}

/**
 * The closest a fit may land: `FIT_MAX_ZOOM`, or the fit's own `maxZoom` if lower — and with `fitZoom` (the zoom that
 * frames the box, `fitZoomOf`) and a `maxZoom` set, never so far out that the subject is under half the screen
 * (`PART_MIN_FILL`). Both maps widen the box to it (`fitAtMost`). Nothing here reads where the camera is: one subject,
 * one frame (T443).
 */
export function fitZoomLimit(fit: { maxZoom?: number }, fitZoom: number | null = null): number {
  let limit = Math.min(FIT_MAX_ZOOM, fit.maxZoom ?? FIT_MAX_ZOOM);
  if (fit.maxZoom !== undefined && fitZoom !== null && Number.isFinite(fitZoom)) limit = Math.max(limit, fitZoom - PART_MIN_FILL);
  return Math.min(FIT_MAX_ZOOM, limit);
}

/**
 * Where the camera may go. `[[west, south], [east, north]]`, MapLibre's `maxBounds` shape.
 *
 * BOTH OF THESE WERE DEAD until now: the constants existed and the map was constructed
 * without `minZoom`, `maxZoom` or `maxBounds`, so you could zoom out to the whole globe and
 * pan into the Pacific. Neither shows anything — the atlas has no features below z4, and
 * the basemap archive is clipped to British Columbia — so every zoom past the end is a
 * screen the app has no data for, drawn as ragged basemap and bare paper.
 *
 * British Columbia is lon -139.06..-114.05, lat 48.23..60.00. Eight degrees of slack lets
 * a reader see where the province sits without letting them leave it, and keeps the widest
 * possible viewport at MIN_ZOOM (about 19 x 24 degrees on a phone) well inside the mask
 * frame that `pipeline/deliver/tiles/boundary.py` builds at 30 degrees. If either number
 * moves, check the other.
 */
export const CAMERA_BOUNDS: readonly [readonly [number, number],
                                      readonly [number, number]] =
  [[-147.1, 40.2], [-106.1, 68.0]];

/**
 * First zoom a stream of this magnitude is drawn at.
 *
 * A missing magnitude is NOT a small one — it is a station whose node never got a headwater
 * count. It goes to the bottom of the ladder rather than being hidden, because a gauge that
 * exists and is reporting is a fact, and suppressing it entirely would be a stronger claim
 * than we can support.
 */
export function zoomForMagnitude(magnitude: number | null | undefined): number {
  const m = magnitude ?? 0;
  for (const [threshold, zoom] of MAGNITUDE_LADDER) if (m >= threshold) return zoom;
  return LADDER_LAST_ZOOM;
}

/** Web Mercator, normalised to [0, 1] — the space tiles are cut in (and `panelCamera`'s in trace.ts). */
const LAT_LIMIT = 85.05112878;
/** World (0..1, southward) from latitude, and back. */
export const mercY = (lat: number) => {
  const p = (Math.min(LAT_LIMIT, Math.max(-LAT_LIMIT, lat)) * Math.PI) / 180;
  return (1 - Math.log(Math.tan(p) + 1 / Math.cos(p)) / Math.PI) / 2;
};
export const mercLat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

/**
 * `b` widened about its centre, in Mercator, just enough that fitting it into a `width` x `height` map with `padding`
 * on every side lands at `maxZoom` and no closer. Unchanged when it already fits at or below it — MapLibre fits the
 * tighter axis, so one axis wide enough is enough.
 *
 * FOR THE NATIVE MAP, whose `fitBounds` has no `maxZoom`: with the camera allowed to z18 (`CAMERA_MAX_ZOOM`), a fit to
 * a pond would otherwise fill the screen with 40 m of water and nothing around it. An unmeasured map (0 x 0, before
 * layout) is taken as a 400 x 800 phone rather than as a point, which would fit at every zoom.
 */
export function fitAtMost(b: readonly [number, number, number, number], maxZoom: number,
                          width: number, height: number, padding: number): [number, number, number, number] {
  const w = Math.max(1, (width || 400) - 2 * padding), h = Math.max(1, (height || 800) - 2 * padding);
  const world = 512 * 2 ** maxZoom;
  const needX = w / world, needY = h / world;
  const x0 = (b[0] + 180) / 360, x1 = (b[2] + 180) / 360;
  const y0 = mercY(b[3]), y1 = mercY(b[1]);              // y grows southward
  if (x1 - x0 >= needX || y1 - y0 >= needY) return [b[0], b[1], b[2], b[3]];
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return [(cx - needX / 2) * 360 - 180, mercLat(cy + needY / 2),
          (cx + needX / 2) * 360 - 180, mercLat(cy - needY / 2)];
}

/**
 * (T929) THE CAMERA THAT FRAMES `b` in a `width` x `height` map with `padding` on every side, no closer than `maxZoom`:
 * the box's centre in Mercator and the zoom that fits it (`fitZoomOf`, capped) — what `fitBounds(fitAtMost(...))` lands
 * on, worked out here from the size the map was LAID OUT at. The phone sends this instead of the binding's `fitBounds`,
 * which fits to the native view's frame as it is at that instant: on iOS a pick in "Show all parts" grows the map from
 * 48 pt back to its height and the refit (`onLayout`) reached the binding before UIKit applied the new frame, so the
 * part was fitted into 48 pt with its padding clipped (zoom 4 instead of ~10). A centre and a zoom mean the same in any
 * frame.
 */
export function fitCamera(b: readonly [number, number, number, number], maxZoom: number, width: number, height: number,
                          padding: number): { lon: number; lat: number; zoom: number } {
  const cx = ((b[0] + 180) / 360 + (b[2] + 180) / 360) / 2;
  const cy = (mercY(b[3]) + mercY(b[1])) / 2;
  return { lon: cx * 360 - 180, lat: mercLat(cy), zoom: Math.min(maxZoom, fitZoomOf(b, width, height, padding)) };
}

/** (T1362) A box's height over its width as the map draws it (Mercator, so the same at every zoom); a point or a line: 1. */
export function boxAspect(b: readonly [number, number, number, number]): number {
  const dx = (b[2] - b[0]) / 360, dy = mercY(b[1]) - mercY(b[3]);
  return dx > 1e-12 && dy > 1e-12 ? dy / dx : 1;
}

/**
 * (T1362) THE CAMERA THAT FRAMES `b` inside a `width` x `height` map with a room kept clear on each side (the Facts map's
 * name chip above and expand button below, which are not the same size): the zoom that fits the box in what is left (capped
 * at `maxZoom`), and the centre moved so the box sits in the middle of that free area, not of the map.
 */
export function fitCameraIn(b: readonly [number, number, number, number], maxZoom: number, width: number, height: number,
                            room: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number },
                            keep?: number):
    { lon: number; lat: number; zoom: number } {
  const freeW = Math.max(1, width - room.left - room.right), freeH = Math.max(1, height - room.top - room.bottom);
  const fitted = Math.min(maxZoom, fitZoomOf(b, freeW, freeH, 0));
  // (T1506) `keep`: the zoom the map already has; when the box fits the free area at it, only pan (new tiles at a new zoom are the slow part)
  const zoom = keep !== undefined && keep <= fitted && Number.isFinite(keep) ? keep : fitted;
  const perPx = 1 / (512 * 2 ** zoom);
  // the free area's centre is (left - right) / 2 right of and (top - bottom) / 2 below the map's: the camera sits that far the other way
  const cx = ((b[0] + 180) / 360 + (b[2] + 180) / 360) / 2 - ((room.left - room.right) / 2) * perPx;
  const cy = (mercY(b[3]) + mercY(b[1])) / 2 - ((room.top - room.bottom) / 2) * perPx;
  return { lon: cx * 360 - 180, lat: mercLat(cy), zoom };
}

/**
 * (T1735) WHAT STANDS OVER A MAP WHILE A SUBJECT IS FRAMED ON IT: search's field over the top `top` px, and its list over the lowest
 * `sheet` (0 to 1) of what is left. A share, not a height, so a map that changes size is framed again right. (T2031) `left`: a panel at the
 * map's left side covers that many px (a computer's list), from the top to the foot.
 */
export interface MapCover { readonly top: number; readonly sheet: number; readonly left?: number }

/** The room a fit keeps clear on each side of a map `height` px high: `padding`, and what covers its top, foot and left (none: `padding` alone). */
export function coverRoom(cover: MapCover | null | undefined, height: number, padding: number):
    { top: number; right: number; bottom: number; left: number } {
  const top = cover?.top ?? 0, bottom = cover ? Math.max(0, Math.round((height - top) * cover.sheet)) : 0;
  return { top: top + padding, right: padding, bottom: bottom + padding, left: (cover?.left ?? 0) + padding };
}

/** The part of the map's `bounds` a reader sees under a cover: what a fit is measured against (`refineFit`). */
export function uncovered(bounds: readonly [number, number, number, number], cover: MapCover | null | undefined, width: number, height: number):
    [number, number, number, number] {
  const room = coverRoom(cover, height, 0), w = Math.max(1, width), h = Math.max(1, height);
  const y0 = mercY(bounds[3]), perPx = (mercY(bounds[1]) - y0) / h;                 // y grows southward
  return [bounds[0] + (bounds[2] - bounds[0]) * (room.left / w), mercLat(y0 + (h - room.bottom) * perPx), bounds[2], mercLat(y0 + room.top * perPx)];
}
