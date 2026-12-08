# T1450 — The kept Android emulator can lose the app when it shuts down soon after an install

Status: IN PROGRESS — filed 2026-12-06 for 0.12.0 (T1411); left (Claude): the PR's checks, then the merge queue

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1450 | The kept Android emulator can lose the app when it shuts down soon after an install | IN PROGRESS | 986c81eed, dbfc5ea26 | PR checks + merge |

Source: Claude, 2026-12-06, from the T1418 follow-up (#661) and the T1324 chat. On n1_pixel_mapbox,
t1324-speed-check ran `install -r` (18:38:16), `adb root` / unroot, and the session shut the emulator down at 18:38:41.
On the next cold boot (18:42:28, same AVD, `-no-snapshot`, no wipe) `pm path ca.canifishthis.app` was empty: the app
and its downloaded tiles were gone. The T1386 guard stopped the run; the app was installed fresh (a new Mapbox user,
logged in `~/.canifishthis/mapbox-users.tsv`). Same loss on record 2026-12-04T05:56 (T1155: "install then emulator
kill without sync"). Likely cause, not proven: the disk was not synced before the kill, so packages.xml lost the app.

## What to do
- `app/tools/testbed/session.sh` `cleanup()` runs `adb emu kill` then `sleep 5`, with no sync. Run
  `adb -s "$SERIAL" shell sync` (with a timeout) first, or `adb shell reboot -p` and wait for the emulator PID to exit,
  falling back to the kill. Check any other script that kills a kept AVD the same way.
- A test (or a testbed check) that the kept AVD still has the app after an install followed by a quick shutdown.

## Done looks like
- A short job (install, then shutdown within a minute) no longer loses the app on n1_pixel_mapbox.
- The owner's rule stands: the named devices are install-over only; never uninstall, `pm clear` or wipe.

## Done (Claude, 2026-12-06)
- `app/tools/testbed/lib/emu-stop.sh` `emu_stop`, called by `session.sh` `cleanup()`: a capped `adb shell sync`, a
  capped `adb shell reboot -p` (Android writes its pending package settings and powers off), a wait of up to 90 s for
  the emulator's own PID, and `adb emu kill` + `kill` only as a fallback (then KILL if it lives). Each adb call is capped
  (no `timeout` on macOS: `run_capped`) and reads /dev/null. `cleanup` clears `EMU_PID` first, so a second signal never
  stops it twice. No other script kills an AVD (grep of `app/tools`, `scripts`, `deploy`: only session.sh had `emu kill`).
- Test, no device: `app/tools/testbed-emu-stop.test.ts` runs `emu_stop` against a fake adb (call order, the fallback, a
  hung sync, an adb that ignores TERM, an adb reading stdin under `set -m` on a pty) and pins session.sh to it.
- Independent review (one round): stdin, KILL past the cap, stop-once and logged rcs came from it, all fixed.

## Proof on n1_pixel_mapbox (install over only)
- 21:09:17 `install -r` of a fresh build, then the session shut down at once: "disk sync: done", "emulator powered off
  cleanly (8 s)".
- 21:09:28 cold boot (`-no-snapshot`, uptime 0 min): session.sh's own `pm path` check found the app before its install
  (no new-user guard fired; this month's Mapbox users stayed 15). No fresh install was needed in this lane.
