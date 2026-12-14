// (T1549) A SATELLITE DOWNLOAD KEPT GOING AFTER THE APP IS CLOSED (Android 14+'s user-initiated data transfer job, modules/bg-download;
// no foreground service: the job's state is read with `cmd jobscheduler get-job-state`, "active" while it runs):
// start a real corridor download, press Home, swipe the app away from the recent apps, and the notification shade still
// shows the bar growing; the download finishes ("... is saved") and Offline maps lists it after the app is opened again.
// Then the same with notifications refused: no notice; the scenario records whether the job still runs (it is what UIDT does with
// notifications denied) and, if the process ended, that the download resumes when the app is opened again.
//   Pictures: out/<run>/T1549-service-*.png (kept out of git). Put back at the end: Wi-Fi, full link, notifications allowed, corridor removed,
//   Wi-Fi only on (it is OFF during the run: the emulator's Wi-Fi can read as metered, and a held download stops the job).
//   node app/tools/testbed/run.mjs corridor-service     (session.sh --engine mapbox: the Mapbox AVD only; reinstall only)
//   CORRIDOR_TIMEOUT=1 also forces the job's allowance to run out (`cmd jobscheduler timeout`) and records what the job does.
//   CORRIDOR_Q / CORRIDOR_ROW (default Cheakamus River), CORRIDOR_Q2 / CORRIDOR_ROW2 for the refused part (Seymour River). Not in `all`.
import fs from 'node:fs';
import path from 'node:path';
import { appUp, coldStart, openWater, toMap } from './common.mjs';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';

// Two waters no other scenario saves: a corridor's tiles stay in the phone's tile store after Remove, so a water saved
// before "downloads" in a quarter second and the service ends before Home (service14: Mamquam, 152 MB in 0.27 s).
const Q = process.env.CORRIDOR_Q ?? 'Cheakamus';
const ROW = process.env.CORRIDOR_ROW ?? '.*Cheakamus River.*';
const Q2 = process.env.CORRIDOR_Q2 ?? 'Seymour';
const ROW2 = process.env.CORRIDOR_ROW2 ?? '.*Seymour River.*';
const PERM = 'android.permission.POST_NOTIFICATIONS';

export const corridorService = {
  id: 'corridor-service',
  inAll: false,
  title: 'T1549: a satellite download goes on after Home and swiping the app away (shade bar, done notice); notifications refused too',
  async run(ctx) {
    const d = ctx.device;
    const app = d.APP_ID;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1549-service-${n}.png`));
    const text = () => d.screenText();
    const JOB_ID = 7491;
    /** the user-initiated job's line in "Active jobs:" of `dumpsys jobscheduler` (the indented lines under that heading) */
    const activeJobs = () => {
      const lines = d.sh('dumpsys jobscheduler').split('\n');
      const i = lines.findIndex((l) => /^Active jobs:/.test(l));
      if (i < 0) return '';
      const out = [];
      for (let k = i + 1; k < lines.length && /^\s/.test(lines[k]); k++) out.push(lines[k]);
      return out.join('\n');
    };
    const jobState = () => `${/CorridorDownloadJob/.test(activeJobs()) ? 'active' : 'not active'} (${d.sh(`cmd jobscheduler get-job-state ${app} ${JOB_ID}`).trim().split('\n').pop()})`;
    const services = () => `job ${JOB_ID}: ${jobState()}\n${d.sh(`dumpsys jobscheduler | grep -B1 -A6 CorridorDownloadJob | head -40`)}`;
    const serviceUp = () => /CorridorDownloadJob/.test(activeJobs());
    /** no foreground service of ours at all (the merged manifest has none; this is the running phone's word) */
    const noFgs = () => !/isForeground=true/.test(d.sh(`dumpsys activity services ${app}`));
    /** what the phone says about the service and the process now (kept in the run's folder, named by the moment) */
    const diag = (n) => {
      const log = d.sh(`logcat -d | grep -E "CorridorDL|FGS|CorridorDownload|am_proc_died|am_kill|Killing|FATAL|AndroidRuntime|ForegroundService|corridor" | grep -v Maestro | tail -60`);
      fs.writeFileSync(path.join(ctx.dir, `T1549-service-diag-${n}.txt`),
        `pid ${d.pidOf()}\n${services()}\n--- notifications\n${notes()}\n--- metered\n${d.sh(`dumpsys connectivity | grep -iE "NOT_METERED|NOT_RESTRICTED" | head -3 || true`)}\n--- log\n${log}\n`);
    };
    const notes = () => d.sh(`dumpsys notification --noredact | grep -A40 "pkg=${app}" | grep -E "pkg=|android.title|android.text|progress" || true`);
    const shade = async (n) => { d.sh('cmd statusbar expand-notifications'); await d.sleep(2500); shot(n); d.sh('cmd statusbar collapse'); };
    const offlinePage = async () => {
      await toMap(ctx);
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });
      ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(2000);
      ctx.flow('scroll-to-id', { ID: 'offline-imagery' }); await d.sleep(1000);
    };
    const removeAll = async () => {
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });
      ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(3000);
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' });
      for (let i = 0; i < 5 && ctx.hasId('offline-imagery'); i++) { ctx.flow('tap-text', { TEXT: 'Remove' }); await d.sleep(2500); }
      if (ctx.hasId('offline-imagery')) throw new Error('a corridor could not be removed');
    };
    /** (on the Offline maps page) "Download large updates on Wi-Fi only": OFF for the run, so a metered emulator link
     *  never holds the download ("waiting-wifi" ends the service by design); ON again at the put-back */
    const setWifiOnly = async (on) => {
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' }); await d.sleep(1000);
      if (text().includes('On') !== on) { ctx.flow('tap-id', { ID: 'offline-wifi' }); await d.sleep(1500); }
      if (text().includes('On') !== on) throw new Error(`Wi-Fi only did not turn ${on ? 'on' : 'off'}`);
    };
    /** a download of the whole river, from the water's Map tab (slow link: the bar is seen moving) */
    const startDownload = async (q = Q, row = ROW) => {
      await toMap(ctx);
      await openWater(ctx, { q, row, view: 'map' });
      await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row' });
      ctx.flow('tap-id', { ID: 'satellite-home-rail' });
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the window\'s size line' });
      ctx.flow('tap-id', { ID: process.env.CORRIDOR_DETAIL ?? 'option-closeup' }); await d.sleep(4000);   // Close-up: more tiles, so the bar is seen moving
      await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the size line (Close-up)' });
      // `adb emu network speed` shapes only the emulated mobile radio, never its Wi-Fi (service15: 323 MB in ~25 s on
      // "hsdpa" Wi-Fi): the download runs on mobile data (Wi-Fi only is off for the run), and stays there to the put-back
      await d.net('cellular'); d.link('hsdpa', 'none');
      ctx.flow('tap-id', { ID: 'corridor-save-download' });
      await d.sleep(4000);
      if (savedNote(q).test(notes()))
        throw new Error(`${q}: saved within 4 s: its tiles are cached from an earlier run (set CORRIDOR_Q/_ROW, _Q2/_ROW2 to waters never saved here) or the link was not slowed`);
    };
    /** Home, then the app swiped away from the recent apps; the process and the service stay */
    const leave = async (n) => {
      d.sh('input keyevent KEYCODE_HOME'); await d.sleep(2000);
      d.sh('input keyevent KEYCODE_APP_SWITCH'); await d.sleep(2500);
      shot(`${n}-recents`);
      d.sh('input swipe 540 1300 540 150 250'); await d.sleep(2500);
      d.sh('input keyevent KEYCODE_HOME'); await d.sleep(2000);
    };
    /** the done notice of THIS water (an older run's "<water> is saved" stays in the shade) */
    const savedNote = (q) => new RegExp(`${q}[^\\n]*(is|are) saved`);
    const done = (what) => ctx.until(() => savedNote(Q).test(notes()), { ms: 20 * 60_000, every: 5000, what });

    await ctx.step('start: light slow link, the earlier corridors removed, notifications allowed', async () => {
      d.sh(`pm grant ${app} ${PERM}`);
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx);
      await appUp(ctx);                                                  // (a permission change can restart the app)
      await removeAll();
      await setWifiOnly(false);
      await toMap(ctx); await d.sleep(3000);
      return 'ready (Wi-Fi only off)';
    }, { stop: true });

    await ctx.step('download, Home, swipe the app away: the service runs and the shade shows the bar', async () => {
      await startDownload();
      if (text().some((w) => /^(Allow|While using the app)$/.test(w))) { ctx.flow('tap-text', { TEXT: 'Allow' }); await d.sleep(1500); }
      shot('started'); diag('1-started');
      d.sh('input keyevent KEYCODE_HOME'); await d.sleep(3000); diag('2-home');
      await leave('away'); diag('3-after-swipe');
      const pid = d.pidOf();
      if (!pid) throw new Error('the app process ended when it was swiped away: the service did not hold it');
      if (!serviceUp()) throw new Error(`no active CorridorDownloadJob after the swipe:\n${services().slice(0, 600)}`);
      if (!noFgs()) throw new Error('a foreground service is up: there must be none');
      await shade('shade-1');
      // the tile fetch is barely slowed by the emulator's link (service15: 323 MB in ~25 s), so the bar or, already, this
      // water's done notice: either proves the job carried the download past the swipe
      const n = notes();
      const bar = /Downloading/.test(n) && /%/.test(n);
      if (!bar && !savedNote(Q).test(n)) throw new Error(`the shade has neither the bar nor "${Q} … is saved":\n${n.slice(0, 800)}`);
      if (bar) { await d.sleep(10_000); await shade('shade-2'); }
      // the system's allowance for the job forced to run out (`cmd jobscheduler timeout`): the download goes on and the job
      // comes back (STOP_REASON_TIMEOUT -> rescheduled); recorded, never a failure (the download may already be over)
      const tmo = [];
      if (process.env.CORRIDOR_TIMEOUT && serviceUp()) {   // off by default: the job ends, and with the app swiped away the process goes (the download resumes on open)
        d.sh(`cmd jobscheduler timeout ${app} ${JOB_ID}`);
        for (let k = 0; k < 8; k++) { await d.sleep(5000); tmo.push(serviceUp() ? 'active' : 'waiting'); if (tmo.at(-1) === 'active' && k > 0) break; }
        fs.writeFileSync(path.join(ctx.dir, 'T1549-service-diag-timeout.txt'), `${tmo.join(' ')}\n${services()}\n--- log\n${d.sh('logcat -d | grep CorridorDL | tail -20')}\n`);
      }
      return `after a forced timeout the job: ${tmo.join(' > ') || 'not tried (no job)'} · pid ${pid} · ${n.split('\n').filter((l) => /title=|text=|progress/.test(l)).join(' | ').slice(0, 300)}`;
    });

    await ctx.step('it finishes with the app closed: "... is saved" in the shade; Offline maps lists it after opening again', async () => {
      d.link('full', 'none');
      await done('the done notice');
      await shade('shade-done');
      if (serviceUp()) throw new Error('the job is still active after the download ended');
      await coldStart(ctx);                                              // (the kept process resumes on the water page)
      await offlinePage();
      await ctx.until(() => text().some((w) => /^Kept on this device · /.test(w)), { ms: 60_000, what: 'the kept row' });
      shot('kept');
      return text().filter((w) => /Kept on this device|Mamquam/.test(w)).join(' | ');
    });

    await ctx.step('notifications REFUSED: no notice; the download goes on with the job, or resumes when the app opens', async () => {
      await removeAll();
      d.sh(`pm revoke ${app} ${PERM}`); await d.sleep(1500);
      await coldStart(ctx);
      await startDownload(Q2, ROW2);
      shot('refused-started');
      diag('refused-1-started');
      const jobAtStart = jobState();
      await leave('refused-away');
      diag('refused-2-after-swipe');
      const alive = !!d.pidOf();
      const job = jobState();
      await shade('refused-shade');
      d.link('full', 'none');
      let how;
      if (alive && serviceUp()) {
        how = 'the job kept the process and ran with notifications refused';
        await ctx.until(() => !serviceUp(), { ms: 20 * 60_000, every: 5000, what: 'the job to end' });
      } else {
        how = `the job did not hold the app with notifications refused (process ${alive ? 'alive' : 'ended'}, job ${job}, at start ${jobAtStart}): it resumes when the app opens`;
      }
      await coldStart(ctx);
      await offlinePage();
      await ctx.until(() => text().some((w) => /^Kept on this device · /.test(w)), { ms: 20 * 60_000, every: 5000, what: 'the kept row (refused)' });
      shot('refused-kept');
      return `${how} · notices while refused: ${/Downloading|saved/.test(notes()) ? 'SHOWN (wrong)' : 'none'}`;
    });

    await ctx.step('put back: notifications allowed, the corridor removed, the link full, Wi-Fi only on', async () => {
      d.sh(`pm grant ${app} ${PERM}`); d.link('full', 'none'); await d.net('wifi');
      await removeAll();
      await setWifiOnly(true);
      return 'put back';
    });
  },
};
