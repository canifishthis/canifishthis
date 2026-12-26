/**
 * Say `text` aloud through the phone's screen reader (TalkBack / VoiceOver), `announce.native.ts`. The web has nothing
 * to call: a live region on the page says it (`announce.web.ts` is a no-op).
 */
export declare function announce(text: string): void;

/**
 * (T1983) Say a line that has just appeared, on an iPhone only: Android and the browser say it by themselves from its live region, which
 * VoiceOver does not know. It waits for what VoiceOver is saying (the button that was pressed), so it is not cut off.
 */
export declare function announceAppeared(text: string): void;
