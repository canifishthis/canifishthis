/**
 * (T1493 lane M, PROPOSAL: AGENTS 34d, the owner picks one) THE BUILD FACTS ON SETTINGS: the version, the build number,
 * the release candidate, the commit and the data release, so a tester can say which build a problem is in. The data
 * release said is the LIVE one the app holds (it moves after install, `loader.release`), beside the build's own
 * (`APP_VERSION.dataRid`) when the two differ. Four looks are built behind `EXPO_PUBLIC_T1493_LOOK` for the owner's pick:
 *
 *   A  one line under a "Version" heading: "0.12.0 (build 53) rc.3 · a1b2c3d · data r-5fdc1a"
 *   B  the facts as labelled rows, and a Copy button (a phone: Share) to put them in a message
 *   C  a "Build details" row that opens in place (v) to the labelled rows
 *   D  the labelled rows only in a test build (development or staging); a production build shows nothing here
 *
 * Every word and finished string is here (rule 33); the screen draws them.
 */
import type { AppVersion } from "../appVersion";
import { aboutEnvVM, type AboutEnvInput } from "./about";

export type BuildInfoLook = "A" | "B" | "C" | "D";
export const BUILD_INFO_LOOKS: readonly BuildInfoLook[] = ["A", "B", "C", "D"];

export const BUILD_INFO_WORDS = {
  title: "Version",
  testTitle: "Test build",
  details: "Build details",
  rows: { version: "Version", build: "Build", rc: "Test version", sha: "Code", data: "Data now", dataOwn: "Came with data" },
  /** the one line's parts */
  build: (n: number) => `build ${n}`,
  data: (rid: string) => `data ${rid}`,
  /** said under the one line when the data moved after install */
  moved: (own: string, live: string) => `The app came with data ${own}. It now uses data ${live}.`,
  copy: "Copy",
  share: "Share",
  copied: "Copied",
  copyFailed: "Could not copy. You can select the words above.",
  copyHint: "Add this to your message when you tell us about a problem.",
  copyLabel: "Copy the version details",
  shareLabel: "Share the version details",
} as const;

export interface BuildInfoInput {
  version: AppVersion;
  /** the data release the app holds now (`loader.release`); null: none open */
  live: string | null;
  /** the data source (About's): a development or staging build says it; null / production: a store build */
  env?: Omit<AboutEnvInput, "pending" | "failed"> | null;
}

export interface BuildInfoVM {
  /** A: the one line */
  readonly line: string;
  /** A: the build's own data and the live one, when they differ; else null */
  readonly moved: string | null;
  /** B, C, D: the stated facts, each a row; a fact not stated is no row (rule 32) */
  readonly rows: readonly { readonly k: string; readonly label: string; readonly value: string }[];
  /** B: the rows as text for a message */
  readonly text: string;
  /** D: a test build's badge ("STAGING"); null: a production build, where D shows nothing */
  readonly test: string | null;
}

/** "v0.12.0-rc.3" -> "rc.3" */
const rcShort = (rc: string) => rc.replace(/^v\d+\.\d+\.\d+-/, "");
/** "r-5fdc1a49235d" -> "r-5fdc1a" */
const ridShort = (rid: string) => rid.slice(0, 8);

export function buildInfoVM({ version: v, live, env = null }: BuildInfoInput): BuildInfoVM {
  const W = BUILD_INFO_WORDS;
  const own = v.dataRid ?? null;
  const data = live ?? own;
  const head = [v.version, v.build !== null ? `(${W.build(v.build)})` : null, v.rc ? rcShort(v.rc) : null].filter(Boolean).join(" ");
  const line = [head, v.sha, data ? W.data(ridShort(data)) : null].filter(Boolean).join(" · ");
  const moved = own && live && own !== live ? W.moved(ridShort(own), ridShort(live)) : null;
  const R = W.rows;
  const all: [string, string, string | null][] = [
    ["version", R.version, v.version],
    ["build", R.build, v.build !== null ? String(v.build) : null],
    ["rc", R.rc, v.rc ? rcShort(v.rc) : null],
    ["sha", R.sha, v.sha],
    ["data", R.data, live],
    ["dataOwn", R.dataOwn, own && own !== live ? own : null],
  ];
  const rows = all.flatMap(([k, label, value]) => (value ? [{ k, label, value }] : []));
  return { line, moved, rows, text: rows.map((r) => `${r.label}: ${r.value}`).join("\n"), test: env ? aboutEnvVM({ ...env, pending: null })?.badge ?? null : null };
}

/** The look a build was made with (`EXPO_PUBLIC_T1493_LOOK`); unset: A; "today": none (the screen as it is on main, for
 *  the proposal's comparison picture). Anything else is refused at start. */
export function resolveBuildInfoLook(s: string | undefined): BuildInfoLook | null {
  const t = s?.trim() || "A";
  if (t === "today") return null;
  if (!(BUILD_INFO_LOOKS as readonly string[]).includes(t)) throw new Error(`build info look "${t}" is not one of today, ${BUILD_INFO_LOOKS.join(", ")}`);
  return t as BuildInfoLook;
}
