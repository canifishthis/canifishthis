/**
 * (T1330) Where the RESUME NOTE is kept across the restart that applies a data update (`@app/ui` `resume.ts`):
 * `resumeNote.native.ts` a small file beside the settings (`settings/resume-note.json`, beside `app-env.txt`);
 * `resumeNote.web.ts` the tab's session storage (a reload keeps it, a new tab does not). `take` reads the note and
 * removes it (null: none); either throws when the store cannot be read or written (the caller reports it).
 * `RESUME_OPENS`: whether the note carries the place to reopen — the phone's does; the web's address bar already
 * reopens the page where it was (`systemBack.web.ts` `routeUrl`), so its note keeps only the set in use (`before`).
 * Bundlers pick by platform extension; TypeScript does not, so both are checked against this one signature.
 */
import type { ReleaseLoader } from "@app/data/release";
import type { ResumeStore, Route } from "@app/ui";
import type { StreamPlace } from "@app/data/regs/place";

export declare const resumeStore: ResumeStore;
export declare const RESUME_OPENS: boolean;
/** (T1698) Where on its river the open part is, asked of the release in use; null: it needs none; "unread": it could not be read
 *  (reported). The web: always null (its address bar carries it). */
export declare function resumePlace(loader: ReleaseLoader | null, route: Route | null): Promise<StreamPlace | "unread" | null>;
