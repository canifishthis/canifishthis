// (T255) Steps several scenarios share.
import { dumpXml, ScreenUnread } from '../lib/dump.mjs';
import { barTab, look, tap } from '../lib/screen.mjs';

/**
 * The app in the foreground, the map drawn (the tab bar there, no boot screen, no failed-boot words). A dead app is
 * relaunched while waiting, as a reader would (T262: the first install can die of OutOfMemoryError and resumes); the
 * crash itself is still the step's failure (the runner reads the crash buffer after every step).
 */
export async function appUp(ctx, { launch = true, ms = 120_000 } = {}) {
  if (launch) ctx.device.launch();
  const end = Date.now() + ms;
  let w = [];
  while (Date.now() < end) {
    try {
      w = ctx.device.screenText();
      if (w.includes('More') || w.includes('MORE')) break;
      // (T298) a first install asks to notify (Android 13+): allowed, as a reader would
      if (w.some((x) => /send you notifications/i.test(x))) ctx.flow('tap-text', { TEXT: 'Allow' });
      // (T1603) a new install asks before its first download, on Wi-Fi too: answered as a reader would
      else if (w.some((x) => /^Download the map and rules\?$/.test(x))) ctx.flow('tap-text', { TEXT: 'Download now' });
      // (T384, T1957) a new install asks for the location once the first-run notice is closed: allowed, as a reader would
      else if (w.some((x) => /^Allow .* location\?$/.test(x))) ctx.flow('tap-text', { TEXT: 'While using the app' });
      // a cleared app shows the first-run notice and the tour over the map: closed as a reader would
      else if (w.some((x) => /^(I understand|Skip|Before you fish|Welcome|Got it|Choose your units)$/.test(x))) ctx.flow('dismiss-first-run');
      // (T706) the notification inbox's sheet, which opens by itself once at a cold start for an unread in-season notice not
      // on the map (it replaced T360's "In-season changes" sheet): detected by its testID, closed as a reader would
      else if (w.includes('Done') && ctx.hasId('inseason-notice')) await closeInbox(ctx);
      // (T2087) a walk that left the add page half-written with the app in the background: the app offers it at the next start. Thrown away, and said
      else if (ctx.hasId('unfinished-spot')) {
        ctx.finding('an unfinished spot of an earlier walk was offered (unfinished-spot): discarded');
        for (let i = 0; i < 2; i++) { ctx.flow('tap-id', { ID: 'unfinished-spot-discard' }); await ctx.device.sleep(1500); }   // the second press is its question's
      }
      else if (!ctx.device.pidOf()) ctx.device.launch();
    } catch (e) {
      if (!(e instanceof ScreenUnread)) throw e;               // (T542) a starting app's screen not readable yet: looked at again, until the limit
      if (!ctx.device.pidOf()) ctx.device.launch();
    }
    await ctx.device.sleep(3000);
  }
  // (T440) one last look: `dismiss-first-run` (Maestro, six optional taps) can outlast the whole wait, and the words
  // read BEFORE it ran ("Before you fish …") failed a step whose app was up by then
  if (!(w.includes('More') || w.includes('MORE'))) w = ctx.device.screenText();
  if (!(w.includes('More') || w.includes('MORE'))) throw new Error(`the app is not up in ${ms / 1000} s (saw: ${w.slice(0, 8).join(' | ').slice(0, 300)})`);
  const bad = w.find((x) => /could not be loaded|Something went wrong|Unable to load/i.test(x));
  if (bad) throw new Error(`the app says: ${bad}`);
}

/**
 * (T706) The notification inbox's sheet (testID `inseason-notice`, closed by its "Done"): the app opens it by itself once at
 * a cold start for an unread in-season notice that is not on the map, and it covers the map. Shown: recorded as a finding
 * in the scenario's report and closed by "Done" as a reader would; a sheet that is still up afterwards is a failed step.
 * Not shown: nothing happens. Returns whether it was shown.
 */
export async function closeInbox(ctx) {
  if (!ctx.hasId('inseason-notice')) return false;
  ctx.finding('the notification inbox sheet (inseason-notice) was showing over the map: closed with Done');
  ctx.flow('tap-text', { TEXT: 'Done' });
  await ctx.until(() => !ctx.hasId('inseason-notice'), { ms: 10_000, what: 'the notification inbox sheet (inseason-notice) closing after Done' });
  return true;
}

/**
 * A saved spot's page is up: its title, or its visits once scrolled down to them. Never the visits alone: from the first rated
 * visit "The next few days" (T1476) stands over them, and they start below the screen, so the dump does not hold them.
 */
export const onSpotPage = (ctx) => ctx.hasId('spot-title') || ctx.hasId('spot-visits');

/** The app put in the background (Home) and gone from the screen: its tab bar is no longer there. */
export async function toBackground(ctx) {
  ctx.device.background();
  await ctx.until(() => !ctx.device.screenText().some((w) => w === 'More' || w === 'MORE'), { ms: 10_000, what: 'the app leaving the screen' });
}

/**
 * (T1330) THE RESTART ONTO A STAGED UPDATE, seen: the boot screen comes up (the app restarted: the old screen is gone)
 * and then goes (the new launch drew). A restart that never shows its boot screen fails here — a walk that measures or
 * checks after a restart cannot stand on the screen from before it.
 */
export async function restartSeen(ctx, { ms = 120_000 } = {}) {
  const t0 = Date.now();
  await ctx.until(() => ctx.hasId('boot-screen'), { ms: 30_000, every: 250, what: 'the restart\'s boot screen (boot-screen)' });
  const up = Date.now();
  await ctx.until(() => !ctx.hasId('boot-screen'), { ms, what: 'the boot screen gone after the restart' });
  return { bootAfterMs: up - t0, drawnMs: Date.now() - t0 };
}

/** Cold start: force-stop, then launch. */
export async function coldStart(ctx, opts) {
  ctx.device.stop();
  await ctx.device.sleep(800);
  return appUp(ctx, opts);
}

/** The Updates log page, open (More → About → long-press the version row → Developer card → Updates log, T476, T1434). */
export function openLog(ctx) {
  const w = ctx.device.screenText();
  if (w.includes('Updates log') && w.includes('Check now')) return;         // already there
  // (T1434) the flow starts at the More tab: a menu page, a water's page or a card (no tab bar) is backed out of first, one back at a time
  for (let i = 0; i < 4 && !(ctx.device.screenText().includes('MORE') && ctx.device.screenText().includes('RULES')); i++) {
    ctx.device.sh('input keyevent 4 && sleep 1');
  }
  ctx.flow('open-updates-log');
}

/** The log page's status lines ("Gauges: ok", "Release: ok · waiting-wifi r-…"), host side. */
export function logStatus(ctx) {
  return ctx.device.screenText().find((w) => /Gauges: /.test(w) && /Release: /.test(w)) ?? '';
}

/** The sync icon's spoken state ("Refresh data: up to date"). */
export function syncLabel(ctx) {
  return ctx.device.screenText().find((w) => /^Refresh data: /.test(w)) ?? null;
}

/** Press "Check now" on the log page and wait for the check to finish (a new row whose words match `re`). */
export async function checkNow(ctx, re, ms = 60_000) {
  ctx.flow('updates-log-action', { ACTION: 'check' });
  return ctx.waitText(re, ms);
}

/**
 * (T1436) Search's result list is on screen (`search-list`), from a dump made now: a refused dump (a screen that never goes
 * idle) is an error, never a stale file read as "no list" (that tapped the tabs through the list) or "a list" (Back at the map root).
 */
async function listUp(ctx) {
  let r = '';
  for (let i = 0; i < 5; i++) {
    try { return dumpXml(ctx.device).includes('resource-id="search-list"'); } catch (e) {
      if (!(e instanceof ScreenUnread)) throw e;
      r = e.message;
    }
    await ctx.device.sleep(700);                               // not idle yet: tried again, 5 times
  }
  throw new Error(`toMap: uiautomator could not read the screen (${r})`);
}

/**
 * Back to the map tab from wherever: system back until the tab bar shows (never past it), then the Rules tab (the first tab; it was Map).
 * (T1436) Search's result list (`search-list`) is drawn OVER the tab bar, which stays in the accessibility tree: its words
 * are no proof the tab bar can be tapped. A tab tapped there lands on the list's bottom row (T1434's offline runs: RULES,
 * then MORE at y 2287 px opened "Liumchen Creek" from the list of waters near Cultus Lake), so the list is backed out of first.
 */
export async function toMap(ctx) {
  const tabsUp = async () => {
    const w = ctx.device.screenText();
    return w.includes('MORE') && w.includes('RULES') && !(await listUp(ctx));
  };
  for (let i = 0; i < 5; i++) {
    if (await tabsUp()) break;
    const w = ctx.device.screenText();
    if (w.some((x) => /^(At a glance|Google search)$/.test(x))) {
      await appUp(ctx);                                        // left the app: back in
      break;
    }
    ctx.device.sh('input keyevent 4');
    await ctx.device.sleep(800);
  }
  if (!(await tabsUp())) await coldStart(ctx);                         // lost (or the list would not go): start over (data stays)
  // the BAR's tab, not the first "Rules" on the screen: a saved spot's page has a button of that word, which opens its water (T2098)
  const rules = barTab(await look(ctx.device, { busyOk: true }), 'Rules');
  if (!rules) throw new Error('toMap: no RULES tab in the bottom bar');
  tap(ctx.device, rules);
  await ctx.device.sleep(1500);
}

/** (T360/T345) A water left open (its screen hides the tab bar) closed by its own ✕, up to three deep. Returns how many it closed. */
export async function closeWaters(ctx) {
  let closed = 0;
  for (let i = 0; i < 3; i++) {
    if (!ctx.hasId('water-close')) return closed;              // (T1565) a screen that never goes idle is read through Maestro
    ctx.flow('tap-id', { ID: 'water-close' }); closed++; await ctx.device.sleep(1500);
  }
  return closed;
}

/**
 * (T603) A water opened from search on one of its views: the Map tab, the query, its result row, "Open <water>", then the
 * view's tab (`water-view-regs` | `water-view-conditions` | `water-view-map`). Returns when the view strip is up.
 */
export async function openWater(ctx, { q, row, view = 'regs' }) {
  await closeWaters(ctx);
  await toMap(ctx);
  ctx.flow('search', { Q: q });
  ctx.flow('open-result', { LINE: row });
  await ctx.until(() => ctx.hasId('water-view-regs'), { ms: 20_000, what: `the water screen of ${q} (water-view-regs)` });
  // the asked-for tab, always: a search result may open the water on its Map (bench 2026-11-18: trout-table landed on Map)
  ctx.flow('tap-id', { ID: `water-view-${view}` });
}
