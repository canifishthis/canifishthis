// (0.12.1 lane A: T1485 More refresh line, T1486 tour card top line, T1487 gauge card name, T1499 forecast row, the add-spot Next above
// the keyboard) THE FIXES ON THE PHONE, one batch: text scale 1 then 2.0 (display size large), one picture each. Pictures: `s0121a-<TAG>-<scale>-<what>.png`.
// Restores the text size and density in `finally`. Not in `all`.
//
//   SMALL_A_TAG=after node app/tools/testbed/run.mjs small-0121-a --keep-going
import path from 'node:path';
import { coldStart, closeWaters, openWater, toMap } from './common.mjs';
import { addAtMine, LAKE } from './spots.mjs';

const TAG = process.env.SMALL_A_TAG ?? 'run';
const COUNT = /(\d+) of (\d+)$/i;

export const small0121a = {
  id: 'small-0121-a', inAll: false, title: '0.12.1 lane A: the small screen fixes at text 1 and 2.0',
  async run(ctx) {
    const d = ctx.device;
    const base = { font: d.sh('settings get system font_scale').trim(), physical: Number(/Physical density: (\d+)/.exec(d.sh('wm density'))?.[1] ?? 440) };
    const shot = (scale, what) => d.screenshot(path.join(ctx.dir, `s0121a-${TAG}-${scale}-${what}.png`));
    try {
      for (const scale of ['1.0', '2.0']) {
        await ctx.step(`setup: text ${scale}, Wi-Fi, a cold start`, async () => {
          d.sh(`settings put system font_scale ${scale}`);
          d.sh(scale === '1.0' ? 'wm density reset' : `wm density ${Math.round(base.physical * 1.1)}`);
          await d.net('wifi'); d.link('full', 'none');
          await coldStart(ctx, { ms: 300_000 });
          return 'ok';
        }, { shot: false, stop: true });
        await ctx.step(`T1485 More: the Refresh data line (text ${scale})`, async () => {
          await closeWaters(ctx); await toMap(ctx);
          ctx.flow('tab', { TAB: 'More' }); await d.sleep(2500);
          ctx.flow('scroll-to-id', { ID: 'more-sync-button' });   // (T2102) the data is under the menu
          shot(scale, 'more'); return 'ok';
        });
        await ctx.step(`T1486 the tour card's top line (text ${scale})`, async () => {
          await toMap(ctx); ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);   // the menu is at the top again
          ctx.flow('scroll-to', { TEXT: 'Help' }); ctx.flow('tap-text', { TEXT: 'Help' }); await d.sleep(1500);
          ctx.flow('scroll-to', { TEXT: 'Replay the walkthrough' }); ctx.flow('tap-text', { TEXT: 'Replay the walkthrough' });
          await ctx.until(() => d.screenText().some((x) => COUNT.test(x)), { ms: 20_000, what: 'the tour card' });
          await d.sleep(1200); shot(scale, 'tour');
          ctx.flow('tap-id', { ID: 'guide-skip' }); await d.sleep(1500);
          return 'ok';
        });
        await ctx.step(`T1487 the gauge card, Coquitlam River Conditions (text ${scale})`, async () => {
          await openWater(ctx, { q: 'Coquitlam River', row: '.* · Region 2 · MU 2-8.*', view: 'conditions' });
          await ctx.until(() => ctx.hasId('river-page'), { ms: 30_000, what: 'the Conditions page (river-page)' });
          await d.sleep(4000); shot(scale, 'gauge');
          return 'ok';
        });
        await ctx.step(`T1499 the forecast row, Harrison River Conditions (text ${scale})`, async () => {
          await openWater(ctx, { q: 'Harrison River', row: '.*Region 2.*', view: 'conditions' });
          await d.sleep(6000);
          ctx.flow('tab', { TAB: 'Conditions' }); await d.sleep(1500);
          shot(scale, 'forecast');
          return 'ok';
        });
        await ctx.step(`the add-spot step 2 with the keyboard up (text ${scale})`, async () => {
          await closeWaters(ctx); await toMap(ctx);
          d.geo(LAKE.lon, LAKE.lat);
          try { await addAtMine(ctx, { atStep2: async () => {
            ctx.flow('tap-id', { ID: 'add-name' }); await d.sleep(1500);
            shot(scale, 'addspot-keyboard');
            throw new Error(`stop here (Next on screen: ${ctx.hasId('add-next')})`);
          } }); } catch (e) { if (!/^stop here/.test(e.message)) throw e; return e.message; }   // the next cold start leaves the add page (its `appUp` discards the spot the app kept, T2087)
          return 'ok';
        });
      }
    } finally {
      d.sh(`settings put system font_scale ${base.font && base.font !== 'null' ? base.font : '1.0'}`); d.sh('wm density reset');
      try { await closeWaters(ctx); } catch { /* the walk's own error stands */ }
    }
  },
};
