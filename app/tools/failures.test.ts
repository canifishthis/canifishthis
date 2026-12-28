/**
 * (T368, owner 2026-11-03/04) NO SILENT FALLBACK, APP-WIDE — the net. Every place the app catches a failure (`catch {}`,
 * `catch (e) {}`, `.catch(…)`, a two-argument `.then(ok, fail)`) in core, data, ui, ui-native, map and the app must
 * visibly HANDLE it: throw it on, or report it through core's one reporter (`reportFailure`, `reportOnce`,
 * `reported(v)`, `offlineAs(v)`, ui's `mapError`; in the map package its own `report` / `fail` / `onError`, which
 * every host turns into `mapError`). The environment (offline, a refused permission) is filtered in `reportFailure`
 * itself, so a handler never decides that. What is left is listed in FINE — per file, how many sites and why
 * (a preference, a cache, a failure that is not cached, a probe, a bounded retry, an environment state shown).
 * A NEW CATCH THAT DOES NONE OF THESE FAILS HERE: report it (and show it where the reader can act), throw it, or —
 * only when it truly is one of the FINE kinds — raise its file's count here with the reason.
 *
 * The scan is a net, not a proof: what a failure SHOWS is pinned by the render tests; the reporter by crashReport.test.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export const APP = fileURLToPath(new URL("..", import.meta.url));
export const ROOTS = ["packages/core/src", "packages/data/src", "packages/ui/src", "packages/ui-native/src",
  "packages/map/src", "apps/mobile/src", "workers/feeds/src"];

function sources(dir: string, out: string[] = []): string[] {
  let names: string[];
  try { names = readdirSync(dir); } catch { return out; }
  for (const f of names) {
    if (f === "node_modules" || f === "dist" || f.startsWith(".")) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) sources(p, out);
    else if (/\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f) && !/\.d\.ts$/.test(f) && !/\.fixture\.ts$/.test(f)
             && !/\.generated\.ts$/.test(f)) out.push(p);
  }
  return out;
}
export const files = (): string[] => ROOTS.flatMap((r) => sources(join(APP, r))).map((p) => relative(APP, p)).sort();

/** Comments out (lines kept, so a site's line is its line in the file), strings kept (a URL's `//` is not a comment:
 *  only one at a line's start or after a space, `;` or a bracket). */
export const code = (src: string): string =>
  src.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, "")).replace(/(^|[\s;{}),])\/\/.*$/gm, "$1");

/** The text from `open` (an index of `(` or `{`) to its matching close, strings and templates skipped roughly. */
function balanced(src: string, open: number): string {
  const pairs: Record<string, string> = { "(": ")", "{": "}", "[": "]" };
  const stack: string[] = [];
  for (let i = open; i < src.length; i += 1) {
    const c = src[i]!;
    if (c === '"' || c === "'" || c === "`") {
      for (i += 1; i < src.length && src[i] !== c; i += 1) if (src[i] === "\\") i += 1;
      continue;
    }
    if (pairs[c]) stack.push(pairs[c]!);
    else if (c === stack[stack.length - 1]) { stack.pop(); if (!stack.length) return src.slice(open, i + 1); }
  }
  return src.slice(open);
}

/** A handler that HANDLES: it throws on, or reports (core's `reportFailure` / `reportOnce` / `reported` / `offlineAs`, ui's
 *  `mapError`). */
export const HANDLES = /\bthrow\b|\breportFailure\b|\breportOnce\(|\breported\(|\bofflineAs\(|\bmapError\b/;

export interface Site { line: number; kind: "try" | ".catch" | ".then"; handler: string }

/**
 * Every catch site in `src` (comments already out): `catch {…}` / `catch (e) {…}`, `.catch(…)`, and a two-argument
 * `.then(ok, fail)` whose second argument is a function.
 */
export function catchSites(src: string): Site[] {
  const out: Site[] = [];
  const lineOf = (i: number) => src.slice(0, i).split("\n").length;
  for (const m of src.matchAll(/\bcatch\s*(?:\([^)]*\)\s*)?\{/g)) {
    if (src.slice(Math.max(0, m.index! - 1), m.index!) === ".") continue;
    out.push({ line: lineOf(m.index!), kind: "try", handler: balanced(src, m.index! + m[0].length - 1) });
  }
  for (const m of src.matchAll(/\.catch\s*\(/g))
    out.push({ line: lineOf(m.index!), kind: ".catch", handler: balanced(src, m.index! + m[0].length - 1) });
  for (const m of src.matchAll(/\.then\s*\(/g)) {
    const args = balanced(src, m.index! + m[0].length - 1);
    const second = secondArg(args.slice(1, -1));
    if (second !== null && /=>|^\s*[A-Za-z_$][\w$.]*\s*$/.test(second))
      out.push({ line: lineOf(m.index!), kind: ".then", handler: second });
  }
  return out.sort((a, b) => a.line - b.line);
}

/** The second top-level argument of an argument list (null when there is one argument). */
function secondArg(args: string): string | null {
  let depth = 0;
  for (let i = 0; i < args.length; i += 1) {
    const c = args[i]!;
    if (c === '"' || c === "'" || c === "`") { for (i += 1; i < args.length && args[i] !== c; i += 1) if (args[i] === "\\") i += 1; continue; }
    if ("([{".includes(c)) depth += 1;
    else if (")]}".includes(c)) depth -= 1;
    else if (c === "," && depth === 0) {
      const rest = args.slice(i + 1).trim();
      return rest ? rest : null;
    }
  }
  return null;
}

/** The sites in `src` that neither throw nor report: each must be listed as FINE (with its reason) or fixed. */
export const unhandled = (src: string, path = ""): Site[] =>
  catchSites(code(src)).filter((s) => !HANDLES.test(s.handler) && !(path.startsWith("packages/map/") && MAP_HANDLES.test(s.handler))
    && !(path.startsWith("workers/feeds/") && WORKER_HANDLES.test(s.handler)));

/** (T431) In the feeds worker (no core reporter: it is a server) a failure is handled when it is LOGGED (`log(…)`,
 *  console.error / warn: the run's log lines, `wrangler tail`), ANSWERED as an HTTP error (`json({ ok: false, … })`), or
 *  RECORDED in the job's result (an `error` field, `res.ok = false`, a `failed` count) — the run's status page and the
 *  owner's email carry those. */
export const WORKER_HANDLES = /\blog\(|\blogErr\(|\bconsole\.(?:error|warn)\(|\bjson\(\{ ok: false|\berror\s*[=:]|\.ok = false|\.failed\+\+|\bfailed\.push\(|\bhold\(|\browHolds\.set\(|\bnotices\.push\(/;

/** In the map package a failure goes to the map's own `report` / `fail` / `onError`, which is the host's `onError` —
 *  `mapError` (reported) unless a host passes its own (MapScreen defaults to it; pinned in the test). */
export const MAP_HANDLES = /\breport\b|\bfail\b|\bonError\b/;

export const read = (p: string): string => readFileSync(join(APP, p), "utf8");

/** Why each remaining site is fine, per file: `n` sites (exactly — a new one, or one fixed, moves the count). */
const PREF = "a preference or a kept setting: unreadable → its default; a refused write costs only the next start";
const CACHE = "a cache: unreadable → asked again; a refused write costs only the next offline open";
const UNCACHE = "a failure is not cached (the caller still gets the rejection, X4)";
const WARM = "warming / prefetch: the real ask shows and reports its own failure";
const PROBE = "a test-bed probe or instrumentation";
const CAP = "a capability the platform may not have (shown as that state)";
const ENV = "the environment (offline, no fix, a refused permission, a share sheet closed): shown, never reported (owner Q1)";
const W_STATE = "the worker's own kept state in R2: unreadable → started fresh this run";
const W_TORN = "a torn or unreadable stored object or line is skipped (the next write replaces it)";
const W_ABSENT = "a station or source that did not answer is absent this run (the run's source health counts it)";
export const FINE: Record<string, { n: number; why: string }> = {
  "packages/map/src/native/tabProbe.ts": { n: 1, why: "(T733) the test-bed tab probe names a part whole when it is not JSON; on only under __openProbe, never an answer" },
  "apps/mobile/src/updatesLogControls.ts": { n: 2, why: `the Updates-log tools' cache delete / copy (shown: copyFailed; ${ENV})` },
  "apps/mobile/src/envStore.native.ts": { n: 2, why: PREF },
  "apps/mobile/src/envStore.web.ts": { n: 2, why: PREF },
  "apps/mobile/src/locate.native.ts": { n: 2, why: ENV },
  "apps/mobile/src/locate.web.ts": { n: 1, why: CAP },
  "apps/mobile/src/memoryTrim.native.ts": { n: 1, why: "hands the failure to `failed` (App.tsx passes reportFailure)" },
  "packages/ui-native/src/corridors/native/saver.ts": { n: 12, why: "(T1411) hands every failure to its `report` (core's reportFailure; a test passes its own) or to `failed`, which marks the corridor's row failed and reports it; (T1584 step 2) the launch sweep's mark read, its free and its mark write report too" },
  "apps/mobile/src/splash.ts": { n: 1, why: "the splash hides early; nothing lost" },
  "apps/mobile/src/useUpdates.ts": { n: 1, why: "(T1980) the boot's late manifest, whose failure the boot reported; the service asks for it itself" },
  "apps/mobile/src/systemBack.web.ts": { n: 2, why: `${WARM} (T737: the address bar's lines fetched ahead, through the lane; linkSearch's own read of the file asks again and reports via onMissing); (T1792) a store that did not open: its load reports (\`failed\`), and the address keeps its plain link` },
  "packages/core/src/appUpdate.ts": { n: 1, why: "T390: the kept once-a-day check, unreadable → asked again today" },
  "packages/core/src/loadOnce.ts": { n: 1, why: `${UNCACHE}: the one place that lets it go (T1792); every asker gets the rejection` },
  "packages/core/src/corridorGround.ts": { n: 2, why: "(T1541 review) a basemap shape or a tile's outlines the clipping library refuses go to `fail` (the map counts them and its useCorridorGround reports them once, W46); the shape is dropped and the paper shows there, never the whole ground lost" },
  "packages/core/src/corridors.ts": { n: 1, why: "(T1411) the corridor store's failed cut of the plain ground goes to its `report`, core's reportFailure unless a test hands its own (corridors.test.ts watches it); the plain ground is then none" },
  "packages/core/src/failure.ts": { n: 2, why: "T1016: the report path itself — a second look that throws or rejects sends the failure AND the look's own failure to the sink (reporting cannot report itself)" },
  "packages/core/src/inseason.ts": { n: 1, why: "T517: an end display.ends cannot say becomes the cover's `whereFailure` — the notice stays, only \"Where\" goes, and ui/inseason.ts reports it" },
  "packages/core/src/layers.ts": { n: 1, why: PREF },
  "packages/core/src/spotLink.ts": { n: 2, why: "T1572: a link that cannot be inflated or parsed is an expected untrusted input, answered as a typed problem (`ok:false`, shown as a plain bad-link line); never reported, since a report would carry a place" },
  "packages/core/src/paint.ts": { n: 1, why: "turned into the reader's typed failure (`r.fail`)" },
  "packages/core/src/recentSearches.ts": { n: 1, why: PREF },
  "packages/core/src/runTiming.ts": { n: 1, why: PREF },
  "packages/core/src/restart.ts": { n: 1, why: "T1330: a refused reload is handed to `fail`, which reports it (reportFailure) and tells `stuck` (the toast says close and reopen)" },
  "packages/data/src/feed/history.ts": { n: 3, why: CACHE },
  "packages/data/src/feed/http.ts": { n: 2, why: `${CACHE} (history notes; the observation sync reports, T676 L4)` },
  "packages/data/src/feed/inseason.ts": { n: 2, why: CACHE },
  "packages/data/src/feed/runtiming.ts": { n: 1, why: CACHE },
  "packages/data/src/feed/salmon.ts": { n: 3, why: `${CACHE}; latest() never rejects (defensive)` },
  "packages/data/src/net/fetch.ts": { n: 1, why: "the retry loop: the last NetError is thrown after the final try" },
  "packages/data/src/net/gate.ts": { n: 1, why: "hands the rejection to the waiting caller (`e.fail`)" },
  "packages/data/src/net/share.ts": { n: 2, why: "hands the rejection to each sharing caller" },
  "packages/data/src/regs/reads.ts": { n: 1, why: "a batch failure rejects every waiter" },
  "packages/data/src/release/assets.ts": { n: 3, why: "verified either way (re-download / VerifyError); a bounded retry whose failure is thrown" },
  "packages/data/src/release/background.ts": { n: 3, why: `${PROBE}; a prefetch failure goes to the Updates log as an event` },
  "packages/data/src/release/boot.ts": { n: 12, why: "(T1980) an early failed answer opens the kept rules (then reported) or is thrown by `await asked`; the late manifest beside the kept rules: its failure is reported once, by `asked.catch(reportFailure)`; typed rethrows / defect classification; the manifest unread offline (the held set opens; a first run throws BootError); a permission prompt; cleanup without a manifest; the update service owns staging failures; (T403) a held manifest that will not read is left to openSet, which refuses it; (T1446) the web's tile-keys read beside paint, awaited (and thrown) right after" },
  "packages/data/src/release/chartPacks.ts": { n: 1, why: "the line of writes goes on: the caller holds the write's own promise" },
  "packages/data/src/release/drivers/cache.web.ts": { n: 4, why: "Cache Storage refused → a session copy in memory (a best-effort cache)" },
  "packages/data/src/release/drivers/install.native.ts": { n: 2, why: "a bounded retry, thrown at the end; (T1911) the same for a piece of a file the reader may stop" },
  "packages/data/src/release/drivers/open.web.ts": { n: 1, why: UNCACHE },
  "packages/data/src/release/drivers/serial.ts": { n: 2, why: "the queue's tail: the caller holds the job's own promise" },
  "packages/data/src/regs/rulesDecode.web.ts": { n: 2, why: "(T910) the worker's own code (a string) answers a corrupt blob with null, which the page refuses as `a blob is not JSON`; a cell's refusal is kept and thrown where the phone's loop meets it" },
  "packages/data/src/release/drivers/source.web.ts": { n: 1, why: "a priority raise (the original promise carries the outcome); (T409) cached bytes that fail verification are fetched again, any other error is rethrown" },
  "packages/data/src/release/install.ts": { n: 3, why: "the follower hash falls back to the authoritative check; a held manifest costs only a download; the assets failure is thrown at the end (T1590: the spent patch's removes now report)" },
  "packages/data/src/release/lane.ts": { n: 1, why: "(T737) a download stopped for the reader goes back in the lane (the same promise, started again later); any other failure is handed to its caller's promise as it was (`it.fail`)" },
  "packages/data/src/release/loader.ts": { n: 4, why: `a routing hint (stored); (T360) a connection that never opened is its opener's failure to say (\`shut\`, \`trim\`), and one opened again that failed is let go of` },
  "packages/data/src/release/prefetch.ts": { n: 2, why: WARM },
  "packages/data/src/report/outbox.ts": { n: 4, why: "the outbox's own storage; offline → queued (shown: saved on this device)" },
  "packages/data/src/spots/core.ts": { n: 4, why: "(T1730) a bounded retry: a read asked for once more, and thrown when that fails too (`SpotsUnread`); a photo that cannot be removed is an orphan, not a lost record; a torn write keeps the old file (ours, and an older app's `.writing`, T1317)" },
  "packages/data/src/spots/fastFail.ts": { n: 2, why: "hands the rejection on (`reject`)" },
  "packages/data/src/spots/hourFlow.ts": { n: 2, why: "a live fill stays pending, asked again by the next refresh" },
  "packages/data/src/spots/likeVisit.ts": { n: 3, why: CACHE },
  "packages/data/src/spots/photoStore.web.ts": { n: 1, why: "downscaling failed: the original photo is kept, larger" },
  "packages/data/src/spots/queue.ts": { n: 2, why: "the queue's tail: the caller holds `run`" },
  "packages/data/src/spots/runTimingStore.web.ts": { n: 1, why: CACHE },
  "packages/data/src/spots/reportRoom.ts": { n: 1, why: "room asked for on a full device: the next thing is let go, and when none helps the write throws (the form says it)" },
  "packages/data/src/spots/store.native.ts": { n: 2, why: "(T1730) a probe, asked only after a read failed: are the bytes there, and are they text; `core.ts` throws either way" },
  "packages/data/src/spots/store.web.ts": { n: 1, why: PREF },
  "packages/data/src/update/check.ts": { n: 2, why: "a value, not a swallow: `{kind: failed}` goes to failSource (shown on the sync badge; reported unless offline)" },
  "packages/data/src/update/log.ts": { n: 2, why: "the Updates log's own storage" },
  "packages/data/src/update/service.ts": { n: 8, why: "an event listener's guard; validator caches; a refused feed / an unparsable manifest go to failSource (shown on the sync badge, reported there); a staging failure emitted as an event (shown); the outbox keeps and shows what is queued" },
  // (T1433) the phone map's four, one file each since its split
  "packages/map/src/web/workerAgain.ts": { n: 1, why: "(T1928) the worker file did not come this time: reported by the map that missed it, and asked for again" },
  "packages/map/src/native/PhoneMap.tsx": { n: 1, why: "(T445) an atlas source not yet mounted has no tag yet (learnt on its next attach)" },
  "packages/map/src/native/probe.ts": { n: 1, why: PROBE },
  "packages/map/src/native/useColouring.ts": { n: 2, why: "the native tag before mount: not mounted yet" },
  "packages/map/src/native/useFindTarget.ts": { n: 1, why: "a test-bed target finder" },
  "packages/map/src/native/useMapReport.ts": { n: 1, why: "the OS's reduced-motion setting not read: the camera glides as before" },
  "packages/map/src/native/useWaterCopyKeep.ts": { n: 1, why: "a fresh copy starts clean (mirrored after)" },
  "packages/map/src/archive-source.ts": { n: 2, why: "(T1680) a range in flight is forgotten however it ends, and its failure is handed to each caller that waits for it (`reject`)" },
  "packages/map/src/web/tileIds.ts": { n: 1, why: "the next tile event asks again" },
  "packages/ui-native/src/FirstRunNotice.tsx": { n: 2, why: PREF },
  "packages/ui-native/src/Walkthrough.tsx": { n: 3, why: PREF },
  "packages/ui-native/src/coachScroll.ts": { n: 1, why: "not laid out yet (T466: the coach's measure moved here from CoachMarks)" },
  "packages/ui-native/src/chartInput.web.ts": { n: 1, why: CAP },
  // (T1415) the probe's request moved to its platform files: no answer is the answer "down", shown as the imagery state
  "packages/ui-native/src/imageryStatus.web.ts": { n: 1, why: `satellite imagery down: shown as the imagery state (${ENV})` },
  // (T1415) the phone's native probe refusing (no token in the build) is logged by name and said as a refusal: "Not available"
  "packages/map/src/native/mapbox/imageryStatus.ts": { n: 1, why: `satellite refused: logged, and shown as the imagery state (${ENV})` },
  "packages/ui-native/src/menu/ReportPage.tsx": { n: 1, why: `share refused: shown (noShare); ${ENV}` },
  "packages/ui-native/src/motion.ts": { n: 1, why: CAP },
  "packages/ui-native/src/netInfoConnectivity.ts": { n: 3, why: `${CAP} (no NetInfo: never metered)` },
  "packages/ui-native/src/part.tsx": { n: 2, why: "the chunk loader reports (part.tsx's `.catch` → reportFailure) and the part shows Try again; these read its outcome" },
  "packages/ui-native/src/regs/SynopsisLoading.tsx": { n: 1, why: "Retry: openBook shows and reports" },
  "packages/ui-native/src/regs/synopsisPdf.native.ts": { n: 4, why: "held check / bounded retry, thrown at the end (the alternate path reports, T994); T360: the next open waits for this one to END (its failure is its own caller's); T1584: the next open waits for a drop to END (its failure is its caller's, PdfViewer reports it)" },
  "packages/ui-native/src/regs/synopsisPdf.web.ts": { n: 1, why: "a label write, then close and rethrow" },
  "packages/ui-native/src/regs/useAnchors.ts": { n: 1, why: "not laid out yet" },
  "packages/ui-native/src/shell/prewarm.native.ts": { n: 3, why: WARM },
  "packages/ui/src/chart.ts": { n: 2, why: `${WARM} (askOnce keeps no failure; the chart's own ask shows and reports)` },
  "packages/map/src/web/glWorker.ts": { n: 1, why: "(T1375) the probe's Worker constructor that throws is not dropped: its name and message ARE the words of the MapWorkerMissing report it is made for" },
  "packages/ui/src/crashReport.ts": { n: 14, why: "the reporter's own guards: reporting cannot report itself (T1282: the setting's read and write failures are held or reported, no longer listed)" },
  "packages/ui/src/errorLog.ts": { n: 2, why: "logging never breaks logging" },
  "packages/ui/src/hooks/water.ts": { n: 1, why: WARM },
  "packages/ui/src/spotFolders.ts": { n: 3, why: "T1334: an unreadable folders file is kept as the `cause` and reported once in an effect, and shown; a refused folder name (empty, taken) is the reader's input, answered as the form's own line; a failed spot patch was already reported (and its error set) by the spots hook that threw it, and is said here" },
  "packages/ui/src/imagery.ts": { n: 1, why: `the imagery probe: shown as the imagery state (${ENV})` },
  "packages/ui/src/firstStart.ts": { n: 2, why: "(T1603) the file that does not read or write is HELD, not dropped: `reportLoadFailure` (App.tsx, on mount) hands it on once the app's failure sink exists; an unread file means not answered, so nothing is sent that run" },
  "packages/ui/src/layerChoice.ts": { n: 2, why: PREF },
  "packages/ui/src/myLocation.ts": { n: 1, why: `location refused: said (refusedLine); ${ENV}` },
  "packages/ui/src/net.ts": { n: 1, why: PREF },
  "packages/ui/src/photos.ts": { n: 1, why: "an orphaned photo file, not a lost record" },
  "packages/ui/src/zoomButtons.ts": { n: 1, why: "(T1214) the read that failed is HELD, not dropped: `reportLoadFailure` (said by `ZoomButtonsRoot` on mount) reports it once the app's failure sink exists; at module scope there is none yet" },
  "packages/ui/src/startLink.ts": { n: 1, why: "a page-name file that did not load: its load reports (`failed`), and the water keeps its plain link (T1792)" },
"packages/ui/src/share.ts": { n: 1, why: `${WARM} (T737: an unnamed reach's lines fetched ahead before its share link is made; shareLink's own read of the file asks again and reports via reportFailure)` },
  "packages/ui/src/place.ts": { n: 1, why: "hands it to `onMissing`, which reports (systemBack.web.ts)" },
  // (T767) the open water's other regions (useWaterRegionsAhead) now report their failure: no longer listed
  "packages/ui/src/prefetch.ts": { n: 3, why: `${PROBE}; ${CAP} (battery)` },
  "packages/data/src/notify/push.ts": { n: 1, why: "(T739) the sync queue's own link: each sync's failure is its caller's promise (NotifyRoot reports it), the queue only goes on" },
  "packages/ui/src/recentSearches.ts": { n: 2, why: PREF },
  "packages/ui/src/async.ts": { n: 1, why: "(T1342) `useAsyncQuiet`: a read made beside the view that reads the same thing and reports it (\"one fault, one report\"); the failure is still the returned state (`failed`, with its error), and `tools/quiet-reads.test.ts` lets it be named only beside that loud reader" },
  "packages/ui/src/regs.ts": { n: 12, why: `${WARM} (T737: the opener's geo, warmWaterPage; T1816: access-tags with the page's own files, useAccessNotices; and an unnamed tap's regs-sid, down, water slice and access, warmUnnamedPage — the loader forgets a failed open and the page's own reads of the same files ask again and say it); the warm of an open its own asker is told failed; a probe` },
  "packages/ui/src/replaced.ts": { n: 2, why: "T1016: reloadOnce, T1330: reloadOncePerRelease — session storage that throws (a blocked or private window) means NO automatic reload (it could loop); the reason is returned, and createReplacedState shows it on the notice and reports it (ReplacedRefreshNotMade)" },
  "packages/ui/src/runTiming.ts": { n: 3, why: PREF },
  "packages/ui/src/spots.ts": { n: 3, why: "T314: one spot's fill kept and asked again next refresh; the retry runner (write() shows and reports); T1732: the Refresh button waits for that same write" },
  "packages/ui/src/sync.ts": { n: 2, why: "stamps: the update service shows these failures (SyncErrorSheet) and reports them (failSource)" },
  // (T431) the feeds worker: a server job, so "handled" is WORKER_HANDLES (logged / answered / recorded); what is left is
  "workers/feeds/src/backup.ts": { n: 5, why: "(T559) a personal record whose date cannot be read: a report is aged by its folder day, an error kind is never copied; (T994 #3) an outbox that does not parse is not copied (skipped, named, the run failed), and an outbox copy that does not parse is deleted by the prune (it may hold a report's words); (T999) a backup manifest that does not parse is collected, and the prune / forget-report THROWS naming it once the copies that had to go are deleted (a throw at the first one would leave a privacy deletion undone)" },
  "workers/feeds/src/crashes.ts": { n: 4, why: W_TORN },
  "workers/feeds/src/dfo/live.ts": { n: 3, why: `${W_STATE}; page texts unread leave only the text-change notice out (the header parse failure has its own notice)` },
  "workers/feeds/src/dispatch.ts": { n: 2, why: "GitHub's reply shown as its text when it is not JSON (T558: the dispatch record's read throws); (T994 #30) the token check answers {ok: false, says} when GitHub is not reached" },
  "workers/feeds/src/gauges/forecast.ts": { n: 1, why: W_ABSENT },
  "workers/feeds/src/gauges/publish.ts": { n: 7, why: `${W_ABSENT}; ${W_STATE} (its caches only: (T994 #5) the temperature history and a station file that do not read now throw)` },
  "workers/feeds/src/gauges/score.ts": { n: 3, why: `${W_STATE}; ${W_TORN}` },
  "workers/feeds/src/gauges/skill.ts": { n: 2, why: `${W_STATE}; ${W_TORN}` },
  "workers/feeds/src/guard.ts": { n: 1, why: "the edge rate limiter failing opens (T249): the R2 per-IP gate still holds" },
  "workers/feeds/src/health.ts": { n: 3, why: "a URL that will not parse gets the unknown source's policy (the fetch itself then throws and is counted); freeing a retried connection" },
  "workers/feeds/src/index.ts": { n: 5, why: "a daily job's status file that cannot be read is served as { unreadable: why } (T609 W12); a bad POST body is answered 400; (T739 M2) POST /run/push whose failure record cannot be written says so in its answer (statusError); (T485 step 3) the monthly sources-refresh check's failure becomes the emailed runtiming-refresh-failed event and fails the run (ok: false)" },
  "workers/feeds/src/inseason.ts": { n: 1, why: `${W_STATE} ((T994 #4) the published feed is read through readStored now)` },
  "workers/feeds/src/io.ts": { n: 2, why: `${W_STATE} (the write manifest: unreadable → every file written again); freeing an over-cap body's reader, the 413 being the answer (readCapped, moved here from reports.ts: T994 #30)` },
  "workers/feeds/src/push.ts": { n: 2, why: "(T739) APNs' answer with no JSON body is judged by its status alone (the FCM sender went with Android push, owner 2026-11-16); a send that never reached the service is counted failed with its reason (the send's result, /status, a step error)" },
  "workers/feeds/src/reports.ts": { n: 5, why: `${W_TORN}; ${W_STATE} (the per-IP gate); the edge limiter failing never blocks (the R2 gate holds); a test-report delete the next day's purge tries again (the body reader moved to io.ts: T994 #30)` },
};

const sites = () => files().map((f) => [f, unhandled(read(f), f)] as const).filter(([, u]) => u.length);

describe("no silent fallback (T368): every catch throws, reports, or is listed", () => {
  it("scans the app", () => expect(files().length).toBeGreaterThan(300));

  it("every file's unhandled catch sites are exactly its FINE count (a new one is reported, thrown, or listed)", () => {
    const got = Object.fromEntries(sites().map(([f, u]) => [f, `${u.length} @ ${u.map((s) => s.line).join(",")}`]));
    const want = Object.fromEntries(Object.entries(FINE).map(([f, v]) => [f, v.n]));
    const off = Object.keys({ ...got, ...want }).sort()
      .filter((f) => Number((got[f] ?? "0").split(" ")[0]) !== (want[f] ?? 0))
      .map((f) => `${f}: ${got[f] ?? "0"} unhandled, FINE lists ${want[f] ?? 0}`);
    expect(off).toEqual([]);
  });

  it("every FINE entry says why", () => {
    for (const [f, v] of Object.entries(FINE)) expect([f, v.why.length > 10]).toEqual([f, true]);
  });

  it("the map's own report goes to mapError unless a host passes its own (MapScreen's default)", () => {
    expect(code(read("packages/ui-native/src/MapScreen.tsx"))).toMatch(/onError=\{onError \?\? mapError\}/);
    expect(code(read("packages/ui/src/crashReport.ts"))).toMatch(/export function mapError[\s\S]{0,120}reportFailure\(e\)/);
  });

  it("every link out of the app goes through openLink (a refused open is reported)", () => {
    const raw = files().filter((f) => f !== "packages/ui-native/src/openLink.ts" && /\bLinking\.openURL\(/.test(code(read(f))));
    expect(raw).toEqual([]);
  });
});

describe("the scan itself (mutation pins)", () => {
  it("finds a swallowing try/catch, .catch and two-argument .then", () => {
    const src = [
      "try { a(); } catch { return null; }",
      "try { a(); } catch (e) { console.warn(e); }",
      "p.catch(() => null);",
      "p.then((v) => v, () => undefined);",
    ].join("\n");
    expect(unhandled(src).map((s) => [s.line, s.kind])).toEqual([[1, "try"], [2, "try"], [3, ".catch"], [4, ".then"]]);
  });

  it("passes a handler that throws or reports, and a one-argument .then", () => {
    const src = [
      "try { a(); } catch (e) { reportFailure(e); return null; }",
      "try { a(); } catch (e) { if (x) return; throw e; }",
      "p.catch(reported(null));",
      "p.catch(offlineAs(undefined));",
      "p.then((v) => v, reportFailure);",
      "p.then((v) => v);",
      "x.catch(mapError);",
    ].join("\n");
    expect(unhandled(src)).toEqual([]);
  });

  it("a comment naming catch is not a site, and a site's line is its line in the file", () => {
    expect(unhandled("/* p.catch(() => null)\n */\n// try {} catch {}\nq.catch(() => 1);").map((s) => s.line)).toEqual([4]);
  });

  it("a new swallowing catch in a listed file moves its count (the net fails)", () => {
    const f = "packages/ui/src/regs.ts";
    const before = unhandled(read(f), f).length;
    expect(before).toBe(FINE[f]!.n);
    const mutated = `${read(f)}\nexport const later = (p: Promise<unknown>) => p.catch(() => null);\n`;
    expect(unhandled(mutated, f).length).toBe(before + 1);
  });

  it("a swallowing catch beside a file's listed ones moves its count (async.ts: the quiet read is the one listed; dropping the report from `useAsync` is a second)", () => {
    const f = "packages/ui/src/async.ts";
    expect(FINE[f]!.n).toBe(1);
    expect(unhandled(read(f), f).length).toBe(1);
    expect(unhandled(read(f).replace("reportFailure(e);", ""), f).length).toBe(2);
  });

  it("(T431) the feeds worker is scanned: a 'logged below' catch is named, a logged one passes", () => {
    expect(files().some((f) => f.startsWith("workers/feeds/src/"))).toBe(true);
    const w = "workers/feeds/src/x.ts";
    expect(unhandled("try { await deliver(e); } catch { /* logged below */ }", w).length).toBe(1);
    expect(unhandled("try { await deliver(e); } catch (e) { console.error(String(e)); }", w)).toEqual([]);
    expect(unhandled("try { await deliver(e); } catch (e) { console.error(String(e)); }", "packages/ui/src/x.ts").length).toBe(1);
  });

  it("map handlers count only in the map package", () => {
    expect(unhandled("p.catch(report);", "packages/map/src/x.ts")).toEqual([]);
    expect(unhandled("p.catch(report);", "packages/ui/src/x.ts").length).toBe(1);
  });
});
