import type { Observations } from "../feed/http";
import type { Aged, Reading, WaterSource, StationId } from "../index";
import type { ReleaseLoader } from "./loader";
/** What a source is handed beside its data. */
export interface SourceOptions {
    /** The live feed. Absent means conditions render as "we could not check", never as a number. */
    feed?: {
        now(station: StationId): Promise<Aged<Reading> | null>;
        /** Raw observations, with no envelope — this source supplies the other half. */
        observations?(station: StationId): Promise<Observations | null>;
        /**
         * The stations transmitting right now — membership IS the answer.
         *
         * The release deliberately holds no liveness column: any boolean it baked in would be right the week it was cut
         * and wrong months later. This is the resident index the map already loads to colour its dots, so asking it costs
         * a set lookup.
         *
         * Absent means we could not check. Then nothing is preferred over anything else, which is correct — an unknown
         * must not read as "not transmitting".
         */
        live?(): Promise<ReadonlySet<string> | null>;
    };
}
export declare function makeReleaseSource(loader: ReleaseLoader, opts?: SourceOptions): WaterSource;
