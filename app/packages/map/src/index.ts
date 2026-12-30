/**
 * @app/map — the ONE place that knows maplibre-gl and the phone's Mapbox engine differ.
 *
 * The app never imports either directly. It renders <Map/> from here, and this
 * package picks the adapter. Both adapters consume the SAME generated style JSON,
 * so a layer change is one regenerated artifact rather than two edited component
 * trees — the main lever on "we will change how layers are shown".
 *
 * Keep this surface small: camera, tap, feature-state highlight. Everything the
 * style spec can express belongs in the style, not here.
 */
export { Map } from "./Map";
/** (T1386) the owner's Mapbox usage switch, as the map and the screens around it read it (provided by apps/mobile) */
export { MapGuardContext, useMapGuard, type MapGuardState } from "./guard";
export { MapDepthUnitContext } from "./depth-unit";
export type { MapProps, Camera, MapSpots, MapStretch } from "./map-props";
export type { Channel } from "./colouring";
export { type TileEndpoints } from "./endpoints";
export { runtimeStyle } from "./runtime-style";
export { baseAdapter, type MapHandle } from "./contract";
/** The catalogue a Layers menu is built from. Groups and views come from the generated
 *  style, never from a hand-written list in a component — that is how the two apps end up
 *  offering different layers. */
//  (T282) the colours a legend reads without the map (salmon, gear, runs, temperature), the layer switches and the
//  imagery endpoints are @app/map/colours' alone
export { STYLE_META, FIELD_HANDOVER_Z, resolveTheme, shadeHex, waterStatusColour, tidalColours, notFishingColours } from "./style";
/** The one palette, read: a token's colour, its alpha, and MapLibre's controls from it. */
export { colour } from "./chrome";
export type { MapScan } from "./scan";
/** The route overlay (owner 2026-10-21): routes copied out of the tiles, pins, and their words' slots. */
export { type TraceProp } from "./trace-overlay";
export { pressSpot } from "./spots";
export { requestMapZoom } from "./zoom-request";
export { MapLayerContext } from "./map-layer";
export { MapLab } from "./MapLab";
export { LAB_ON } from "./lab";
export { PHONE_ZOOM, creditsRowHeight, footRow, mapChrome, scaleAt, scaleFoot, smallKeyBottom, GEOMETRY as MAP_GEOMETRY } from "./chrome";
