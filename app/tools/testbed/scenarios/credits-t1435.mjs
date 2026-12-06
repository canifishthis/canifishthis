// T1435 MOCK ONLY: shoot the credit-line options (today, A, B, C) light/dark, map/satellite. The mock cycles with testID mock-cycle.
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';
const NAMES = ['today', 'A', 'B', 'C'];
export const creditsT1435 = {
  id: 'credits-t1435', inAll: false, title: 'T1435 mock credit options',
  async run(ctx) {
    const d = ctx.device;
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    const round = async (look) => {
      for (const n of NAMES) {
        d.screenshot(path.join(ctx.dir, `credits-android-${look}-${n}.png`));
        ctx.flow('tap-id', { ID: 'mock-cycle' }); await d.sleep(1500);
      }
    };
    await ctx.step('light + dark, map', async () => {
      await d.net('wifi'); d.link('full', 'none'); night(false);
      await coldStart(ctx, { ms: 120_000 }); await toMap(ctx); await d.sleep(10000);
      await round('light-map');
      night(true); await d.sleep(6000); await round('dark-map');
      return 'ok';
    });
    await ctx.step('satellite dark + light', async () => {
      ctx.flow('layers-satellite'); ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(10000);
      await round('dark-sat');
      night(false); await d.sleep(6000); await round('light-sat');
      return 'ok';
    });
    await ctx.step('put back', async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); night(false); return 'back';
    });
  },
};
