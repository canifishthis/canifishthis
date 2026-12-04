// (T1155, owner 2026-12-03: "make sure all the tests dont use up MAU for mapbox dev should only be a single user
// ideally") MAPBOX COUNTS A USER PER INSTALL. Its id lives in the app's own data (`MapboxSharedPreferences.xml`), so an
// uninstall, a `pm clear` or a fresh emulator disk is a NEW monthly active user. A Mapbox test run therefore keeps one
// install on its own emulator (session.sh: `n1_pixel_mapbox`, disk kept, `install -r`), and every act that would make a
// new user goes through here: refused without a stated reason (`TESTBED_MAPBOX_NEW_USER`), logged with it when given.
// The log is this Mac's, beside the token (`~/.canifishthis/mapbox-users.tsv`): time, reason, what made the user.
// A MapLibre run (`TESTBED_ENGINE` unset or `maplibre`) never reaches the log.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const LOG = () => process.env.MAPBOX_USERS_FILE ?? path.join(os.homedir(), '.canifishthis', 'mapbox-users.tsv');
export const isMapbox = () => process.env.TESTBED_ENGINE === 'mapbox';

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
 * About to make a new Mapbox user (`what`: e.g. "uninstall + install"). A MapLibre run: nothing. A Mapbox run: throws
 * without a reason (`reason` defaults to `TESTBED_MAPBOX_NEW_USER`), else logs it and returns the month's count.
 */
export function newUser(what, reason = process.env.TESTBED_MAPBOX_NEW_USER, now = new Date()) {
  if (!isMapbox()) return null;
  const why = (reason ?? '').trim();
  if (!why) {
    throw new Error(`${what} would make a NEW Mapbox monthly user (${monthCount(now)} logged this month). The owner wants one `
      + 'user for all Mapbox tests: run without it, or give the reason in TESTBED_MAPBOX_NEW_USER="<why>"');
  }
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
