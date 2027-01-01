// A tool's headless Chrome and its temporary profile go away with the run, however the run ends; no other Chrome is touched
import { execFileSync, spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs tool, no types
import { pidsOfProfile, startChrome } from "./chrome-run.mjs";

const TOOLS = join(process.cwd(), "tools");   // vitest runs in app/
const dir = mkdtempSync(join(tmpdir(), "chrome-run-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** A stand-in for Chrome: keeps its arguments, as Chrome does; `stubborn` ignores TERM */
const fake = (name: string, body = "") => {
  const f = join(dir, name);
  writeFileSync(f, `#!/bin/sh\n${body}\nwhile :; do sleep 0.1; done\n`);
  chmodSync(f, 0o755);
  return f;
};
const chrome = fake("chrome"), stubborn = fake("stubborn", "trap '' TERM INT");

const alive = (profile: string): number[] => pidsOfProfile(execFileSync("ps", ["-axww", "-o", "pid=,command="], { encoding: "utf8" }), [profile]);
const until = async (what: string, ok: () => boolean, ms = 10000) => {
  for (const t0 = Date.now(); !ok(); await new Promise((r) => setTimeout(r, 50))) if (Date.now() - t0 > ms) throw new Error(`timed out: ${what}`);
};

/** A run in its own process that starts a Chrome, says its profile and then does `then` */
async function run(then: string, { path = chrome, detached = false } = {}) {
  const code = `import { startChrome } from ${JSON.stringify(join(TOOLS, "chrome-run.mjs"))};
    const c = startChrome(${JSON.stringify(path)}, "chrome-run-test-", [], { stdio: "ignore" });
    process.stdout.write(c.profile + "\\n"); ${then}`;
  const proc = spawn(process.execPath, ["--input-type=module", "-e", code], { detached, stdio: ["ignore", "pipe", "ignore"] });
  const exited = new Promise((r) => { proc.once("exit", r); });
  const profile = await new Promise<string>((r) => { proc.stdout.once("data", (d) => r(String(d).trim())); });
  return { proc, profile, exited };
}
const gone = (profile: string) => until(`${profile} is gone`, () => !alive(profile).length && !existsSync(profile));

describe("startChrome", () => {
  it("close() ends its Chrome and deletes its profile; a second close() is the same one", async () => {
    const c = startChrome(chrome, "chrome-run-test-", [], { stdio: "ignore" });
    await until("it runs", () => alive(c.profile).length === 1);
    await Promise.all([c.close(), c.close()]);
    expect(alive(c.profile)).toEqual([]);
    expect(existsSync(c.profile)).toBe(false);
  });

  it("close() ends a Chrome that ignores TERM", async () => {
    const c = startChrome(stubborn, "chrome-run-test-", [], { stdio: "ignore" });
    await until("it runs", () => alive(c.profile).length === 1);
    await c.close();
    expect(alive(c.profile)).toEqual([]);
  });

  it("close() returns when Chrome is already gone, and ends the one that took its place on the same profile", async () => {
    const c = startChrome(chrome, "chrome-run-test-", [], { stdio: "ignore" });
    await until("it runs", () => alive(c.profile).length === 1);
    const first = new Promise((r) => { c.proc.once("exit", r); });
    spawn(chrome, [`--user-data-dir=${c.profile}`, "--restart"], { stdio: "ignore" });
    await until("the second runs", () => alive(c.profile).length === 2);
    c.proc.kill();
    await first;
    await c.close();
    expect(alive(c.profile)).toEqual([]);
  });

  it.each(["SIGTERM", "SIGINT", "SIGHUP", "SIGKILL"] as const)("a run ended by %s leaves nothing", async (signal) => {
    const r = await run("setInterval(() => {}, 1000);");
    await until("it runs", () => alive(r.profile).length === 1);
    r.proc.kill(signal);
    await r.exited;
    await gone(r.profile);
  });

  it("Ctrl-C, which reaches the run's whole process group, leaves nothing", async () => {
    const r = await run("setInterval(() => {}, 1000);", { path: stubborn, detached: true });
    await until("it runs", () => alive(r.profile).length === 1);
    process.kill(-r.proc.pid!, "SIGINT");
    await r.exited;
    await gone(r.profile);
  });

  it("a profile deleted before the guard is up still takes its Chrome with it", async () => {
    const r = await run("(await import('node:fs')).rmSync(c.profile, { recursive: true }); process.exit(1);");
    await r.exited;
    await gone(r.profile);
  });

  it("a measure script that hangs ends with the test process that started it", async () => {
    const pidFile = join(dir, "pid");
    const hangs = `import { writeFileSync } from "node:fs"; import { endWithParent } from ${JSON.stringify(join(TOOLS, "chrome-run.mjs"))};
      endWithParent(); setInterval(() => {}, 1000); writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));`;
    const parent = spawn(process.execPath, ["-e", `require("node:child_process").execFileSync(process.execPath, ["--input-type=module", "-e", ${JSON.stringify(hangs)}])`], { stdio: "ignore" });
    await until("it hangs", () => existsSync(pidFile) && readFileSync(pidFile, "utf8") !== "");
    const pid = Number(readFileSync(pidFile, "utf8"));
    parent.kill("SIGKILL");
    await until("it ends", () => { try { process.kill(pid, 0); return false; } catch { return true; } });
  });

  it.each([["an uncaught error", "throw new Error('x');"], ["process.exit", "process.exit(1);"]])("a run ended by %s leaves nothing", async (_what, then) => {
    const r = await run(then);
    await r.exited;
    await gone(r.profile);
  });

  it("another Chrome, whose profile only begins with the same name, stays", async () => {
    const c = startChrome(chrome, "chrome-run-test-", [], { stdio: "ignore" });
    const other = `${c.profile}2`;
    mkdirSync(other);
    const theirs = spawn(chrome, [`--user-data-dir=${other}`], { stdio: "ignore" });
    try {
      await until("both run", () => alive(c.profile).length === 1 && alive(other).length === 1);
      await c.close();
      expect(alive(other)).toEqual([theirs.pid]);
      expect(existsSync(other)).toBe(true);
    } finally { theirs.kill("SIGKILL"); rmSync(other, { recursive: true, force: true }); }
  });
});

it("pidsOfProfile takes the exact profile only", () => {
  const ps = ["  11 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "  12 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome --headless=new --user-data-dir=/tmp/regs-web-abc about:blank",
    "  13 Chrome --restart --user-data-dir=/private/tmp/regs-web-abc", "  14 Chrome --user-data-dir=/tmp/regs-web-abcd", "  15 node chrome-run.mjs /tmp/regs-web-abc", ""].join("\n");
  expect(pidsOfProfile(ps, ["/tmp/regs-web-abc", "/private/tmp/regs-web-abc"])).toEqual([12, 13]);
});

it("no other tool starts a headless Chrome of its own", () => {
  const own = readdirSync(TOOLS, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(mjs|ts)$/.test(f) && !f.includes("node_modules") && f !== "chrome-run.test.ts")
    .filter((f) => /["'`]--headless|["'`]--user-data-dir/.test(readFileSync(join(TOOLS, f), "utf8")));
  expect(own).toEqual(["chrome-run.mjs"]);
});
