/**
 * (T1629) whether the water's Map view covers its map until the map's first whole draw (`shell/drawnCover.ts`): the phone yes (a new
 * Mapbox surface is see-through until its first frame, so the kept browse map under the card shows through it), the web no (its canvas
 * is the page's own: nothing under it shows). Not a build switch.
 */
export declare const WATER_MAP_COVER_ON: boolean;
