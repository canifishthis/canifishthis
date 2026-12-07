// T1435: the printed credit line on the Mapbox phone map: shot on streets and satellite, light and dark; a tap on it opens the
// credits card; at the largest text size (1.3) the line stays whole. Pictures go to ctx.dir (credits-line-android-*.png).
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';
export const creditsLine = {
  id: 'credits-line', inAll: false, title: 'T1435 printed credit line',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `credits-line-android-${n}.png`));
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    await ctx.step('streets light + dark, the card, large text', async () => {
      await d.net('wifi'); d.link('full', 'none'); night(false);
      await coldStart(ctx, { ms: 120_000 }); await toMap(ctx); await d.sleep(10000);
      shot('light-map');
      ctx.flow('tap-id', { ID: 'map-credits-line' }); await d.sleep(1500); shot('light-map-card');
      ctx.flow('tap-id', { ID: 'map-credits-close' }); await d.sleep(800);
      night(true); await d.sleep(6000); shot('dark-map'); night(false); await d.sleep(4000);
      d.sh('settings put system font_scale 1.3'); await d.sleep(5000); shot('light-map-text1.3');
      d.sh('settings put system font_scale 1.0'); await d.sleep(4000);
      return 'ok';
    });
    await ctx.step('satellite light + dark', async () => {
      ctx.flow('layers-satellite'); ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(10000);
      shot('light-sat'); night(true); await d.sleep(6000); shot('dark-sat'); night(false);
      return 'ok';
    });
    await ctx.step('put back', async () => {
      d.sh('settings put system font_scale 1.0');
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); night(false); return 'back';
    });
  },
};
