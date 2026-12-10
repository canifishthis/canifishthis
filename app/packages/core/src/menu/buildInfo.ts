/**
 * (T1493 lane M; owner 2026-12-10: "why not in about instead?", then "C extra rows on test builds") THE BUILD'S FACTS IN
 * ABOUT'S VERSIONS TABLE, on a development or staging build only: one row per fact — Version, Build, Test version (the
 * release candidate), Code (the commit), Data release (the LIVE one the app holds: it moves after install,
 * `loader.release`) and, when the build shipped with another, Came with data (`APP_VERSION.dataRid`). A production build
 * keeps today's two rows. A fact the build does not state is no row (rule 32). Every word is here (rule 33).
 */
import type { AppVersion } from "../appVersion";

export const BUILD_INFO_WORDS = {
  rows: { build: "Build", rc: "Test version", sha: "Code", dataOwn: "Came with data" },
} as const;

/** One row of About's versions table. */
export interface AboutVersionRow { readonly label: string; readonly value: string }

/** "v0.12.0-rc.3" -> "rc.3"; (T1493 § 7.7) a PR build's "0.12.1-pr735.1" -> "pr735.1" */
const rcShort = (rc: string) => rc.replace(/^v?\d+\.\d+\.\d+-/, "");

/**
 * About's app and data rows. `version`: the build's facts (absent: today's rows); `base`: today's Version value
 * (`appBuild`); `live`: the data release in use (null: the development bundle); `test`: a development or staging build.
 */
export function aboutBuildRows(version: AppVersion | null, o: { base: string | null; live: string | null; test: boolean;
  words: { app: string; release: string; devBundle: string; notStated: string } }): AboutVersionRow[] {
  const w = o.words, R = BUILD_INFO_WORDS.rows;
  const data = { label: w.release, value: o.live ?? w.devBundle };
  if (!version || !o.test) return [{ label: w.app, value: o.base ?? w.notStated }, data];
  const own = version.dataRid ?? null;
  const extra: [string, string | null][] = [[R.build, version.build !== null ? String(version.build) : null],
    [R.rc, version.rc ? rcShort(version.rc) : null], [R.sha, version.sha]];
  return [{ label: w.app, value: version.version },
          ...extra.flatMap(([label, value]) => (value ? [{ label, value }] : [])),
          data, ...(own && own !== o.live ? [{ label: R.dataOwn, value: own }] : [])];
}
