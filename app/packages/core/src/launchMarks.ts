/**
 * (T1119, the owner's pick: look A) THE BOAT LAUNCHES, MARINAS AND PIERS ON THE BROWSE MAP: a mark from zoom 11, its name from zoom 14, drawn
 * only (a tap does nothing). The points are the release's own (`access_points` of the water facts), so they are those beside a water the app
 * has: no point is added here. Pure: which points are marks, and the key's words.
 */
import { ACCESS_ICON, type AccessIcon, type AccessPoint } from "./infoAccess";

export const LAUNCH_MARK_Z = 11;
export const LAUNCH_NAME_Z = 14;

export const LAUNCH_MARK_WORDS = { launch: "Boat launch", dock: "Marina or pier", maybe: "May be private" } as const;

/** The key's rows, in order: the icon the map draws and its words. */
export const LAUNCH_KEY: readonly { readonly id: keyof typeof LAUNCH_MARK_WORDS; readonly icons: readonly AccessIcon[]; readonly maybe: boolean }[] = [
  { id: "launch", icons: [ACCESS_ICON.launch], maybe: false },
  { id: "dock", icons: [ACCESS_ICON.marina], maybe: false },
  { id: "maybe", icons: [ACCESS_ICON.launch], maybe: true },
];

/**
 * The points the map marks: launches, marinas and NAMED piers (owner 2026-11-25: "drop unnamed piers"), never a campground, each place once
 * though two waters list it. Null when the release has none: no marks and no key rows.
 */
export function launchMarks(points: readonly AccessPoint[] | null): readonly AccessPoint[] | null {
  const seen = new Set<string>();
  const out = (points ?? []).filter((p) => {
    if (p.kind === "camp" || (p.kind === "dock" && !p.name)) return false;
    const id = `${p.kind}|${p.lon}|${p.lat}|${p.name ?? ""}`;
    return !seen.has(id) && !!seen.add(id);
  });
  return out.length ? out : null;
}
