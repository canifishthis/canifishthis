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

export interface NoticeRowVM { readonly name: string; readonly licence: string; readonly url: string }
export interface NoticesVM { readonly title: string; readonly intro: string; readonly rows: readonly NoticeRowVM[] }

export const noticesVM = (): NoticesVM => ({
  title: NOTICE_WORDS.title, intro: NOTICE_WORDS.intro,
  rows: NOTICES.map((n) => ({ name: n.name, licence: n.licence.replace(/ AND /g, " and "), url: `${SITE_ORIGIN}/licences/${n.slug}.txt` })),
});
