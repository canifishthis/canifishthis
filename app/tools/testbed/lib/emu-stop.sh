# (T1450) Sourced by session.sh. STOP AN EMULATOR WE STARTED WITHOUT LOSING WHAT WAS JUST WRITTEN. A bare `adb emu kill`
# soon after an install lost the app on the kept n1_pixel_mapbox twice (2026-12-04, 2026-12-06): the next cold boot's
# `pm path` was empty. The package manager writes its settings (packages.xml) a few seconds after an install, and the
# guest's disk cache is flushed only on a clean power-off. So: `sync`, then a clean `reboot -p` (Android writes what is
# pending and powers off; the emulator exits), wait for the emulator's own PID to go; only then the old kill, as a fallback.
# Every adb call is capped, so a hung adb never blocks the session's cleanup (and the heavy lock behind it).
#
#   emu_stop <serial> <emulator pid>      (needs `log`; EMU_STOP_SYNC_S / EMU_STOP_OFF_S / EMU_STOP_WAIT_S set the caps)

# run a command for at most <s> seconds; 124 when it was stopped at the cap (as coreutils `timeout`, which macOS lacks)
run_capped() {
  local s=$1 p i=0; shift
  "$@" >/dev/null 2>&1 &
  p=$!
  while kill -0 "$p" 2>/dev/null; do
    if (( i >= s * 10 )); then kill "$p" 2>/dev/null; wait "$p" 2>/dev/null; return 124; fi
    sleep 0.1; i=$(( i + 1 ))
  done
  wait "$p"
}

emu_stop() {
  local serial=$1 pid=$2 i rc
  run_capped "${EMU_STOP_SYNC_S:-30}" adb -s "$serial" shell sync; rc=$?
  log "disk sync: $( (( rc == 0 )) && echo done || echo "failed (rc $rc)")"
  run_capped "${EMU_STOP_OFF_S:-15}" adb -s "$serial" shell reboot -p
  for (( i = 0; i < ${EMU_STOP_WAIT_S:-90}; i++ )); do
    kill -0 "$pid" 2>/dev/null || { log "emulator powered off cleanly (${i} s)"; return 0; }
    sleep 1
  done
  log "emulator still up ${EMU_STOP_WAIT_S:-90} s after reboot -p: killing it (adb emu kill)"
  run_capped 15 adb -s "$serial" emu kill; sleep 5
  kill -0 "$pid" 2>/dev/null && kill "$pid"
  return 0
}
