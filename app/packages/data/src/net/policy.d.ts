/**
 * (T254) THE BAD-CONNECTION POLICY, pure: whether the app is in LOW-BANDWIDTH mode, what is fetched first in it, and how
 * long a fetch may take before it is given up and tried again. Owner 2026-10-29: "make the app work well on BAD
 * connections (rural BC, 1–2 bars, flaky) … use a different loading strategy when the connection is poor".
 *
 *   MODE        the reader's Data setting (More → Data: Automatic / On / Off) decides first. Automatic is low when the
 *               reader asked the system to save data, when the app's own meter (bytes per second over its real fetches,
 *               `meter.ts`) is below `LOW_BPS`, or — nothing measured yet — when the platform says the link is slow
 *               (the browser's `effectiveType` / `downlink` / `rtt`, a phone's NetInfo cellular generation). A measured
 *               rate beats what the platform says: Chrome reports "4g" on a throttled link. Low is left only above
 *               `HIGH_BPS` (hysteresis: a link near the line does not flip the app back and forth).
 *   ORDER       in low mode a fetch waits for the ones before it (`gate.ts`): the ANSWER (the files a tapped water's
 *               regulations are built from) first, then the EXTRAS a page adds (salmon, the gentle access note, bait &
 *               fly, the map's modes, Conditions' history), then anything fetched AHEAD of need (prefetch). Off low, all
 *               run at once, as before.
 *   TIMEOUTS    per size (`timeoutsFor`): a first byte within `FIRST_BYTE_MS`, never `STALL_MS` without a byte, and the
 *               whole file within a time that assumes no worse than `FLOOR_BPS`. A download that is MOVING is never cut;
 *               a stalled one is, and tried again (`backoffMs`) — from where it stopped when the server allows it.
 */
import type { DataSetting, LowWhy } from "@app/core";
import type { FileName } from "../release/loader";
/** The reader's Data setting (More → Data: the app decides, always low, or never low) and why the app is low: core's. */
export type { DataSetting, LowWhy } from "@app/core";
export declare const DATA_SETTINGS: readonly DataSetting[];
/** What the platform and the app's own meter say about the link now. Every field may be unknown (null). */
export interface NetHints {
    online: boolean;
    /** the reader asked the system to save data (`navigator.connection.saveData`; Android's Data Saver) */
    saveData: boolean;
    /** the browser's `navigator.connection.effectiveType` ("slow-2g" | "2g" | "3g" | "4g") */
    effectiveType: string | null;
    /** the browser's `navigator.connection.downlink`, Mbit/s */
    downlinkMbps: number | null;
    /** the browser's `navigator.connection.rtt`, ms */
    rttMs: number | null;
    /** a phone's NetInfo `details.cellularGeneration` ("2g" | "3g" | "4g" | "5g") on cellular; null on Wi-Fi / unknown */
    cellularGeneration: string | null;
    /** the app's own measured rate over its real fetches, bytes per second (`meter.ts`); null: nothing measured yet */
    measuredBps: number | null;
}
export declare const NO_HINTS: NetHints;
/** Below this measured rate the app goes low: 1 Mbit/s (the owner's "1–2 bars"; Slow 3G is 0.4). */
export declare const LOW_BPS = 125000;
/** Above this measured rate a low app goes back: 2 Mbit/s. Between the two it stays as it was. */
export declare const HIGH_BPS = 250000;
/** A round trip this long is a poor link whatever its rate (a satellite hop, a far tower). */
export declare const SLOW_RTT_MS = 900;
export interface NetMode {
    /** load the minimum for the visible answer first (the ORDER above), skip prefetch, offer large files */
    readonly low: boolean;
    /** why it is low; null when it is not */
    readonly why: LowWhy | null;
    /** the device says it is offline: nothing new can be fetched; what is held is shown */
    readonly offline: boolean;
}
/**
 * THE DECISION. `wasLow`: the mode a moment ago (hysteresis on the measured rate). Offline is said beside the mode, not
 * as a mode: an offline app shows what it holds, and the mode it comes back to is decided again when it is online.
 */
export declare function netMode(setting: DataSetting, h: NetHints, wasLow?: boolean): NetMode;
/** 0 the answer, 1 an extra the page adds, 2 ahead of need (prefetch). Lower goes first in low mode. */
export type FetchPriority = 0 | 1 | 2;
export declare const PRIORITY: {
    readonly answer: 0;
    readonly extra: 1;
    readonly ahead: 2;
};
/**
 * The release files a Regulations page is BUILT from (the store, the water, the region's rules, an unnamed reach's
 * key and its "Tributary of …"), and paint, which every map and every page's no-access banner reads. Everything else
 * the web fetches on its own is an extra: it adds to an answer already on screen.
 */
export declare function isAnswerFile(name: FileName): boolean;
/** A release file's place in the order when the page asks for it (prefetch is `PRIORITY.ahead`, whatever the file). */
export declare const priorityOf: (name: FileName) => FetchPriority;
/**
 * THE DEFERRAL ORDER, as one list (the tests read it; the gate implements it): what a tap on a water fetches, in the
 * order a low-bandwidth app lets it through.
 */
export declare const DEFERRAL_ORDER: readonly {
    readonly what: string;
    readonly priority: FetchPriority;
}[];
/** A request with no response this long is dead (a far tower can take 3 s per round trip; DNS + TLS + request ≈ 4). */
export declare const FIRST_BYTE_MS = 20000;
/** A body with no new byte this long is stalled: cut it and try again (resuming where the server allows). */
export declare const STALL_MS = 20000;
/** The slowest link the whole-file limit allows for: 32 kbit/s (well under the 2G-ish profile's 100). */
export declare const FLOOR_BPS = 4000;
/** Tries per file (the first and three more). */
export declare const MAX_ATTEMPTS = 4;
export interface Timeouts {
    readonly firstByteMs: number;
    readonly stallMs: number;
    readonly totalMs: number;
}
/** The limits for a file of about `bytes` on the wire (unknown: a small file's). */
export declare function timeoutsFor(bytes: number | null): Timeouts;
/** The wait before try `attempt` (2, 3, …): 1 s, 2 s, 4 s … to 15 s, ± 20 % (`rand` in [0, 1)). */
export declare function backoffMs(attempt: number, rand?: () => number): number;
/** Seconds a download of `bytes` takes at `bps` (null: unknown rate). */
export declare const etaSeconds: (bytes: number, bps: number | null) => number | null;
