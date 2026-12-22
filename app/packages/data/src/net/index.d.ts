/**
 * (T254) BAD CONNECTIONS: the policy (mode, order, timeouts), the meter, the gate, the resilient download, and what is
 * downloading now — one `Net` per app, shared by the release source (web), the synopsis download and the screens.
 */
import { type FetchGate } from "./gate";
import { type NetActivity } from "./activity";
import { type NetMeter } from "./meter";
import { type NetMode } from "./policy";
export * from "./policy";
export { createFetchGate, ENGINE_WASM_KEY, type FetchGate } from "./gate";
export { pendingOf, type ActivitySnapshot, type NetActivity } from "./activity";
export { createNetMeter, type NetMeter } from "./meter";
export { fetchResilient, NetError } from "./fetch";
export { shareFetch } from "./share";
export { timedFetch } from "./timeout";
export { fetchVerifiedVia } from "./verified";
/** The device's word on being online (`@app/ui` `Connectivity`'s first half): the web's events, a phone's NetInfo. */
export interface OnlineSource {
    online(): boolean;
    subscribe(on: (online: boolean) => void): () => void;
}
export interface Net {
    readonly meter: NetMeter;
    readonly activity: NetActivity;
    readonly gate: FetchGate;
    /** the mode now (set by the screens' `useNetMode`, which owns the setting and the platform's hints) */
    mode(): NetMode;
    setMode(m: NetMode): void;
    /** (T265) told on every change of the mode (after it is set); returns the unsubscribe */
    subscribeMode(on: (m: NetMode) => void): () => void;
    online(): boolean;
    /** resolves when the device is online again (at once when it is) */
    waitOnline(signal?: AbortSignal): Promise<void>;
}
export declare function createNet(o?: {
    online?: OnlineSource;
    meter?: NetMeter;
}): Net;
