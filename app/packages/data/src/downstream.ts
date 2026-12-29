/**
 * (T53) Where an unnamed reach flows: the first NAMED water down its flow pointers. Geography only — the Regulations
 * header's "Tributary of …" line (core `downstreamLabel` words it); no regulation is read from it.
 */
import type { ItemId, WaterSource, SectionId } from "./index";

/** How many sections down an unnamed reach's flow pointers are walked looking for a named water. */
export const DOWNSTREAM_WALK = 50;

/**
 * Down `section`'s flow pointers (`traceToGauge`: the bundle's `section_down`), past unnamed sections, to the first
 * section that belongs to a water (`waterFor`). Null when the pointers end (they exist only inside a gauge's watershed)
 * or nothing named lies within `bound` sections. `section`: that section of the named water, the one the reach runs into. The tapped section itself is never asked.
 */
export async function downstreamWater(source: Pick<WaterSource, "traceToGauge" | "waterFor">, section: SectionId,
                                      bound: number = DOWNSTREAM_WALK): Promise<{ item: ItemId; name: string; kind: string; section: SectionId } | null> {
  const path = await source.traceToGauge(section);
  for (const s of path.slice(1, 1 + bound)) {
    const w = await source.waterFor(s);
    if (w) return { ...w, section: s };
  }
  return null;
}

/**
 * (T1782) Every named water `section` runs into, down to and with the first named STREAM: a creek into a named lake is still a
 * tributary of the river the lake drains to (owner 2026-12-27: "lakes shouldnt block tributaries"). Each once, at the
 * section where it is met; [] when nothing named lies below. `bound` counts the unnamed sections only.
 */
export async function downstreamWaters(source: Pick<WaterSource, "traceToGauge" | "waterFor">, section: SectionId,
                                       bound: number = DOWNSTREAM_WALK): Promise<{ item: ItemId; name: string; kind: string; section: SectionId }[]> {
  const out: { item: ItemId; name: string; kind: string; section: SectionId }[] = [];
  let unnamed = 0;
  for (const s of (await source.traceToGauge(section)).slice(1)) {
    const w = await source.waterFor(s);
    if (!w) { if (++unnamed >= bound) break; continue; }
    if (!out.some((x) => x.item === w.item)) out.push({ ...w, section: s });
    if (w.kind === "stream") break;
  }
  return out;
}
