# T1450 — The kept Android emulator can lose the app when it shuts down soon after an install

Status: OPEN — filed 2026-12-06 for 0.12.0 (T1411); left (Claude): sync before the kill in session.sh, a test

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1450 | The kept Android emulator can lose the app when it shuts down soon after an install | OPEN | — | sync before `emu kill`; a test |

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
