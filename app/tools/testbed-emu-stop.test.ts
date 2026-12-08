/**
 * (T1450) The test bed stops an emulator it started with a disk sync and a clean power-off BEFORE any kill: a bare
 * `adb emu kill` soon after an install lost the app on the kept n1_pixel_mapbox (the next cold boot's `pm path` was
 * empty). `lib/emu-stop.sh` is run here against a fake `adb` (it logs its calls) and a `sleep` standing in for the
 * emulator. No emulator here.
 */
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const LIB = resolve(__dirname, "testbed/lib/emu-stop.sh");
const SESSION = resolve(__dirname, "testbed/session.sh");

// the fake adb: logs each call; `reboot -p` powers the fake emulator off (FAKE_OFF=1), `emu kill` always kills it;
// `shell sync` hangs when FAKE_SYNC_HANG=1, hangs ignoring TERM when FAKE_SYNC_DEAF=1, reads stdin when FAKE_SYNC_CAT=1
const FAKE_ADB = `#!/bin/bash
echo "$*" >>"$FAKE_DIR/calls"
case "$*" in
  *"shell sync")
    [[ -n \${FAKE_SYNC_HANG:-} ]] && exec sleep 60
    [[ -n \${FAKE_SYNC_DEAF:-} ]] && { trap '' TERM; sleep 60; }
    [[ -n \${FAKE_SYNC_CAT:-} ]] && exec cat ;;
  *"shell reboot -p") [[ -n \${FAKE_OFF:-} ]] && kill "$(cat "$FAKE_DIR/pid")" ;;
  *"emu kill") kill "$(cat "$FAKE_DIR/pid")" ;;
esac
exit 0
`;

function stop(env: Record<string, string>, { tty = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "emu-stop-"));
  writeFileSync(join(dir, "adb"), FAKE_ADB);
  chmodSync(join(dir, "adb"), 0o755);
  writeFileSync(join(dir, "calls"), "");
  const script = `${tty ? "set -m\n" : ""}log() { echo "LOG $*"; }
source "${LIB}"
sleep 120 & pid=$!
echo $pid >"$FAKE_DIR/pid"
emu_stop emulator-5580 $pid
kill -0 $pid 2>/dev/null && { echo ALIVE; kill $pid; } || echo GONE`;
  const t0 = Date.now();
  // tty: bash under a pseudo-terminal with job control, as session.sh's cleanup on the owner's terminal. script(1) differs:
  // BSD/macOS takes the command as its trailing arguments; util-linux (CI's Linux runner) takes one string after -c (the
  // script rides in the environment, so nothing is quoted twice) and -e returns the child's status
  const [cmd, argv] = !tty ? ["bash", ["-c", script]]
    : process.platform === "darwin" ? ["script", ["-q", "/dev/null", "bash", "-c", script]]
    : ["script", ["-q", "-e", "-c", 'bash -c "$EMU_STOP_SCRIPT"', "/dev/null"]];
  const r = spawnSync(cmd, argv as string[], {
    encoding: "utf8", timeout: 60_000, stdio: ["ignore", "pipe", "pipe"],   // script(1) needs a stdin it can ioctl or /dev/null
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, FAKE_DIR: dir, EMU_STOP_WAIT_S: "3", EMU_STOP_KILL_S: "0",
           EMU_STOP_SCRIPT: script, ...env },
  });
  // the harness itself ran (a script(1) that refused its arguments prints nothing, which must not read as a stop that hung)
  if (tty && r.signal === null && !/LOG /.test(r.stdout)) throw new Error(`script(1) harness did not run: ${r.stderr.trim()}`);
  return { out: r.stdout.replace(/\r/g, ""), rc: r.status, ms: Date.now() - t0, calls: readFileSync(join(dir, "calls"), "utf8").trim().split("\n") };
}

describe("emu_stop (T1450): sync, a clean power-off, the kill only as a fallback", () => {
  it("syncs, then powers off; an emulator that goes is never killed", () => {
    const r = stop({ FAKE_OFF: "1" });
    expect(r.calls).toEqual(["-s emulator-5580 shell sync", "-s emulator-5580 shell reboot -p"]);
    expect(r.out).toMatch(/LOG disk sync: done\n/);
    expect(r.out).toMatch(/LOG power-off asked \(reboot -p rc 0\)\nLOG emulator powered off cleanly \(\d s\)\n/);
    expect(r.out.trim().split("\n").at(-1)).toBe("GONE");
    expect(r.rc).toBe(0);
  });

  it("an emulator still up after the power-off is killed, after the sync and the power-off", () => {
    const r = stop({});
    expect(r.calls).toEqual(["-s emulator-5580 shell sync", "-s emulator-5580 shell reboot -p", "-s emulator-5580 emu kill"]);
    expect(r.out).toMatch(/LOG emulator still up 3 s after reboot -p: killing it \(adb emu kill\)\nLOG emulator stopped by the kill\n/);
    expect(r.out.trim().split("\n").at(-1)).toBe("GONE");
  });

  it("a hung adb sync is cut at its cap and the stop goes on", () => {
    const r = stop({ FAKE_SYNC_HANG: "1", EMU_STOP_SYNC_S: "1", FAKE_OFF: "1" });
    expect(r.out).toMatch(/LOG disk sync: failed \(rc 124\)\n/);
    expect(r.calls.at(-1)).toBe("-s emulator-5580 shell reboot -p");
    expect(r.out.trim().split("\n").at(-1)).toBe("GONE");
    expect(r.ms).toBeLessThan(20_000);
  });

  it("an adb that ignores TERM is KILLed at the cap", () => {
    const r = stop({ FAKE_SYNC_DEAF: "1", EMU_STOP_SYNC_S: "1", FAKE_OFF: "1" });
    expect(r.out).toMatch(/LOG disk sync: failed \(rc 124\)\n/);
    expect(r.out.trim().split("\n").at(-1)).toBe("GONE");
    expect(r.ms).toBeLessThan(20_000);
  });

  it("under job control on a terminal an adb that reads stdin never stops the cleanup (stdin is /dev/null)", () => {
    const r = stop({ FAKE_SYNC_CAT: "1", EMU_STOP_SYNC_S: "5", FAKE_OFF: "1" }, { tty: true });
    expect(r.out).toMatch(/LOG disk sync: done\n/);
    expect(r.out.trim().split("\n").at(-1)).toBe("GONE");
  });
});

describe("session.sh stops its emulator only through emu_stop", () => {
  const sh = readFileSync(SESSION, "utf8").split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");
  it("cleanup calls emu_stop on the PID it started, and no bare `emu kill` is left", () => {
    expect(sh).toMatch(/source "\$HERE\/lib\/emu-stop\.sh"/);
    expect(sh).toMatch(/cleanup\(\) \{[\s\S]*?local pid=\$EMU_PID; EMU_PID=""\n\s+\[\[ -n \$pid \]\] && emu_stop "\$SERIAL" "\$pid"/);
    expect(sh).not.toMatch(/emu kill/);
  });
});
