#!/usr/bin/env node
// (T1367 part 2) THE RELEASE GATE'S VERDICT. `scripts/release-gate.sh` runs saved-spots, spots, new-screens, explore and crash
// on the release APK (R8 on) and hands the run folder here. A STOP is any of: a scenario or step that failed, an app crash
// the runner caught (`APP CRASHED`), a `FATAL EXCEPTION` or `ANR in <app>` in the device's log kept before the crash scenario,
// or the app's own exit-record line (`[crash-reports] sent N exit record(s) …(CRASH,ANR,…)`, the system's record of an earlier run's death; "NativeExit" is only the name the server files it under) in an app log of any scenario but `crash` (that one kills the app on purpose, so its log is not read for
// them; its own result still counts).
//
//   node app/tools/testbed/release-gate.mjs <run folder>        prints the reasons, then PASS or FAIL; exit 1 on FAIL
import fs from 'node:fs';
import path from 'node:path';

const APP_ID = 'ca.canifishthis.app';
/** the scenarios the gate needs (T1367 part 2); a missing one is a FAIL, never a skipped check */
export const GATE_SCENARIOS = ['saved-spots', 'spots', 'new-screens', 'crash'];

/** The reasons to stop, from the run's report.json (object), the device log text, and the app logs ({ scenarioId: text }). */
export function gateProblems({ report, deviceLog = '', appLogs = {}, need = GATE_SCENARIOS }) {
  const out = [];
  for (const id of need) {
    const s = report.scenarios?.find((x) => x.id === id);
    if (!s) out.push(`scenario ${id} did not run`);
    else if (s.result !== 'pass') out.push(`scenario ${id}: ${s.result}${s.findings?.length ? ` (${s.findings[0].slice(0, 160)})` : ''}`);
  }
  for (const s of report.scenarios ?? []) for (const st of s.steps ?? []) if (/APP CRASHED/.test(st.error ?? '')) out.push(`${s.id} / ${st.title}: ${st.error.slice(0, 200)}`);
  const lines = deviceLog.split('\n');
  const fatal = lines.findIndex((l, i) => /FATAL EXCEPTION/.test(l) && lines.slice(i, i + 4).some((x) => x.includes(APP_ID)));
  if (fatal >= 0) out.push(`FATAL EXCEPTION in the device log: ${lines.slice(fatal, fatal + 4).map((l) => l.replace(/^.*?E AndroidRuntime:\s*/, '')).join(' / ').slice(0, 300)}`);
  const anr = lines.find((l) => new RegExp(`ANR in ${APP_ID.replace(/\./g, '\\.')}`).test(l));
  if (anr) out.push(`ANR: ${anr.trim().slice(0, 200)}`);
  for (const [id, text] of Object.entries(appLogs)) {
    const m = id === 'crash' ? null : /\[crash-reports\] sent[^\n]*in the system's record \(([^)]*\b(?:CRASH|CRASH_NATIVE|ANR)\b[^)]*)\)/.exec(text);
    if (m) out.push(`NativeExit: the system recorded an app death (${m[1]}) in the app log of ${id}`);
  }
  return out;
}

/** Reads a run folder: report.json, device-log.txt (the inner script's dump before the crash scenario), app-log-<id>.txt. */
export function readRun(dir) {
  const report = JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8'));
  const read = (f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return null; } };
  const deviceLog = read('device-log.txt');
  if (!deviceLog || !deviceLog.trim()) throw new Error(`${dir}/device-log.txt is ${deviceLog === null ? 'missing' : 'empty'}: the gate cannot say there was no FATAL EXCEPTION or ANR without it`);
  const appLogs = Object.fromEntries(fs.readdirSync(dir).filter((f) => /^app-log-.+\.txt$/.test(f)).map((f) => [f.slice(8, -4), read(f)]));
  return { report, deviceLog, appLogs };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const dir = process.argv[2];
  if (!dir) { console.error('usage: release-gate.mjs <run folder>'); process.exit(2); }
  const problems = gateProblems(readRun(dir));
  for (const p of problems) console.log(`STOP ${p}`);
  console.log(problems.length ? `release-gate: FAIL (${problems.length}) → ${dir}/index.html` : `release-gate: PASS → ${dir}/index.html`);
  process.exit(problems.length ? 1 : 0);
}
