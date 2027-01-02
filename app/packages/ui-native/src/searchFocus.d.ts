/** Closing search keeps the focus in its field on the web (searchFocus.web.ts); a phone drops it (searchFocus.native.ts). */
export declare const CLOSE_KEEPS_FOCUS: boolean;
/** (T2211) Whether the field taking the focus opens search: on a phone, where a tap is its focus; not on the web, where Tab passes by. */
export declare const FOCUS_OPENS: boolean;
/** (T2122) The props that leave the focus in the field when its ✕ is pressed (web: `onMouseDown`; a phone: none). */
export declare function clearKeepsFocus(): object;
/** The props that let a click on a focused-but-closed field open search (web: `onClick`; a phone: none). */
export declare function closedFieldClick(open: () => void): object;
