/** A phone has no keyboard focus to move: no props. The web twin (arrowFocus.web.ts) moves it. */
export function arrowFocusProps(): { onKeyDown?: (e: unknown) => void } { return {}; }

/** A phone has no keyboard focus to move. */
export function focusList(_view: unknown): void {}
