/**
 * (T723 G5) A ROUGH LOCATION, SAID. With approximate-only location (iOS "Precise: Off", Android "Approximate") the phone
 * hands back a fix that can be kilometres off, and "At my location" pinned a spot there without a word. The bar is the
 * one the phone's own module holds a recent fix to before it will pin a spot by it (`locate.native.ts`:
 * `requiredAccuracy: 100`, metres); a fix reported worse than that gets one sentence on the capture and the reader goes on
 * (never blocked: the pin is theirs to judge, and the map under it is in front of them).
 */
/** Metres: a fix whose reported accuracy is worse than this is "rough". */
export const ROUGH_FIX_M = 100;

/** "about 250 m" under a kilometre (to 10 m), else "about 3.2 km" (one decimal under 10 km, whole above). */
function about(m: number): string {
  if (m < 1000) return `about ${Math.round(m / 10) * 10} m`;
  const km = m / 1000;
  return `about ${km < 10 ? (Math.round(km * 10) / 10).toString() : Math.round(km).toString()} km`;
}

/** Is a fix of this accuracy too rough to stand a pin or a street-scale map on? Not known: no. */
export const isRoughFix = (accuracyM: number | null | undefined): accuracyM is number => accuracyM != null && accuracyM > ROUGH_FIX_M;

/** The sentence for a rough fix, or null when the fix is good (or its accuracy is not known). */
export function roughFixLine(accuracyM: number | null | undefined): string | null {
  if (!isRoughFix(accuracyM)) return null;
  return `Your phone placed you only to ${about(accuracyM)}, so this pin may not be where you are.`;
}

/** (T1957) The same where no pin is placed: My location on the map, whose circle shows how far. */
export function roughPlaceLine(accuracyM: number | null | undefined): string | null {
  return isRoughFix(accuracyM) ? `Your phone placed you only to ${about(accuracyM)}.` : null;
}

/** px: the circle's radius that fits, with a margin, across the narrowest phone (320) */
const CIRCLE_PX = 144;

/** (T1957) The nearest zoom (512 px tiles) at which a rough fix's whole circle is on the screen; null for a good fix. */
export function roughFixZoom(fix: { lat: number; accuracy?: number | null }): number | null {
  if (!isRoughFix(fix.accuracy)) return null;
  return Math.log2((78271.51696 * Math.cos((fix.lat * Math.PI) / 180) * CIRCLE_PX) / fix.accuracy);
}
