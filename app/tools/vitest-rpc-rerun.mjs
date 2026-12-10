#!/usr/bin/env node
/**
 * (T1493 B2) THE WHOLE VITEST SUITE, RUN ONCE MORE ONLY FOR THE WORKER RPC TIMEOUT WITH EVERY TEST PASSED.
 *
 *   node tools/vitest-rpc-rerun.mjs [vitest run args…]
 *
 * vitest fails a run on `[vitest-worker]: Timeout calling "onTaskUpdate"` (or any RPC name) when its main process fell
 * behind its workers, even when every test passed (T1041, T1493 B1). Plan step 1 (owner 2026-12-09): that case, and only
 * that case, runs once more. Any failed test, failed file, or other error: the first run's exit, no rerun. A run that
 * fails again exits with its code; there is no third run. Both runs' outcomes are printed, so a rerun is never silent.
 * Never for G14's tests (regs answers, DFO wording, goldens, follows): those are pytest and never reach here, and even a
 * vitest test that failed is never rerun: only a run with zero failed tests qualifies.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const RPC = /\[vitest-worker\]: Timeout calling "[A-Za-z]+"/g;
const ERRORS = /^\s*Errors\s+(\d+) errors?\b/m;

/**
 * Whether a failed run qualifies for the one rerun: the JSON report counts no failed test and no failed file, and every
 * error the summary counts is a worker RPC timeout. `json` is vitest's JSON report (null: none written), `log` the output.
 */
export function onlyRpcTimeout(json, log) {
  if (!json || json.numFailedTests !== 0 || json.numFailedTestSuites !== 0) return false;
  if ((json.testResults ?? []).some((f) => f.status === "failed")) return false;
  const counted = ERRORS.exec(log);
  const rpc = (log.match(RPC) ?? []).length;
  return counted !== null && rpc > 0 && Number(counted[1]) === rpc;
}

function run(args, dir, n) {
  const out = join(dir, `report-${n}.json`);
  const r = spawnSync("pnpm", ["exec", "vitest", "run", ...args, "--reporter=default", "--reporter=json", `--outputFile.json=${out}`],
    { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8", maxBuffer: 1 << 30 });
  process.stdout.write(r.stdout ?? ""); process.stderr.write(r.stderr ?? "");
  let json = null;
  try { json = JSON.parse(readFileSync(out, "utf8")); } catch (e) { if (e.code !== "ENOENT") throw e; }
  return { code: r.status ?? 1, json, log: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
}

/** The run, and the one rerun when it qualifies: the exit code to end with. */
function main(args) {
  const dir = mkdtempSync(join(tmpdir(), "vitest-rpc-"));
  try {
    const first = run(args, dir, 1);
    if (first.code === 0 || !onlyRpcTimeout(first.json, first.log)) return first.code;
    console.log("vitest-rpc-rerun: every test passed; the only error was the worker RPC timeout (T1493): running once more");
    const second = run(args, dir, 2);
    console.log(`vitest-rpc-rerun: the second run exited ${second.code}`);
    return second.code;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = main(process.argv.slice(2));
