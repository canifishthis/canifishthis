// (T1421, owner 2026-12-06 "A: Shoot from the phones") THE PHONE RAW SHOTS: what store-shots.mjs --phone frames. The test bed's `store-shots`
// scenarios (iOS: scenarios-ios/store-shots.mjs, Android: scenarios/store-shots.mjs) write raw captures of the real Mapbox app into
// <store>/raw-phone/<kind>-<scene>.png and, beside them, frames.json: per capture, where the map's printed credit line sits (fractions
// of the capture's height). Mapbox, and OpenStreetMap ("legible, no tap"), want the logo and the credits printed in every map picture, so a
// composed frame is REFUSED when a part's crop cuts that row off. The pure parts live here so they are tested.
//
// kinds: `ios` = the kept iPhone simulator's 1206x2622 (the App Store's 6.3" size; the 6.9" and 6.5" frames are framed from it: the same
// 0.460 shape as 1320x2868, and the card is drawn narrower than the raw, so it is never enlarged), `and` = the kept Pixel emulator's own 1080x2400 (the 1080x1920 Play frame is framed from it, the card fitted to the frame's height).
export const KIND = { phone: 'and', iphone69: 'ios', iphone63: 'ios', iphone67: 'ios' };
export const RAW_SIZE = { ios: [1206, 2622], and: [1080, 2400] };
/** the raw file's name for a scene: ios-01-map.png */
export const phoneName = (kind, scene) => `${kind}-${scene}.png`;
/** the target's phone kind, or a thrown reason (a target with no phone shot is never framed from the phone by accident) */
/** a scene's frames.json entry (the capture's own record); a picture without one is a stale leftover, never framed */
export const phoneEntry = (meta, kind, scene) => meta?.[phoneName(kind, scene).replace(/\.png$/, '')];
export const kindOf = (raw) => { const k = KIND[raw]; if (!k) throw new Error(`store-shots --phone: raw size ${raw} has no phone kind (${Object.keys(KIND).join(', ')})`); return k; };
/** the crop of a part, from..to fractions of its height: its own `at[kind]`, else `at[raw]` (the web's), else from..to */
export const cropOf = (part, kind) => part.at?.[kind] ?? [part.from, part.to];
/**
 * The problem with one part's crop, or null. `meta` is the capture's frames.json entry: `{ w, h, credits: [y0, y1] | null }`.
 * A capture with a map has `credits`; the crop must hold the whole row, with no cut edge. A capture with `credits: null` is a
 * screen with no map (nothing to keep); a missing entry or a missing `credits` key is refused (never assumed to be a no-map screen).
 */
export function creditsProblem(label, [from, to], meta) {
  if (!meta || !('credits' in meta)) return `${label}: no frames.json entry saying where the credit line is (or that there is no map)`;
  if (meta.credits === null) return null;
  const [y0, y1] = meta.credits;
  if (!(y0 >= 0 && y1 <= 1 && y1 > y0)) return `${label}: the credit row ${y0}..${y1} is not inside the capture`;
  if (y0 < from || y1 > to) return `${label}: the crop ${from}..${to} cuts the Mapbox logo and credit line (they sit at ${y0}..${y1} of the height)`;
  return null;
}
/** every problem of a set of crops (`parts`: [{ label, crop }]) against the frames.json `metas` (same order) */
export const cropProblems = (parts, metas) => parts.map((p, i) => creditsProblem(p.label, p.crop, metas[i])).filter(Boolean);
/** the row's fractions from two node boxes (the credit line and the SDK's logo, px) in a capture `h` px tall, with a margin of `pad` px */
export function creditsBand(boxes, h, pad = 8) {
  const real = boxes.filter(Boolean);
  if (!real.length) return null;
  return [Math.max(0, Math.min(...real.map((b) => b.y0)) - pad) / h, Math.min(h, Math.max(...real.map((b) => b.y1)) + pad) / h].map((v) => Math.round(v * 10000) / 10000);
}
