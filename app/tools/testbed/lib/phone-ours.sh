# sourced by session.sh: is the emulator already up on $SERIAL this run's $AVD?
# (T1155 review) a running emulator is used only when it is THIS run's AVD: a run meant for n1_pixel on the kept
# emulator would uninstall its one Mapbox install
phone_ours() {
  local up
  up=$(adb -s "$SERIAL" emu avd name 2>/dev/null | head -1 | tr -d '\r')
  [[ $up == "$AVD" ]] || { log "$SERIAL is already up with AVD '$up', not this run's '$AVD': refusing (stop it, or TESTBED_PORT=<another port>)"; return 1; }
}
