// (T1549, AGENTS 34d) THE SAVE WINDOW'S PROPOSAL PICTURES: Q1 the download view (running, waiting for Wi-Fi, done, failed) in looks
// A-D beside Today, Q2 the space card (the selection marked on the phone's storage, the near-limit warning) in looks A-D beside
// Today. The real window on the real screen (a seeded corridor stands for the download: `bench.ts` links `look=`, `watch=`,
// `near=`, `state=`); light, dark, text 1.3. Not in `all`. Pictures: <out>/T1549-q{1,2}-<look>-<state>-<mode>.png.
//   scripts/heavy.sh t1549 30 -- bash app/tools/testbed/session.sh --build -- node app/tools/testbed/run.mjs t1549-window --no-r2
//   T1549_Q / T1549_ROW: the water (default Mamquam River)
import path from 'node:path';
import { coldStart, openWater, toMap } from './common.mjs';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';

const Q = process.env.T1549_Q ?? 'Mamquam';
const ROW = process.env.T1549_ROW ?? '.*Mamquam River.*';
const LOOKS = ['A', 'B', 'C', 'D'];

export const t1549Window = {
  id: 't1549-window', inAll: false, title: 'T1549: save window proposals (download view Q1, space card Q2), light / dark / text 1.3',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const seed = (q) => link(`canifishthis://testbed/corridor?${q}`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1549-${n}.png`));
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    const scale = (s) => d.sh(`settings put system font_scale ${s}`);
    const text = () => d.screenText();
    /** the window's own scroll (the panel is the lower half of the screen): up to its end */
    const down = async () => { for (let i = 0; i < 4; i++) { d.sh('input swipe 540 2050 540 1500 350'); await d.sleep(500); } };
    const ONLY = process.env.T1549_ONLY ?? 'q2,q1';
    /** a font-size or night change can close the window: opened again (the rail, then the block's main button) */
    const openFull = async () => {
      for (let i = 1; ; i++) {
        try { await openWater(ctx, { q: Q, row: ROW, view: 'map' }); break; }
        catch (e) { if (i >= 4) throw e; ctx.finding(`open ${Q}: try ${i} failed (${String(e.message).slice(0, 80)}); again`); await d.sleep(8000); }
      }
      await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 30_000, what: 'the save row' });
      await d.sleep(3000);
      ctx.flow('tap-id', { ID: 'satellite-home-rail' }); await d.sleep(1000);
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 150_000, what: "the window's size line" });
      await d.sleep(5000);
    };
    const ensureWindow = async () => {
      if (ctx.hasId('corridor-save')) return;
      if (ctx.hasId('satellite-home-rail') || ctx.hasId('water-view-map')) {
        if (!ctx.hasId('satellite-home-rail')) { ctx.flow('tap-id', { ID: 'water-view-map' }); await d.sleep(2000); }
        ctx.flow('tap-id', { ID: 'satellite-home-rail' }); await d.sleep(1000);
        ctx.flow('tap-id', { ID: 'satellite-block-main' });
        await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 150_000, what: "the window's size line" });
        await d.sleep(4000);
      } else await openFull();
    };
    /** one picture in light, then (when asked) dark and text 1.3 */
    // text 1.3 is its own pass (T1549_T13=1): a font-size change closes the water screen, so the phone is set to 1.3 first and the
    // window opened after it; the main pass has light and dark
    const T13 = process.env.T1549_T13 === '1';
    const modes = async (name, { dark = false, big = false } = {}) => {
      await d.sleep(2500);
      if (T13) { if (big) shot(`${name}-t13`); return; }
      shot(`${name}-light`);
      if (dark) { night(true); await d.sleep(3000); shot(`${name}-dark`); night(false); await d.sleep(2500); }
    };
    try {
      await ctx.step('setup: Satellite, the water open, its save window', async () => {
        night(false); scale(T13 ? 1.3 : 1.0); await d.net('wifi');
        await coldStart(ctx);
        seed('clear=1');
        await toMap(ctx);
        ctx.flow('layers-satellite'); ctx.flow('tap-text', { TEXT: 'Done' });
        await d.sleep(15_000);                                   // the data and search index up on a cold, loaded phone
        await openFull();
      }, { stop: true });

      for (const l of ONLY.includes('q2') ? (process.env.T1549_Q2 ?? 'today,A,B,C,D').split(',') : []) {
        await ctx.step(`Q2 space card, look ${l}`, async () => {
          await ensureWindow(); seed(`look=q2:${l}&near=0`); await d.sleep(2000);
          await down(); await d.sleep(1500);
          await modes(`q2-${l}-normal`, { dark: true, big: true });
          seed('near=680'); await d.sleep(2500);
          await down(); await d.sleep(1000);
          await modes(`q2-${l}-near`, { dark: false, big: true });
        });
      }

      const states = [['running', 'downloading', '0.42', null], ['waiting', 'waiting-wifi', '0.42', null],
                      ['done', 'kept', '1', null], ['failed', 'failed', '0.42', 'DISK_FULL']];
      for (const l of ONLY.includes('q1') ? LOOKS : []) {
        for (const [name, state, done, reason] of states) {
          await ctx.step(`Q1 download view, look ${l}, ${name}`, async () => {
            await ensureWindow(); seed(`look=q1:${l},q2:today&near=0&watch=1&state=${state}&done=${done}&detail=standard${reason ? `&reason=${reason}` : ''}`);
            await ctx.until(() => ctx.hasId('corridor-dl'), { ms: 30_000, what: 'the download view (corridor-dl)' });
            await modes(`q1-${l}-${name}`, { dark: name === 'running', big: name === 'running' || name === 'failed' });
          });
        }
      }

      // Today: the window closes at Download; the card shows the saving
      await ctx.step('Q1 Today: the window closed, the satellite place holds the progress', async () => {
        seed('watch=0'); await d.sleep(1500);
        ctx.flow('tap-id', { ID: 'corridor-save-cancel' }); await d.sleep(1500);
        ctx.flow('tap-id', { ID: 'satellite-home-rail' }); await d.sleep(1500);
        for (const [name, state, done] of [['running', 'downloading', '0.42'], ['waiting', 'waiting-wifi', '0.42'], ['done', 'kept', '1'], ['failed', 'failed', '0.42']]) {
          seed(`state=${state}&done=${done}&detail=standard`);
          await ctx.until(() => ctx.hasId('satellite-block'), { ms: 20_000, what: 'the satellite block' });
          await modes(`q1-today-${name}`, { dark: name === 'running', big: name === 'running' || name === 'failed' });
        }
        seed('clear=1');
      });
    } finally {
      night(false); scale(1.0);
    }
  },
};
