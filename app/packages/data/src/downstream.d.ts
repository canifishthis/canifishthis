/**
 * (T53) Where an unnamed reach flows: the first NAMED water down its flow pointers. Geography only — the Regulations
 * header's "Tributary of …" line (core `downstreamLabel` words it); no regulation is read from it.
 */
import type { ItemId, WaterSource, SectionId } from "./index";
/** How many sections down an unnamed reach's flow pointers are walked looking for a named water. */
export declare const DOWNSTREAM_WALK = 50;
/**
 * Down `section`'s flow pointers (`traceToGauge`: the bundle's `section_down`), past unnamed sections, to the first
 * section that belongs to a water (`waterFor`). Null when the pointers end (they exist only inside a gauge's watershed)
 * or nothing named lies within `bound` sections. The tapped section itself is never asked.
 */
export declare function downstreamWater(source: Pick<WaterSource, "traceToGauge" | "waterFor">, section: SectionId, bound?: number): Promise<{
    item: ItemId;
    name: string;
    kind: string;
} | null>;
