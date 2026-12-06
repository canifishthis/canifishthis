// T1435 MOCK ONLY (iPhone)
import path from 'node:path';
const NAMES = ['today', 'A', 'B', 'C'];
export const creditsT1435Ios = {
  id: 'credits-t1435-ios', inAll: false, title: 'T1435 mock credit options (iPhone)',
  async run(ctx) {
    const d = ctx.device;
    const round = async (look) => {
      for (const n of NAMES) {
        d.screenshot(path.join(ctx.dir, `credits-ios-${look}-${n}.png`));
        ctx.flow('tap-id', { ID: 'mock-cycle' }); await d.sleep(1500);
      }
    };
    await ctx.step('light + dark, map', async () => {
      d.appearance('light');
      await ctx.ios.coldStart(ctx, { ms: 600_000 }); await ctx.ios.toMap(ctx); await d.sleep(10000);
      await round('light-map');
      d.appearance('dark'); await d.sleep(6000); await round('dark-map');
      return 'ok';
    });
    await ctx.step('satellite dark + light', async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1000);
      ctx.flow('tap-id', { ID: 'option-ground\\.satellite' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(10000);
      await round('dark-sat');
      d.appearance('light'); await d.sleep(6000); await round('light-sat');
      return 'ok';
    });
    await ctx.step('put back', async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); d.appearance('light'); return 'back';
    });
  },
};
