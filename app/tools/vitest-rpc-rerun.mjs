#!/usr/bin/env node
/**
 * (T1493 B2) THE WHOLE VITEST SUITE, RUN ONCE MORE ONLY FOR THE WORKER RPC TIMEOUT WITH EVERY TEST PASSED.
 *
 *   node tools/vitest-rpc-rerun.mjs [--json-out <report.json>] [vitest run args…]
 *
 * vitest fails a run on `[vitest-worker]: Timeout calling "onTaskUpdate"` (or any RPC name) when its main process fell
 * behind its workers, even when every test passed (T1041, T1493 B1). Plan step 1 (owner 2026-12-09): that case, and only
 * that case, runs once more. Any failed test, failed file, or other error: the first run's exit, no rerun. A run that
 * fails again exits with its code; there is no third run. Both runs' outcomes are printed, so a rerun is never silent.
 * Never for G14's tests (regs answers, DFO wording, goldens, follows): those are pytest and never reach here, and even a
 * vitest test that failed is never rerun: only a run with zero failed tests qualifies.
 */
import { spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RPC = /\[vitest-worker\]: Timeout calling "[A-Za-z]+"/g;
const ERRORS = /^\s*Errors\s+(\d+) errors?\b/m;
// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;]*m/g;

/**
 * Whether a failed run qualifies for the one rerun: the JSON report counts no failed test and no failed file, and every
 * error the summary counts is a worker RPC timeout. `json` is vitest's JSON report (null: none written), `log` the output.
 */
export function onlyRpcTimeout(json, coloured) {
  if (!json || json.numFailedTests !== 0 || json.numFailedTestSuites !== 0) return false;
  // (W69 review) vitest colours its summary on CI even through a pipe: `ESC[2m Errors ESC[22m ESC[1mESC[31m1 error…`
  const log = coloured.replace(ANSI, "");
  if ((json.testResults ?? []).some((f) => f.status === "failed")) return false;
  const counted = ERRORS.exec(log);
  const rpc = (log.match(RPC) ?? []).length;
  return counted !== null && rpc > 0 && Number(counted[1]) === rpc;
}

/**
 * (T1493 A, item 4) The tool's own flag, taken out of the vitest args: `--json-out <path>` copies the deciding run's JSON
 * report there (CI's leg keeps it for the `--ran` proof and the timings; this tool's own `--outputFile.json` would
 * otherwise win over a caller's). The path is the caller's (relative to its working directory).
 */
export function splitArgs(argv) {
  const args = [];
  let jsonOut = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--json-out") {
      if (i + 1 >= argv.length) throw new Error("vitest-rpc-rerun: --json-out needs a path");
      jsonOut = argv[++i];
    } else if (argv[i].startsWith("--json-out=")) jsonOut = argv[i].slice("--json-out=".length);
    else args.push(argv[i]);
  }
  return { args, jsonOut };
}

/** One vitest run, its output streamed as it comes (a leg cut off by its timeout still shows how far it got). */
function run(args, dir, n) {
  const out = join(dir, `report-${n}.json`);
  return new Promise((done) => {
    const child = spawn("pnpm", ["exec", "vitest", "run", ...args, "--reporter=default", "--reporter=json", `--outputFile.json=${out}`],
      { cwd: fileURLToPath(new URL("..", import.meta.url)), stdio: ["inherit", "pipe", "pipe"] });
    const log = [];
    child.stdout.on("data", (b) => { process.stdout.write(b); log.push(b.toString()); });
    child.stderr.on("data", (b) => { process.stderr.write(b); log.push(b.toString()); });
    child.on("error", (e) => { log.push(String(e)); });
    child.on("close", (code) => {
      let json = null;
      // a missing or cut-off report is no report (never a pass: it cannot qualify for the rerun, and `keep` copies none)
      try { json = JSON.parse(readFileSync(out, "utf8")); } catch { json = null; }
      done({ code: code ?? 1, json, log: log.join(""), out });
    });
  });
}

/** The run, and the one rerun when it qualifies: the exit code to end with. */
async function main(argv) {
  const { args, jsonOut } = splitArgs(argv);
  // (W69 review) an older report at the path must not stand in for this run's when this run writes none
  if (jsonOut) rmSync(resolve(jsonOut), { force: true });
  const dir = mkdtempSync(join(tmpdir(), "vitest-rpc-"));
  const keep = (r) => { if (jsonOut && existsSync(r.out)) copyFileSync(r.out, resolve(jsonOut)); return r.code; };
  try {
    const first = await run(args, dir, 1);
    if (first.code === 0 || !onlyRpcTimeout(first.json, first.log)) return keep(first);
    console.log("vitest-rpc-rerun: every test passed; the only error was the worker RPC timeout (T1493): running once more");
    const second = await run(args, dir, 2);
    console.log(`vitest-rpc-rerun: the second run exited ${second.code}`);
    return keep(second);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/**
 * (W69 review) Is this module the script node was asked to run? Both sides resolved (a symlinked checkout, a space in
 * the path): a guard that compares raw strings fails OPEN, running nothing and exiting 0.
 */
export function isMain(moduleUrl, argv1) {
  if (!argv1) return false;
  try { return realpathSync(fileURLToPath(moduleUrl)) === realpathSync(argv1); } catch { return false; }
}

if (isMain(import.meta.url, process.argv[1])) process.exitCode = await main(process.argv.slice(2));
