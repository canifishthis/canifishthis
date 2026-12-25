/**
 * (T1034, T1035, T1794) WHAT A TAPPED LINK DOES IN THE APP BESIDE OPENING, split out of App.tsx so it is testable: its theme is applied (session
 * only, as the web start link's `theme=` is: never saved), its angler is the session's profile (`setAnglerProfile`, D8), and a day gone by opens
 * as today and says so with the web's own words. What it OPENS is `@app/ui` `askOfLink`, handed to the Shell with a number.
 */
import type { Who } from "@app/core";
import { askOfLink, START_NOTICE_WORDS, type AppLinkOpen, type NumberedAsk, type OpenAsk } from "@app/ui";

export interface AppLinkDeps {
  setTheme: (t: "light" | "dark") => void;
  setAsk: (a: NumberedAsk) => void;
  /** (T1038) the session's angler (`@app/ui` `setAnglerProfile`) */
  setWho: (w: Who) => void;
  /** (T1038) the line the start says (the web's `start-notice`), null: none */
  setNotice: (line: string | null) => void;
}

/**
 * (T1694) THE NUMBER OF AN ASK (a tapped link, a tapped notification), never used twice while the app's code runs: the
 * Shell opens only a number past the last one it opened, and Android can make the screens again (a new text size) with
 * the code still running, so a count kept by the screen began at 1 again and the next tap opened nothing.
 */
let asks = 0;
export const numbered = (a: OpenAsk): NumberedAsk => ({ ...a, n: ++asks });

export function applyAppLink(o: AppLinkOpen, d: AppLinkDeps): void {
  if ("item" in o && o.theme) d.setTheme(o.theme);
  if ("item" in o && o.who) d.setWho(o.who);
  // (T1572) a shared spot asks its question over the screen the reader is on: the line already there stays
  if (!("spotLink" in o)) d.setNotice(o.past ? START_NOTICE_WORDS["day-past"] : null);
  d.setAsk(numbered(askOfLink(o)));
}

/** (T1038) The line over the app: the start's notice (the web's), else a phone link's; none once the reader shut it.
 *  (T1674) `day`: the link's day was outside the regulations, said after whichever of them is said (a link can name both a lost place and
 *  a late day). */
export const shownNotice = (start: string | null, link: string | null, shut: boolean, day: string | null = null): string | null =>
  shut ? null : [start ?? link, day].filter(Boolean).join(" ") || null;
