// (T1549, 1.0.1; owner 2026-12-16 "Yes, in 1.0.1") THE SHADE NOTICE WHILE A DOWNLOAD WAITS FOR WI-FI, shot from the real app on the
// Mapbox phone: "Download large updates on Wi-Fi only" is ON, the phone is on mobile data, a satellite area is saved; the bar goes
// and the one notice stays (words: core `WAIT_NOTICE_LOOKS`, A-D; the look is baked into the build: `EXPO_PUBLIC_WAIT_NOTICE_LOOK`,
// named by `T1549_LOOK` in the file names). Light and dark, text 1 and 1.3. Then Wi-Fi comes back: the notice goes, the bar returns.
// The device's night mode, font scale, link and Wi-Fi only are PUT BACK in `finally`; the area is removed. Not in `all`.
// Pictures: t1549-wait-<look>-<light|dark>-t<1|1.3>.png
//   T1549_LOOK=A node app/tools/testbed/run.mjs t1549-wait-notice --no-r2
import fs from 'node:fs';
import path from 'node:path';
import { appUp, coldStart, openWater, toMap } from './common.mjs';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';
import { measure, tileStoreLine } from '../lib/storage.mjs';

const Q = process.env.T1549_Q ?? 'Cheakamus', ROW = process.env.T1549_ROW ?? '.*Cheakamus River.*';
const LOOK = process.env.T1549_LOOK ?? 'A';
const PERM = 'android.permission.POST_NOTIFICATIONS';
/** the title each look shows for one area (core `WAIT_NOTICE_LOOKS`) */
const TITLE = { A: /Waiting for Wi-Fi/, B: /Cheakamus River: waiting for Wi-Fi/, C: /Download paused/, D: /Waiting for Wi-Fi/ }[LOOK];

export const t1549WaitNotice = {
  id: 't1549-wait-notice', inAll: false,
  title: 'T1549 (1.0.1): the shade notice while a download waits for Wi-Fi, light and dark, text 1 and 1.3',
  async run(ctx) {
    const d = ctx.device, app = d.APP_ID;
    const text = () => d.screenText();
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    const scale = (s) => d.sh(`settings put system font_scale ${s}`);
    const notes = () => d.sh(`dumpsys notification --noredact | grep -A40 "pkg=${app}" | grep -E "pkg=|android.title|android.text|progress" || true`);
    const shade = async (n) => { d.sh('cmd statusbar expand-notifications'); await d.sleep(2500); d.screenshot(path.join(ctx.dir, `t1549-wait-${LOOK}-${n}.png`)); d.sh('cmd statusbar collapse'); };
    const offline = async () => {
      await toMap(ctx);
      ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
      ctx.flow('scroll-to', { TEXT: 'Offline maps' });
      ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(3000);
    };
    const removeAll = async () => {
      await offline();
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' });
      for (let i = 0; i < 5 && ctx.hasId('offline-imagery'); i++) { ctx.flow('tap-text', { TEXT: 'Remove' }); await d.sleep(2500); }
      if (ctx.hasId('offline-imagery')) throw new Error('a saved area could not be removed');
    };
    const wifiOnly = async (on) => {
      ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' }); await d.sleep(1000);
      if (text().includes('On') !== on) { ctx.flow('tap-id', { ID: 'offline-wifi' }); await d.sleep(1500); }
      if (text().includes('On') !== on) throw new Error(`Wi-Fi only did not turn ${on ? 'on' : 'off'}`);
    };
    try {
      await ctx.step('setup: notifications allowed, online, light, text 1; earlier areas removed; Wi-Fi only ON', async () => {
        d.sh(`pm grant ${app} ${PERM}`); night(false); scale('1'); await d.net('wifi'); d.link('full', 'none');
        await coldStart(ctx); await appUp(ctx);
        await removeAll(); await wifiOnly(true);
        return 'ready';
      }, { stop: true });

      await ctx.step('mobile data, a satellite area saved: the download is held and the shade says so', async () => {
        await toMap(ctx);
        await openWater(ctx, { q: Q, row: ROW, view: 'map' });
        await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row' });
        ctx.flow('tap-id', { ID: 'satellite-home-rail' });
        ctx.flow('tap-id', { ID: 'satellite-block-main' });
        await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the window\'s size line' });
        await d.net('cellular'); d.link('hsdpa', 'none'); await d.sleep(4000);
        ctx.flow('tap-id', { ID: 'corridor-save-download' });
        if (text().some((w) => /^(Allow|While using the app)$/.test(w))) { ctx.flow('tap-text', { TEXT: 'Allow' }); await d.sleep(1500); }
        await ctx.until(() => TITLE.test(notes()), { ms: 60_000, every: 3000, what: `the waiting notice (${LOOK})` });
        if (/progress/.test(notes()) && /Downloading/.test(notes())) throw new Error(`the bar is still up beside the waiting notice:\n${notes().slice(0, 600)}`);
        d.sh('input keyevent KEYCODE_HOME'); await d.sleep(2000);
        const n = notes();
        fs.writeFileSync(path.join(ctx.dir, `t1549-wait-${LOOK}-notes.txt`), n);
        return n.split('\n').filter((l) => /title=|text=/.test(l)).join(' | ').slice(0, 300);
      });

      await ctx.step('the shade, light and dark, text 1 and 1.3', async () => {
        for (const t of ['1', '1.3']) {
          scale(t); await d.sleep(3000);
          for (const dark of [false, true]) { night(dark); await d.sleep(3000); await shade(`${dark ? 'dark' : 'light'}-t${t}`); }
          night(false);
        }
        scale('1'); return 'shot';
      }, { shot: false });

      await ctx.step('Wi-Fi comes back: the notice goes and the download goes on', async () => {
        await d.net('wifi'); d.link('full', 'none');
        await coldStart(ctx);   // the held download resumes when the app opens
        await ctx.until(() => !TITLE.test(notes()) || /Downloading|saved/.test(notes()), { ms: 120_000, every: 4000, what: 'the waiting notice to go' });
        return notes().split('\n').filter((l) => /title=/.test(l)).join(' | ').slice(0, 300) || 'no notices';
      }, { shot: false });

      // (T1626) the app was force-stopped, so the pack came back from `getPacks` with its bounds read from the metadata: a
      // MultiPolygon read back null ("no bounds in pack") and the held download could not go on. It must END saved, with the
      // area's pictures on disk (tile_store far past an empty store's ~5 MB), never "did not finish".
      await ctx.step('after the restart the held download completes: the area is saved and its pictures are on disk', async () => {
        await offline();
        const samples = [], rowOf = () => d.screenText().filter((w) => /^(Kept on this device|Download failed|Downloading|Waiting for Wi-Fi)| MB/.test(w)).join(' | ');
        const saved = () => d.screenText().some((w) => /^Kept on this device/.test(w)) && !d.screenText().some((w) => /^(Download failed|Downloading|Waiting for Wi-Fi)/.test(w));
        const t0 = Date.now();
        try {
          await ctx.until(() => {
            const r = rowOf(); samples.push(`${Math.round((Date.now() - t0) / 1000)} s: ${r}`);
            fs.writeFileSync(path.join(ctx.dir, 't1626-resume-samples.txt'), samples.join('\n'));
            if (/^Download failed|\| Download failed/.test(r)) throw new Error(`the resumed download failed: ${r}`);
            return saved();
          }, { ms: 900_000, every: 15_000, what: 'the area to end Kept on this device (no failed, waiting or running word)' });
        } catch (e) { throw new Error(`${e.message}; last rows: ${samples.slice(-3).join(' // ')}`); }
        const row = rowOf();
        const line = tileStoreLine(await measure(d));
        const mb = Number((line.match(/tile_store ([\d.]+) MB/) ?? [])[1] ?? 0);
        if (mb < 20) throw new Error(`the resumed download left no pictures on disk (${line}); row: ${row}`);
        return `${row} :: ${line}`;
      }, { shot: false });
    } finally {
      night(false); scale('1'); d.link('full', 'none'); await d.net('wifi');
      try { await removeAll(); await wifiOnly(true); } catch { /* reported by the step that failed */ }
    }
  },
};
