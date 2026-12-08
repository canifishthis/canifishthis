/**
 * (T1100, owner 2026-12-07: "A: in the page") THE OPEN-SOURCE NOTICES on the Sources page: one row for every package and font
 * the app ships: its name, its licence, and "Licence text", which opens OUR copy of the text (the site's `/licences/<slug>.txt`,
 * never a third party's page). The list is GENERATED from the lockfile (`notices.generated.ts`, `pnpm notices`); this file
 * only words it.
 */
import { SITE_ORIGIN } from "../share";
import { NOTICES } from "../notices.generated";

export const NOTICE_WORDS = {
  title: "Open-source software and fonts",
  intro: "The code and fonts this app is built with. Each one asks us to show its licence.",
  licence: "Licence",
  text: "Licence text",
  /** a link's spoken name: one per row, so the rows' same-named links can be told apart */
  textFor: (name: string) => `Licence text for ${name}`,
} as const;

/** the licence ids the list may hold (build-notices.mjs ALLOWED), each in plain words */
export const NOTICE_LICENCE_NAMES: Readonly<Record<string, string>> = {
  "MIT": "MIT licence",
  "ISC": "ISC licence",
  "BSD-2-Clause": "BSD 2-clause licence",
  "BSD-3-Clause": "BSD 3-clause licence",
  "Apache-2.0": "Apache licence 2.0",
  "0BSD": "Zero-clause BSD licence",
  "OFL-1.1": "SIL Open Font Licence 1.1",
  "MIT AND OFL-1.1": "MIT licence and SIL Open Font Licence 1.1",
};

export interface NoticeRowVM { readonly name: string; readonly licence: string; readonly url: string }
export interface NoticesVM { readonly title: string; readonly intro: string; readonly rows: readonly NoticeRowVM[] }

export const noticesVM = (): NoticesVM => ({
  title: NOTICE_WORDS.title, intro: NOTICE_WORDS.intro,
  rows: NOTICES.map((n) => ({ name: n.name, licence: NOTICE_LICENCE_NAMES[n.licence] ?? n.licence, url: `${SITE_ORIGIN}/licences/${n.slug}.txt` })),
});
