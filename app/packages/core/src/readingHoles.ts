/**
 * WHERE A LINE OF READINGS BREAKS: the hours nobody measured are left empty, never bridged (T1684 on the app's chart, T2003 on
 * the shared picture of a gauge). One rule for both, so the two pictures of one gauge break at the same place.
 */

/** Two daily averages further apart than this have a day between them that nobody measured. */
const DAY_HOLE_MS = 36 * 3_600_000;
/** The shortest hole in the readings that breaks the line, and how many of the station's usual steps it must be. */
const GAP_MS = 3 * 3_600_000, GAP_STEPS = 4;

/**
 * Is there a hole between the values at `i` and `j` (the next one with a value)? `stamps` and `vals` are the series, daily averages
 * before index `from` and the station's own readings from it on. A hole is three hours, or four of the station's own usual steps
 * where it reports less often; between daily averages, a day missing.
 */
export function readingHoles(stamps: readonly number[], vals: readonly (number | null)[], from: number): (i: number, j: number) => boolean {
  const at = stamps.filter((_, i) => i >= from && vals[i] != null);
  const steps = at.slice(1).map((t, i) => t - at[i]!).sort((a, b) => a - b);
  const hole = Math.max(GAP_MS, GAP_STEPS * (steps[Math.floor(steps.length / 2)] ?? 0));
  return (i, j) => stamps[j]! - stamps[i]! > (i >= from ? hole : Math.max(hole, DAY_HOLE_MS));
}
