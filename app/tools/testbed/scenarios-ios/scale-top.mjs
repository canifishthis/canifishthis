// T1464 review fix (iPhone): the scale's top on the Map tab (under the day chip) and on Conditions (no chip: the scale takes its place).
import path from 'node:path';
export const scaleTopIos = {
  id: 'scale-top-ios', inAll: false, title: 'T1464 scale top (iPhone)',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `scale-top-ios-${n}.png`));
    await ctx.step('Map tab, then Conditions tab', async () => {
      d.appearance('light');
      await ctx.ios.coldStart(ctx, { ms: 600_000 }); await ctx.ios.toMap(ctx); await d.sleep(10000);
      shot('map');
      ctx.flow('tab', { TAB: 'Conditions' }); await d.sleep(9000);
      shot('conditions');
      return 'ok';
    });
  },
};
