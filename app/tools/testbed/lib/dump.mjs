// (T542) ONE WAY TO READ THE SCREEN'S DUMP. uiautomator refuses a screen that never goes idle (a spinner turning) and then
// writes nothing, so a reader that only `cat`s its file is given the screen of an EARLIER look: a dump the release gate had
// left held the "You did not finish a spot" sheet, and the speed bench stopped twice closing a sheet that was not there
// (1.1.0 rc 5). Here the file is removed before each dump and the dump must say it was written, or the read throws.
// app/tools/testbed-static.test.ts refuses `uiautomator dump` anywhere else.
const FILE = '/sdcard/tb-dump.xml';

/** The screen could not be read NOW: neither "it is there" nor "it is not". A wait looks again; a check fails. */
export class ScreenUnread extends Error {}

/** `read()`, or null when the screen could not be read now: only for a loop that then looks again, never for a check. */
export function orUnread(read) {
  try { return read(); } catch (e) { if (e instanceof ScreenUnread) return null; throw e; }
}

/** The screen now as uiautomator's XML. Throws ScreenUnread with uiautomator's own words when it wrote no whole dump. */
export function dumpXml(device) {
  // `|| true`: a refusal is read from the words below; an adb that fails still throws its own error
  const r = device.sh(`rm -f ${FILE}; uiautomator dump ${FILE} 2>&1 || true`);
  if (!/dumped to/.test(r)) throw new ScreenUnread(`uiautomator: ${r.trim().slice(0, 120)}`);
  const x = device.sh(`cat ${FILE} 2>&1 || true`);
  if (!x.includes('</hierarchy>')) throw new ScreenUnread(`uiautomator: no whole dump (${x.trim().slice(0, 120)})`);
  return x;
}
