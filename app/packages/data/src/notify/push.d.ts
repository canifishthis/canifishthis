/** (owner 2026-11-16 12:08, on Firebase: "we dont want this right now") iPhone only; the worker refuses "android" */
export type PushPlatformName = "ios";
export type PushEnvName = "sandbox" | "production";
/** The platform's half (`apps/mobile` `pushToken.*`). */
export interface PushSeam {
    readonly platform: PushPlatformName;
    /** APNs environment of this build ("sandbox" for a simulator / development build) */
    readonly env: PushEnvName;
    /** the device push token (APNs hex); throws when the system will not give one */
    token(): Promise<string>;
    /** the system handed the app a new token; returns the undo */
    onToken(on: (token: string) => void): () => void;
}
export interface PushSent {
    readonly platform: PushPlatformName;
    readonly token: string;
    readonly env: PushEnvName;
    readonly url: string;
    /** (L1) when our worker last answered this register (ms); absent in a record from before: registered again */
    readonly at?: number;
}
export interface PushStoreText {
    read(): string | null;
    write(text: string): void;
}
/**
 * (T822) What the registrar last did, for More → Notifications: never sent (notifications off this run), a send in
 * flight, registered with our server, withdrawn, or failed (with why; `environment`: offline, not reported but shown).
 */
export type PushStatus = {
    readonly state: "idle";
} | {
    readonly state: "sending";
    readonly since: number;
} | {
    readonly state: "registered";
    readonly at: number;
} | {
    readonly state: "withdrawn";
    readonly at: number;
} | {
    readonly state: "failed";
    readonly at: number;
    readonly why: string;
    readonly environment: boolean;
}
/** (L1) the worker's per-address limit answered twice: the register (or the unregister: `what`) waits for the next start */
 | {
    readonly state: "pending";
    readonly at: number;
    readonly what: "register" | "unregister";
};
export interface PushRegistrar {
    /** register (true) or unregister (false); resolves once our server has answered */
    sync(active: boolean): Promise<void>;
    /** (T822) the last outcome, said on the page */
    status(): PushStatus;
    /** (T822) told of every status change; returns the undo */
    subscribe(on: () => void): () => void;
}
/** (T822) how long the system may take to hand over the device token before the sync fails, said and reported */
export declare const PUSH_TOKEN_WAIT_MS = 30000;
/** (T822) a 429 is waited out once this long (the worker's per-address gap is 2 s, `PUSH_GAP_MS`) */
export declare const PUSH_RETRY_MS = 3000;
/** (L1) an unchanged token is registered again once its last register is this old (a worker that lost it gets it back) */
export declare const PUSH_REFRESH_MS: number;
type Fetch = (u: string, i?: RequestInit) => Promise<Response>;
export declare function createPushRegistrar(o: {
    seam: PushSeam;
    url: string;
    fetch: Fetch;
    store: PushStoreText;
    /** (T822) tests: the token deadline, the 429 wait, the clock */
    tokenWaitMs?: number;
    retryMs?: number;
    now?: () => number;
    wait?: (ms: number) => Promise<void>;
}): PushRegistrar;
export {};
