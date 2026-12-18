/**
 * (T1630) Where the desk split is drawn: the web app in a browser. A phone or tablet app, however wide, keeps its own arrangement; a
 * server-drawn water page (tools/seo: no `document`) keeps the wide page it always drew (its size budget, T196), and the app's split
 * replaces it at the hand-over. Per platform (AGENTS 34a): `deskSplitOn.web.ts`, `deskSplitOn.native.ts`.
 */
export declare const DESK_SPLIT_ON: boolean;
