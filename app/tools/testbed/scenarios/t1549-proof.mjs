// (T1549, proof) THE SAVE WINDOW STAYS WITH A REAL DOWNLOAD: Standard, a stretch of a short river, on a slowed link. The window
// keeps open after Download with its thin bar and "N% · x of y MB" (light, dark; T1549_T13=1 is the text-1.3 pass), the bell
// lists the download with its bar, Close mid-download keeps it going, the window's Done once saved, airplane mode after (the
// map offline), and airplane mode MID-download (the download waits or says it stopped, in words). Not in `all`.
//   HEAVY_LOCK=~/.claude/heavy-job.lock scripts/heavy.sh t1549 30 -- bash app/tools/testbed/session.sh -- node app/tools/testbed/run.mjs t1549-proof --no-r2
//   T1549_Q / T1549_ROW: the water (default Mamquam River)
import path from 'node:path';
import { coldStart, openWater, toMap } from './common.mjs';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';

const Q = process.env.T1549_Q ?? 'Mamquam';
const ROW = process.env.T1549_ROW ?? '.*Mamquam River.*';
const T13 = process.env.T1549_T13 === '1';
const TAG = T13 ? 't13' : 'light';
/** the bar's line while a download runs (core `corridorDownloadVM`) */
const RUNNING = /^\d+% · [\d.]+ of [\d.]+ [MG]B$|^(\d+% · )?[\d.]+ [MG]B so far$/;

export const t1549Proof = {
  id: 't1549-proof', inAll: false, title: 'T1549: the save window with a real download (bar, bell, Done, offline, airplane mid-download)',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const shot = (n, dark = true) => {
      d.screenshot(path.join(ctx.dir, `T1549-proof-${n}-${TAG}.png`));
      if (dark && !T13) { d.sh('cmd uimode night yes'); return d.sleep(3000).then(() => { d.screenshot(path.join(ctx.dir, `T1549-proof-${n}-dark.png`)); d.sh('cmd uimode night no'); return d.sleep(2500); }); }
      return Promise.resolve();
    };
    const text = () => d.screenText();
    const has = (re) => text().some((w) => re.test(w));
    const openWindow = async () => {
      for (let i = 1; ; i++) {
        try { await openWater(ctx, { q: Q, row: ROW, view: 'map' }); break; }
        catch (e) { if (i >= 4) throw e; await d.sleep(8000); }
      }
      await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 30_000, what: 'the save row' });
      await d.sleep(3000);
      ctx.flow('tap-id', { ID: 'satellite-home-rail' }); await d.sleep(1000);
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 150_000, what: "the window's size line" });
      await d.sleep(5000);
      ctx.flow('tap-id', { ID: 'option-standard' }); await d.sleep(2500);
    };
    /** "Download large updates on Wi-Fi only" (More > Offline maps): OFF for the run, so the download can run on mobile data,
     *  the only link the emulator slows (`adb emu network speed` never shapes its Wi-Fi: proof6 saved 4.1 MB before the
     *  bar was read); ON again at the end */
    const setWifiOnly = async (on) => {
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });
      ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(2500);
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' }); await d.sleep(1000);
      if (text().includes('On') !== on) { ctx.flow('tap-id', { ID: 'offline-wifi' }); await d.sleep(1500); }
      if (text().includes('On') !== on) throw new Error(`Wi-Fi only did not turn ${on ? 'on' : 'off'}`);
    };
    /** the slowed link: mobile data, at umts (~48 KB/s: a Standard save of a few MB takes a minute or more, the bar is seen
     *  moving) or hsdpa (~1.8 MB/s: a Close-up save of ~50 MB runs long enough to go offline mid-way) */
    const slow = async (speed) => { await d.net('cellular'); d.link(speed, 'none'); };
    try {
      await ctx.step('setup: Satellite chosen, an earlier corridor removed, the window open', async () => {
        d.sh('cmd uimode night no'); d.sh(`settings put system font_scale ${T13 ? 1.3 : 1.0}`); await d.net('wifi'); d.link('full', 'none');
        await coldStart(ctx);
        link('canifishthis://testbed/corridor?clear=1');
        await setWifiOnly(false);
        await toMap(ctx);
        ctx.flow('layers-satellite'); await d.sleep(2500);
        for (let i = 0; i < 3; i++) { try { ctx.flow('tap-text', { TEXT: 'Done' }); break; } catch (e) { if (i === 2) throw e; await d.sleep(2500); } }
        await d.sleep(15_000);
        await openWindow();
      }, { stop: true });

      await ctx.step('Download on a slowed link: the window stays, the bar moves, N% · x of y MB', async () => {
        await slow('umts');
        ctx.flow('tap-id', { ID: 'corridor-save-download' });
        await ctx.until(() => ctx.hasId('corridor-dl'), { ms: 30_000, what: 'the download view (corridor-dl)' });
        // running: "N% · x of y MB", or the plain "x MB so far" (with or without N%) while the total would read as complete;
        // never the done line "100% · x MB"
        await ctx.until(() => has(RUNNING), { ms: 60_000, what: 'the running line ("N% · x of y MB" or "x MB so far")' });
        await d.sleep(3000);
        await shot('1-running');
        return text().find((w) => RUNNING.test(w));
      });

      await ctx.step('the bell lists the running download with its bar', async () => {
        ctx.flow('tap-id', { ID: 'corridor-dl-close' }); await d.sleep(2000);   // Close mid-download: it goes on
        await toMap(ctx);
        ctx.flow('open-bell'); await d.sleep(2500);
        if (!ctx.hasId('download-row')) throw new Error('the bell shows no download row');
        await shot('2-bell');
        d.sh('input keyevent 4'); await d.sleep(1500);
        return text().find((w) => /^(Downloading|Saved|Waiting)/.test(w));
      });

      await ctx.step('saved: the bell says Saved', async () => {
        d.link('full', 'none');
        const bell = () => { ctx.flow('open-bell'); return d.sleep(2500).then(() => { const ok = has(/^Saved$/); if (ok) return true; d.sh('input keyevent 4'); return false; }); };
        const end = Date.now() + 15 * 60_000;
        while (!(await bell())) { if (Date.now() > end) throw new Error('the bell never said Saved'); await d.sleep(15_000); }
        await shot('3-bell-saved');
        d.sh('input keyevent 4'); await d.sleep(1500);
      });

      await ctx.step('airplane mode after it is saved: the water map offline', async () => {
        await d.net('offline'); await d.sleep(6000);
        await shot('4-offline', false);
        await d.net('wifi');
      });

      await ctx.step('airplane mode MID-download (Close-up): the window waits or stops, in words; online again, it ends Saved, Done', async () => {
        await slow('hsdpa');
        await openWindow();
        ctx.flow('tap-id', { ID: 'option-closeup' }); await d.sleep(2000);
        ctx.flow('tap-id', { ID: 'corridor-save-download' });
        await ctx.until(() => has(/^\d+% · /), { ms: 90_000, what: 'the bar moving' });
        await d.net('offline'); await d.sleep(30_000);
        await shot('5-airplane', true);
        const said = text().filter((w) => /Waiting|stopped|connection|Cancel download|%/.test(w)).join(' | ');
        await d.net('cellular');   // back on the same slowed link it left
        await ctx.until(() => has(/ is saved$/) || has(/^The download stopped$/), { ms: 20 * 60_000, every: 10_000, what: 'saved or stopped' });
        await shot('6-end', false);
        if (ctx.hasId('corridor-dl-close')) ctx.flow('tap-id', { ID: 'corridor-dl-close' });
        return said;
      });
    } finally {
      d.sh('cmd uimode night no'); d.sh('settings put system font_scale 1.0'); await d.net('wifi').catch(() => {}); d.link('full', 'none');
      link('canifishthis://testbed/corridor?clear=1');
      await setWifiOnly(true).catch((e) => ctx.note?.(`put back: ${e.message}`));
    }
  },
};
