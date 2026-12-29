/** (arrowFocus.web.ts) props that make ↓ / ↑ / Home / End move the focus between a list's controls on the web; none on a phone. */
export declare function arrowFocusProps(): { onKeyDown?: (e: unknown) => void };
/** (T2105) give the keyboard to the list drawn inside `view`: its checked row, else its first control (the web); a phone leaves the focus. */
export declare function focusList(view: unknown): void;
