/**
 * (T1493 lane M, PROPOSAL: AGENTS 34d, the owner picks one; owner 12-10: "why not in about instead?") THE BUILD'S FACTS IN
 * ABOUT'S VERSIONS TABLE: the version, build number, release candidate, commit and data release, so a tester can say which
 * build a problem is in. The data release said is the LIVE one the app holds (it moves after install, `loader.release`);
 * the build's own (`APP_VERSION.dataRid`) is said under it only when the two differ. Three looks behind
 * `EXPO_PUBLIC_T1493_LOOK` for the owner's pick:
 *
 *   A  folded into the rows: Version "0.12.0 (build 53) rc.1", a new Code row, Data release live + "Came with r-…"
 *   B  A, and under the table a Copy button (a phone: Share) with its hint, to put the facts in a message
 *   C  a development or staging build: one row per fact (Build, Test version, Code, Came with data); production: today's
 *
 * Every word and finished string is here (rule 33); `aboutVM` builds the rows, the page draws them.
 */
import type { AppVersion } from "../appVersion";

export type BuildInfoLook = "A" | "B" | "C";
const BUILD_INFO_LOOKS: readonly BuildInfoLook[] = ["A", "B", "C"];

export const BUILD_INFO_WORDS = {
  rows: { build: "Build", rc: "Test version", sha: "Code", dataOwn: "Came with data" },
  /** the Version row's value: "0.12.0 (build 53) rc.1" */
  version: (v: string, build: number | null, rc: string | null) =>
    [v, build !== null ? `(build ${build})` : null, rc].filter(Boolean).join(" "),
  /** under the Data release row, when the data moved after install */
  cameWith: (rid: string) => `Came with ${rid}`,
  copy: "Copy",
  share: "Share",
  copied: "Copied",
  copyFailed: "Could not copy. You can select the words above.",
  copyHint: "Add this to your message when you tell us about a problem.",
  copyLabel: "Copy the version details",
  shareLabel: "Share the version details",
} as const;

/** What About is handed about the build (apps/mobile config.ts): its facts and the look to draw them in. */
export interface AboutBuildInput {
  version: AppVersion;
  look: BuildInfoLook;
}

/** One row of About's versions table; `note` is a second, quieter line under the value. */
export interface AboutVersionRow { readonly label: string; readonly value: string; readonly note?: string | null }

/** "v0.12.0-rc.3" -> "rc.3" */
const rcShort = (rc: string) => rc.replace(/^v\d+\.\d+\.\d+-/, "");

/**
 * About's app and data rows in the build look. `base`: today's Version value (`appBuild`); `live`: the data release in
 * use (null: the development bundle); `test`: a development or staging build (About's env badge is shown).
 */
export function buildVersionRows(b: AboutBuildInput, o: { base: string | null; live: string | null; test: boolean;
  words: { app: string; release: string; devBundle: string; notStated: string } }): AboutVersionRow[] {
  const W = BUILD_INFO_WORDS, v = b.version, w = o.words;
  const own = v.dataRid ?? null;
  const rc = v.rc ? rcShort(v.rc) : null;
  const moved = own && o.live && own !== o.live ? own : null;
  const data = { label: w.release, value: o.live ?? w.devBundle };
  if (b.look === "C") {
    if (!o.test) return [{ label: w.app, value: o.base ?? w.notStated }, data];
    const extra: [string, string | null][] = [[W.rows.build, v.build !== null ? String(v.build) : null], [W.rows.rc, rc], [W.rows.sha, v.sha]];
    return [{ label: w.app, value: v.version },
            ...extra.flatMap(([label, value]) => (value ? [{ label, value }] : [])),
            data, ...(moved ? [{ label: W.rows.dataOwn, value: moved }] : [])];
  }
  return [{ label: w.app, value: W.version(v.version, v.build, rc) },
          ...(v.sha ? [{ label: W.rows.sha, value: v.sha }] : []),
          { ...data, note: moved ? W.cameWith(moved) : null }];
}

/** B: the rows as text for a message ("Version: 0.12.0 (build 53) rc.1\n…"), a note on its own line. */
export function versionRowsText(rows: readonly AboutVersionRow[]): string {
  return rows.flatMap((r) => [`${r.label}: ${r.value}`, ...(r.note ? [r.note] : [])]).join("\n");
}

/** The look a build was made with (`EXPO_PUBLIC_T1493_LOOK`); unset: A; "today": none (About as it is on main, for the
 *  proposal's comparison picture). Anything else is refused at start. */
export function resolveBuildInfoLook(s: string | undefined): BuildInfoLook | null {
  const t = s?.trim() || "A";
  if (t === "today") return null;
  if (!(BUILD_INFO_LOOKS as readonly string[]).includes(t)) throw new Error(`build info look "${t}" is not one of today, ${BUILD_INFO_LOOKS.join(", ")}`);
  return t as BuildInfoLook;
}
