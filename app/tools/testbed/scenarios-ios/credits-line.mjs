// T1435 (iPhone): the printed credit line: streets and satellite, light and dark; a tap opens the credits card.
import path from 'node:path';
export const creditsLineIos = {
  id: 'credits-line-ios', inAll: false, title: 'T1435 printed credit line (iPhone)',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `credits-line-ios-${n}.png`));
    await ctx.step('streets light + dark, the card', async () => {
      d.appearance('light');
      await ctx.ios.coldStart(ctx, { ms: 600_000 }); await ctx.ios.toMap(ctx); await d.sleep(10000);
      shot('light-map');
      ctx.flow('tap-id', { ID: 'map-credits-line' }); await d.sleep(1500); shot('light-map-card');
      ctx.flow('tap-id', { ID: 'map-credits-close' }); await d.sleep(800);
      d.appearance('dark'); await d.sleep(6000); shot('dark-map');
      return 'ok';
    });
    await ctx.step('satellite dark + light', async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1000);
      ctx.flow('tap-id', { ID: 'option-ground\\.satellite' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(10000);
      shot('dark-sat'); d.appearance('light'); await d.sleep(6000); shot('light-sat');
      return 'ok';
    });
    await ctx.step('put back', async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); d.appearance('light'); return 'back';
    });
  },
};
