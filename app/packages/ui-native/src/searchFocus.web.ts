/**
 * (T69) A CLOSED SEARCH KEEPS THE KEYBOARD'S FOCUS IN ITS FIELD on the web: closing search on a wide screen by Escape
 * or the panel's ✕ hands the focus back to the field (focused but closed), never to the page body, so a keyboard
 * reader is where they started. A phone or tablet app drops it instead (searchFocus.native.ts): a focused field there
 * holds the on-screen keyboard up over a closed search.
 */
export const CLOSE_KEEPS_FOCUS: boolean = true;

/** (T2211) Tab passes the field and opens nothing; typing, a click, Enter and ↓ open search. */
export const FOCUS_OPENS: boolean = false;

/**
 * A mouse click on the focused-but-closed field opens search again: the click brings no fresh focus, so the field's
 * focus never hears it (react-native-web forwards `onClick` to the input; React Native's TextInput has no click).
 */
export function closedFieldClick(open: () => void): { onClick: () => void } {
  return { onClick: open };
}

/**
 * (T2122) A press on the field's ✕ empties it and the typing goes on: a browser moves the focus at the press's `mousedown` (a finger's too),
 * so that is what is held back. A field without the focus gets none, so no keyboard comes up by itself.
 */
export function clearKeepsFocus(): { onMouseDown: (e: { preventDefault(): void }) => void } {
  return { onMouseDown: (e) => e.preventDefault() };
}
