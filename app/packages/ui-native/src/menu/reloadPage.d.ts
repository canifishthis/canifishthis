/**
 * (T1413, owner pick B 2026-12-22) MORE'S RELOAD BUTTON: this browser page loaded again, with the site's newest code. The
 * web only (`MORE_WHERE.data.reload`): a phone's code is in its app, so `.native.ts` throws (rule 34a: split by file).
 */
export declare function reloadPage(): void;
/** (T1698) the site serves newer code than this page (`@app/ui` `siteServesNewer`): asked before More offers the reload */
export declare function siteNewer(): Promise<boolean>;
