/**
 * (T1155) Mapbox counts a monthly user per install. (T1433, owner 2026-12-05: "testing while spending users is okay")
 * every test-bed build is Mapbox: every act that makes a new user (an uninstall, a `pm clear`, a first install) is LOGGED;
 * on the two KEPT devices (n1_pixel_mapbox, n1_iphone_mapbox: never erased) it is refused without a reason, and the
 * sessions never uninstall there. No emulator here.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs, no types
import { monthCount, newUser } from "./testbed/lib/mapbox-users.mjs";
// @ts-expect-error plain .mjs, no types
import { cleanApp, clearData, launch } from "./testbed/lib/device.mjs";

const root = resolve(__dirname, "../..");
const CLI = resolve(__dirname, "testbed/lib/mapbox-users.mjs");
const code = (p: string) => readFileSync(resolve(root, p), "utf8").split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");
const KEYS = ["TESTBED_KEPT_DEVICE", "TESTBED_MAPBOX_NEW_USER", "MAPBOX_USERS_FILE", "TESTBED_APK_FILE", "TESTBED_SERIAL", "TESTBED_MAPBOX_FRESH"] as const;
let saved: Record<string, string | undefined>;
let log: string;

beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  for (const k of KEYS) delete process.env[k];
  log = join(mkdtempSync(join(tmpdir(), "mbx-users-")), "sub", "mapbox-users.tsv");
  process.env.MAPBOX_USERS_FILE = log;
});
afterEach(() => { for (const k of KEYS) if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; });

describe("newUser", () => {
  it("(T1433) off the kept devices every new user is logged, the test bed's reason when none is given", () => {
    const now = new Date("2026-12-05T20:00:00Z");
    expect(newUser("clean app", undefined, now)).toBe(1);
    expect(readFileSync(log, "utf8")).toBe("2026-12-05T20:00:00.000Z\ttest bed (owner 2026-12-05: spending users is okay)\tclean app\n");
  });
  it("on a kept device, without a reason it is refused, naming the device, the count and the way out", () => {
    process.env.TESTBED_KEPT_DEVICE = "n1_pixel_mapbox";
    expect(() => newUser("clean app")).toThrow(/NEW Mapbox monthly user on the kept device n1_pixel_mapbox \(0 logged this month\).*TESTBED_MAPBOX_NEW_USER/);
    expect(() => newUser("clean app", "   ")).toThrow(/NEW Mapbox monthly user/);
    expect(() => readFileSync(log, "utf8")).toThrow(/ENOENT/);
  });
  it("with a reason it is logged (time, reason, what) and counted", () => {
    process.env.TESTBED_KEPT_DEVICE = "n1_pixel_mapbox";
    const now = new Date("2026-12-03T20:00:00Z");
    expect(newUser("clean app", "first\tinstall", now)).toBe(1);
    expect(newUser("pm clear", "again", now)).toBe(2);
    expect(readFileSync(log, "utf8")).toBe("2026-12-03T20:00:00.000Z\tfirst install\tclean app\n"
      + "2026-12-03T20:00:00.000Z\tagain\tpm clear\n");
  });
  it("the month's count leaves other months out", () => {
    newUser("a", "r", new Date("2026-11-30T23:00:00Z"));
    newUser("b", "r", new Date("2026-12-01T01:00:00Z"));
    expect(monthCount(new Date("2026-12-15T00:00:00Z"))).toBe(1);
  });
});

describe("the device helpers refuse a wipe on the kept device before touching the phone", () => {
  it("cleanApp and clearData", () => {
    process.env.TESTBED_KEPT_DEVICE = "n1_pixel_mapbox";
    process.env.TESTBED_SERIAL = "emulator-0";      // never reached: the refusal comes first
    const apk = join(mkdtempSync(join(tmpdir(), "mbx-apk-")), "a.apk");
    writeFileSync(apk, "");
    process.env.TESTBED_APK_FILE = apk;
    expect(() => cleanApp()).toThrow(/clean app \(uninstall \+ install\) would make a NEW Mapbox monthly user/);
    expect(() => clearData()).toThrow(/pm clear would make a NEW Mapbox monthly user/);
  });
  it("the session's fresh first install is used once (asked of the phone), never twice", () => {
    process.env.TESTBED_KEPT_DEVICE = "n1_pixel_mapbox";
    process.env.TESTBED_SERIAL = "emulator-0";      // no such phone: asking it throws, so the fresh path was taken
    const apk = join(mkdtempSync(join(tmpdir(), "mbx-apk-")), "a.apk");
    writeFileSync(apk, "");
    process.env.TESTBED_APK_FILE = apk;
    process.env.TESTBED_MAPBOX_FRESH = "1";
    expect(() => cleanApp()).toThrow(/adb|emulator-0|ENOENT|spawn/);
    expect(process.env.TESTBED_MAPBOX_FRESH).toBe("");
    expect(() => cleanApp()).toThrow(/would make a NEW Mapbox monthly user/);
  });
  it("the app opened (launch) or a scenario over: the fresh install is fresh no more", () => {
    process.env.TESTBED_KEPT_DEVICE = "n1_pixel_mapbox";
    process.env.TESTBED_SERIAL = "emulator-0";
    process.env.TESTBED_MAPBOX_FRESH = "1";
    expect(() => launch()).toThrow();               // no such phone; the flag is cleared before asking it
    expect(process.env.TESTBED_MAPBOX_FRESH).toBe("");
    const run = readFileSync(resolve(__dirname, "testbed/run.mjs"), "utf8");
    const end = run.indexOf("ctx.rec.ms = Date.now() - t0;");
    expect(run.slice(end, end + 400)).toMatch(/process\.env\.TESTBED_MAPBOX_FRESH = '';/);
  });
});

describe("the CLI session.sh calls", () => {
  const run = (args: string[], env: Record<string, string>) =>
    spawnSync(process.execPath, [CLI, ...args], { env: { PATH: process.env.PATH!, MAPBOX_USERS_FILE: log, ...env }, encoding: "utf8" });
  it("new: on a kept device refused (exit 1) without a reason, logged with one; elsewhere logged; count prints it", () => {
    const no = run(["new", "first install"], { TESTBED_KEPT_DEVICE: "n1_pixel_mapbox" });
    expect(no.status).toBe(1);
    expect(no.stderr).toMatch(/testbed: first install would make a NEW Mapbox monthly user/);
    const yes = run(["new", "first install"], { TESTBED_KEPT_DEVICE: "n1_pixel_mapbox", TESTBED_MAPBOX_NEW_USER: "the one emulator's first" });
    expect(yes.status).toBe(0);
    expect(yes.stdout.trim()).toBe("1");
    expect(run(["new", "fresh install on n1_pixel"], {}).stdout.trim()).toBe("2");
    expect(run(["count"], {}).stdout.trim()).toBe("2");
  });
});

describe("session.sh keeps one install on the kept emulator", () => {
  const sh = code("app/tools/testbed/session.sh");
  it("the kept emulator is chosen by its name and keeps its disk (no snapshot); any other keeps the throwaway disk", () => {
    expect(sh).toMatch(/KEPT_AVD=\$\{TESTBED_MAPBOX_AVD:-n1_pixel_mapbox\}\nif \[\[ \$AVD == "\$KEPT_AVD" \]\]; then KEPT=1; else KEPT=; fi/);
    expect(sh).toMatch(/if \[\[ -n \$KEPT \]\]; then\s+SNAP=\(-no-snapshot\)\s+else\s+SNAP=\(-no-snapshot-save\)/);
    expect(sh).toMatch(/emulator -avd "\$AVD" -port "\$PORT" -no-window -no-audio -no-boot-anim "\$\{SNAP\[@\]\}"/);
  });
  it("the kept emulator is never uninstalled; a first install there goes through the log; the month's count is printed", () => {
    const at = sh.indexOf("uninstall ca.canifishthis.app");
    const gate = sh.lastIndexOf("if [[ -z $KEPT ]]; then", at);
    expect(gate).toBeGreaterThan(0);
    expect(sh.slice(gate, at)).not.toMatch(/\bfi\b/);
    expect(sh.split("\n").filter((l) => /uninstall ca\.canifishthis\.app/.test(l))).toHaveLength(1);
    expect(sh).toMatch(/export TESTBED_KEPT_DEVICE=\$AVD\n\s+if ! adb -s "\$SERIAL" shell pm path ca\.canifishthis\.app[^\n]*; then\s+node "\$HERE\/lib\/mapbox-users\.mjs" new "first install on \$AVD" >\/dev\/null \|\| exit 1\s+export TESTBED_MAPBOX_FRESH=1/);
    expect(sh).toMatch(/mapbox-users\.mjs" new "fresh install on \$AVD"/);
    expect(sh).toMatch(/Mapbox users this month[^\n]*mapbox-users\.mjs" count/);
  });
  it("(T1433) the kept emulator is the default, and --fresh on it is refused before anything runs", () => {
    expect(sh).toMatch(/AVD=\$\{TESTBED_AVD:-n1_pixel_mapbox\}/);
    const env = { ...process.env };
    delete env.TESTBED_AVD; delete env.TESTBED_MAPBOX_AVD;
    const r = spawnSync("bash", [resolve(__dirname, "testbed/session.sh"), "--fresh"], { encoding: "utf8", env });
    expect([r.status, r.stderr]).toEqual([2, "session.sh: --fresh would uninstall the app on the kept n1_pixel_mapbox: a NEW monthly user; refused\n"]);
  });
  it("an emulator already up is used only when it is this run's AVD, before any install", () => {
    // (T1493) asked twice: before the APK build, and again at the boot, where the emulator is used
    expect(sh.indexOf("phone_ours || exit 1")).toBeLessThan(sh.indexOf('log "building the APK"'));
    const up = sh.lastIndexOf('if adb devices | grep -q "^$SERIAL"; then');
    const check = sh.indexOf("phone_ours || exit 1", up);
    expect(up).toBeGreaterThan(0);
    expect(check).toBeGreaterThan(up);
    expect(sh).toContain('source "$HERE/lib/phone-ours.sh"');
    const ours = readFileSync(resolve(__dirname, "testbed/lib/phone-ours.sh"), "utf8");
    expect(ours).toMatch(/up=\$\(adb -s "\$SERIAL" emu avd name[^\n]*\n\s+\[\[ \$up == "\$AVD" \]\] \|\| \{[^}]*return 1; \}/);
    expect(check).toBeLessThan(sh.indexOf("uninstall ca.canifishthis.app"));
    expect(sh.indexOf("SNAP=(-no-snapshot)")).toBeLessThan(up);   // the kept AVD is known before the check
  });
});

describe("the kept iOS simulator (T1417, owner 2026-12-05: n1_iphone_mapbox, never erased)", () => {
  const sh = readFileSync(resolve(__dirname, "testbed/session-ios.sh"), "utf8");
  it("--fresh is refused on it before anything runs", () => {
    const r = spawnSync("bash", [resolve(__dirname, "testbed/session-ios.sh"), "--fresh"], { encoding: "utf8", env: { ...process.env, TESTBED_SIM: "n1_iphone_mapbox" } });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/--fresh would uninstall the app on the kept n1_iphone_mapbox: a NEW monthly user; refused/);
  });
  it("(T1433) it is the default: --fresh with no device named is refused", () => {
    const env = { ...process.env };
    delete env.TESTBED_SIM;
    const r = spawnSync("bash", [resolve(__dirname, "testbed/session-ios.sh"), "--fresh"], { encoding: "utf8", env });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/--fresh would uninstall the app on the kept n1_iphone_mapbox: a NEW monthly user; refused/);
  });
  it("(T1433) --engine is gone, refused by name", () => {
    const r = spawnSync("bash", [resolve(__dirname, "testbed/session-ios.sh"), "--engine", "mapbox"], { encoding: "utf8" });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/--engine was removed \(T1433\)/);
  });
  it("it installs the -mapbox app, never erases or deletes, uninstalls only behind --fresh, and logs a first install", () => {
    expect(sh).toMatch(/APP="\$ROOT\/app\/dist\/ios-sim\/canifishthis-mapbox\.app"/);
    expect(sh).toMatch(/KEPT_SIM=n1_iphone_mapbox/);
    expect(sh).not.toMatch(/simctl (erase|delete)|\$SIMCTL (erase|delete)/);
    expect(sh).toMatch(/mapbox-users\.mjs" new "first install/);
    const lines = sh.split("\n").filter((l) => /SIMCTL uninstall/.test(l));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^\(\( FRESH \)\)/);                 // only behind --fresh, which the kept simulator refuses
  });
});
