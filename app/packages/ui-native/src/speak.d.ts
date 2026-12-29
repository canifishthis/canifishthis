import type { RefObject } from "react";

/**
 * (T2125, look-speak-change) Say `text` through the reader's screen reader, after what it is saying now: on a phone TalkBack / VoiceOver
 * (speak.native.ts), in a browser one hidden polite live region (speak.web.ts). For a change no live region on screen says itself.
 */
export declare function say(text: string): void;

/** The screen reader goes to `view` and reads it. `onlyIfLost` (a browser): never when something on the page holds the focus. */
export declare function readFrom(view: unknown, onlyIfLost?: boolean): void;

/** The reader has pressed something: a page that opens now is one they opened. A phone: always. */
export declare function hasActed(): boolean;

/** (A browser) What holds the keyboard now, and a way back to it: true when it, or the same button drawn again, took the focus. A phone: false. */
export declare function rememberFocus(): () => boolean;

/** (A browser) While `on`, everything on the page beside `ref` and what holds it takes no focus and is not read out. A phone needs its own props. */
export declare function useAlone(ref: RefObject<unknown>, on: boolean, step?: unknown): void;
