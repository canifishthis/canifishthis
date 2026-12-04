/**
 * (T1399) THE COLOUR A STATUS WEARS IN A COMPONENT, as a NAME. A screen decides which tone a status or a problem
 * gets here, once; `ui-native/src/tone.ts` `toneColour(palette, tone)` is the only place a tone becomes a colour.
 *
 * These are a faithful copy of what each screen did before the move, not a ruling. Two screens still say a different
 * colour for the same status: a game-fish "release" is `restricted` (`keepTone`) where a salmon "release" is
 * `salmonRelease` (`salmonTone`), and a game-fish closed is `closed` where a salmon closed is `salmonClosed`. They are
 * two named tones on purpose, so the owner can pick one later by changing a table here.
 */

/** Every colour a tone can name (the palette's own words; `error` is the closed red said as a problem). */
export type Tone =
  | "closed" | "restricted" | "ink" | "sub" | "line2" | "error"
  | "salmonOpen" | "salmonRelease" | "salmonClosed";

/** A problem is `error`; else the line's own tone (its words `ink` or `sub`, a frame `ink` or `line2`). */
export const errorTone = (bad: boolean, rest: "ink" | "sub" | "line2"): Tone => (bad ? "error" : rest);

/** The game-fish rows (trout, other fish): closed is `closed`, a release is `restricted`, the rest `rest`. */
export const keepTone = (status: string | null | undefined, rest: "ink" | "sub" = "ink"): Tone =>
  status === "closed" ? "closed" : status === "release" ? "restricted" : rest;

/** A "not kept" row and a plain row: closed is `closed`, anything else `restricted`. */
export const notKeptTone = (status: string | null | undefined): Tone => (status === "closed" ? "closed" : "restricted");

/** The status word in the release/closed key: release is `restricted`, anything else `closed`. */
export const releaseKeyTone = (status: string | null | undefined): Tone => (status === "release" ? "restricted" : "closed");

/** A caveat's rule and head: a warning is `closed`; else `rest`. */
export const warnTone = (warn: boolean, rest: "restricted" | "sub"): Tone => (warn ? "closed" : rest);

/** The game-fish year strip's word and bar: open wears the salmon open green, anything else `closed`. */
export const stripTone = (status: string | null | undefined): Tone => (status === "open" ? "salmonOpen" : "closed");

/** The game-fish strip's "soon" pill: opening soon is the salmon open green, else `closed`. */
export const soonTone = (kind: string | null | undefined): Tone => (kind === "soonOpen" ? "salmonOpen" : "closed");

/** A salmon status (the salmon strip and the water page's chips): the salmon map's own colours; the rest `sub`. */
export const salmonTone = (status: string | null | undefined): Tone =>
  status === "open" ? "salmonOpen" : status === "release" ? "salmonRelease" : status === "closed" ? "salmonClosed" : "sub";

/** The salmon strip's "soon" pill: opening soon is the salmon open green, else the salmon closed. */
export const salmonSoonTone = (kind: string | null | undefined): Tone => (kind === "soonOpen" ? "salmonOpen" : "salmonClosed");

/** The regulations header's dot: open is the salmon open green, closed is `closed`, the rest `sub`. */
export const headerDotTone = (dot: string | null | undefined): Tone =>
  dot === "open" ? "salmonOpen" : dot === "closed" ? "closed" : "sub";
