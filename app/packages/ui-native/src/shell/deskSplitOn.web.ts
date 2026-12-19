/** (T1630) a browser draws the desk split; a server render (tools/seo, no document) does not. See `deskSplitOn.d.ts`. */
export const DESK_SPLIT_ON = typeof document !== "undefined";
