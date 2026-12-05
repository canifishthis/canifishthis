// (T1431 pick A, T1420, T1428) iPHONE: the bottom of the map on Mapbox, seen: the Mapbox logo, the SDK's (i) and the scale in one row
// over the foot line, the Game fish | Salmon switch with its painted fish, the (i) opened, satellite; light and dark. Pictures only:
// `map-bottom-ios-<look>.png`; LOOK AT THE PICTURES. Not in `all`.
//   scripts/heavy.sh testbed-ios 30 -- bash app/tools/testbed/session-ios.sh --engine mapbox -- node app/tools/testbed/run-ios.mjs map-bottom-ios
//   MB_TAP_I="x,y" (points from the screen's left and TOP): where the SDK's (i) is tapped (default 120,696)
import path from 'node:path';

const TAP = process.env.MB_TAP_I ?? '120,696';

export const mapBottomIos = {
  id: 'map-bottom-ios',
  inAll: false,
  title: 'T1431: the bottom of the map on Mapbox (iPhone): logo, (i), scale in one row; the switch with its fish; light, dark, satellite',
  async run(ctx) {
    const d = ctx.device;
    const shot = (name) => d.screenshot(path.join(ctx.dir, `map-bottom-ios-${name}.png`));
    const tapI = () => ctx.flow('ios-tap-at', { POINT: TAP });
    const closeI = async () => { await d.sleep(2500); };
    await ctx.step('light: the map bottom, then the (i) opened', async () => {
      d.appearance('light');
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await ctx.ios.toMap(ctx);
      await d.sleep(9000);
      shot('light');
      tapI();
      await closeI();
      shot('light-i-open');
      return 'light';
    });
    await ctx.step('dark: the map bottom, the (i) opened', async () => {
      d.appearance('dark');
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await ctx.ios.toMap(ctx);
      await d.sleep(9000);
      shot('dark');
      tapI();
      await closeI();
      shot('dark-i-open');
      return 'dark';
    });
    await ctx.step('satellite: dark and light', async () => {
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1000);
      ctx.flow('tap-id', { ID: 'option-ground\\.satellite' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' });
      await d.sleep(9000);
      shot('dark-satellite');
      d.appearance('light');
      await d.sleep(6000);
      shot('light-satellite');
      return 'satellite';
    });
    await ctx.step('put back: the drawn map', async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' });
      d.appearance('light');
      return 'map base back';
    });
  },
};
