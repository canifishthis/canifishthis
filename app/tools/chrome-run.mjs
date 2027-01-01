/**
 * THE ONE WAY A TOOL STARTS HEADLESS CHROME, so that it always goes away with the run. A Chrome started by a bare `spawn`
 * outlives a script stopped by a test's timeout, Ctrl-C or a kill: 22 were left on the owner's Mac, and macOS handed a
 * clicked link to one of them, off screen (2026-12-31).
 *
 *   const chrome = startChrome(path, "my-tool-", [...flags, url], { stdio });   // .proc, .profile
 *   try { … } finally { await chrome.close(); }
 *
 * Each Chrome gets its own temporary profile and a guard: this file, run as a process of its own that waits on a pipe from
 * the run. The pipe closes on `close()` and also when the run dies in any way, SIGKILL included; the guard then ends every
 * process started with exactly that profile and deletes the profile. Chrome is only ever found by that folder, a fresh
 * mkdtemp name, never by its own name: the owner's Chrome runs on the same Mac. By folder and not by process number, since
 * a Chrome that restarts itself (`--restart`) has a new number and the same folder.
 */
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The process numbers in `ps` lines (`pid command`) whose `--user-data-dir` is exactly one of `dirs`. */
export function pidsOfProfile(ps, dirs) {
  return ps.split("\n").flatMap((line) => {
    const m = /^\s*(\d+)\s(.*)$/.exec(line);
    return m && dirs.some((d) => `${m[2]} `.includes(` --user-data-dir=${d} `)) ? [Number(m[1])] : [];
  });
}

export function startChrome(path, prefix, args, { stdio }) {
  const profile = mkdtempSync(join(tmpdir(), prefix));
  // the guard first, so there is no moment with a Chrome and no guard; `detached`: Ctrl-C in the terminal does not reach it
  const guard = spawn(process.execPath, [SELF, profile, realpathSync(profile)], { detached: true, stdio: ["pipe", "ignore", "inherit"] });
  const guardGone = new Promise((r) => { guard.once("exit", r); });
  guard.stdin.on("error", () => {});   // a guard that died: close() reports it by its exit code
  guard.stdin.unref();
  guard.unref();
  const proc = spawn(path, ["--headless=new", `--user-data-dir=${profile}`, ...args], { stdio });
  const procGone = proc.pid === undefined ? Promise.resolve() : new Promise((r) => { proc.once("exit", r); });
  let closing = null;
  const close = () => (closing ??= (async () => {
    guard.ref();
    proc.kill();
    guard.stdin.end();
    const code = await guardGone;
    if (code !== 0) console.error(`chrome-run: the guard of ${profile} ended with ${code}: its Chrome or its folder may be left`);
    proc.kill("SIGKILL");   // does nothing once it has exited
    await procGone;
  })());
  return { proc, profile, close };
}

/** For a script only ever started by a test: it ends when that test's process is gone, which would have ended it at its timeout. */
export function endWithParent() {
  const parent = process.ppid;
  setInterval(() => { if (process.ppid !== parent) process.exit(1); }, 500).unref();
}

/** The guard: waits for the run to end, then ends the profile's processes (TERM, KILL after 3 s) and deletes the folder. */
async function guard(dirs) {
  const [profile] = dirs;   // and its real path: macOS's /var/… is /private/var/…
  await new Promise((r) => { process.stdin.on("end", r).on("error", r).resume(); });
  const t0 = Date.now();
  // none twice in a row: a Chrome just being started, or restarting itself, can be missing from one look
  for (let none = 0; none < 2;) {
    const pids = pidsOfProfile(execFileSync("ps", ["-axww", "-o", "pid=,command="], { encoding: "utf8", maxBuffer: 1 << 28 }), dirs);
    none = pids.length ? 0 : none + 1;
    if (pids.length && Date.now() - t0 > 15000) throw new Error(`chrome-run: still running with ${profile}: ${pids.join(", ")}`);
    for (const pid of pids) {
      try { process.kill(pid, Date.now() - t0 > 3000 ? "SIGKILL" : "SIGTERM"); } catch (e) { if (e.code !== "ESRCH") throw e; }
    }
    await sleep(100);
  }
  rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

if (process.argv[1] && realpathSync(process.argv[1]) === SELF) await guard(process.argv.slice(2));
