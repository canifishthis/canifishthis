// (T1155) MAPBOX COUNTS A USER PER INSTALL. Its id lives in the app's own data (`MapboxSharedPreferences.xml`), so an
// uninstall, a `pm clear` or a fresh emulator disk is a NEW monthly active user. (T1433, owner 2026-12-05: "testing
// while spending users is okay") every test-bed build is Mapbox now, so every such act is LOGGED here: time, reason,
// what. The log is this Mac's, beside the token (`~/.canifishthis/mapbox-users.tsv`).
// THE KEPT DEVICES (owner 2026-12-05: n1_pixel_mapbox, n1_iphone_mapbox, never erased) keep one install: session.sh /
// session-ios.sh name one in `TESTBED_KEPT_DEVICE`, and there a new user is refused without a stated reason
// (`TESTBED_MAPBOX_NEW_USER`), logged with it when given.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const LOG = () => process.env.MAPBOX_USERS_FILE ?? path.join(os.homedir(), '.canifishthis', 'mapbox-users.tsv');
/** The kept Mapbox device this run is on (its name), or '' (any other emulator or simulator). */
export const keptDevice = () => process.env.TESTBED_KEPT_DEVICE ?? '';

/** Rows of the log: [iso, reason, what]. */
function rows() {
  try { return fs.readFileSync(LOG(), 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t')); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}

/** New Mapbox users logged in the calendar month of `now` (Mapbox's billing month may start on another day). */
export function monthCount(now = new Date()) {
  const month = now.toISOString().slice(0, 7);
  return rows().filter((r) => r[0]?.startsWith(month)).length;
}

/**
 * About to make a new Mapbox user (`what`: e.g. "uninstall + install"): logged, and the month's count returned. On a kept
 * device it throws without a reason (`reason` defaults to `TESTBED_MAPBOX_NEW_USER`); elsewhere the reason is the test bed's.
 */
export function newUser(what, reason = process.env.TESTBED_MAPBOX_NEW_USER, now = new Date()) {
  const kept = keptDevice();
  let why = (reason ?? '').trim();
  if (!why && kept) {
    throw new Error(`${what} would make a NEW Mapbox monthly user on the kept device ${kept} (${monthCount(now)} logged this `
      + 'month). It keeps one install: run without it, or give the reason in TESTBED_MAPBOX_NEW_USER="<why>"');
  }
  if (!why) why = 'test bed (owner 2026-12-05: spending users is okay)';
  fs.mkdirSync(path.dirname(LOG()), { recursive: true });
  fs.appendFileSync(LOG(), `${now.toISOString()}\t${why.replace(/[\t\n]/g, ' ')}\t${what.replace(/[\t\n]/g, ' ')}\n`);
  return monthCount(now);
}

// CLI for session.sh: `count` prints the month's count; `new <what>` is newUser (exit 1 with its message when refused)
if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, ...rest] = process.argv.slice(2);
  try {
    if (cmd === 'count') console.log(monthCount());
    else if (cmd === 'new') console.log(newUser(rest.join(' ')));
    else { console.error('usage: mapbox-users.mjs count | new <what>'); process.exit(2); }
  } catch (e) { console.error(`testbed: ${e.message}`); process.exit(1); }
}
