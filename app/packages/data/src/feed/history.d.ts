import type { StationFile } from "./http";
export type ObsRow = readonly [string, number | null, number | null];
/** What the publisher writes beside the index each run (`obs.json`): every station's newest rows. */
export interface ObsFile {
    fetchedAt: string;
    stations: Record<string, readonly ObsRow[]>;
}
/**
 * Where the week is kept, as whole text. A phone's file is read at once (`read`). (T633 item 6) A store that can only be
 * read later (the web's IndexedDB) has `load` instead: what it holds, asked ONCE; the history starts empty, takes the
 * kept week in when it arrives (`GaugeHistory.ready`) and writes nothing before then.
 */
export interface HistoryText {
    read(): string | null;
    write(text: string): void;
    load?(): Promise<string | null>;
}
/** How long a row is kept: a week, and a day of slack so "the last 7 days" is always whole. */
export declare const KEEP_MS: number;
/** How many whole station files are kept (the most recently viewed). */
export declare const FILES = 24;
export interface GaugeHistory {
    /** A station file read from the network: its rows join the week, the file is kept (the most recent `FILES`). */
    noteFile(station: string, file: StationFile): void;
    /** The feed-wide newest rows (`obs.json`): every station's week grows. */
    noteObs(obs: ObsFile): void;
    /** What offline answers for a station: the kept file with the week's rows, or a file of rows alone; null: nothing. */
    file(station: string): StationFile | null;
    /** The feed index read online (or offered by the update service): kept, so an estimate is answered offline too. */
    noteIndex(index: unknown): void;
    /** The kept index, or null. */
    index(): unknown;
    /** Write anything waiting now (tests; the app writes a moment after the last change). */
    flush(): void;
    /**
     * (T633 item 6) The kept week is in: at once over a store read at once (a phone's file), after its one `load` over a
     * store read later (the web's). Whoever answers FROM the kept week waits for this, so a page opened offline never
     * reads "nothing kept" a moment before the week arrives.
     */
    ready(): Promise<void>;
}
export declare function gaugeHistory(store: HistoryText | null, o?: {
    now?: () => number;
    writeAfterMs?: number;
}): GaugeHistory;
/**
 * The kept daily means, and after the last of them each WHOLE day the kept rows cover (the mean of its rows, in the
 * feed's own day): the year chart of a station never opened, or opened days ago, still reaches the last full day. The
 * last day the rows reach is not over in them, so it is never made a mean.
 */
export declare function withDays(daily: readonly (readonly [string, number | null, number | null, ...unknown[]])[], recent: readonly ObsRow[]): [string, number | null, number | null][];
