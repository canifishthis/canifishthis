import type { UpdateService } from "../update/service";
import { type BgResult, type CheckDeps } from "./check";
export interface WakeDeps extends CheckDeps {
    /** the app's update service, when this runtime has one (null: a headless start, nothing mounted) */
    updates: Pick<UpdateService, "check" | "snapshot"> | null;
}
export interface WakeResult extends BgResult {
    /** the release whose download this wake started (or found under way / staged), else null */
    readonly downloading: string | null;
}
export declare function runWake(d: WakeDeps): Promise<WakeResult>;
