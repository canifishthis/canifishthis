// (T1506) iPHONE: THE FACTS MAP AS A WINDOW ONTO THE BROWSE MAP. Facts tab, Depth, the lake framed by a search preview, search closed,
// a TAP on the lake on the map: the card opens over the kept browse map. Shots: the card in light, in dark, after Back (a second
// after, then settled). Pictures only (`facts-window-ios-<name>.png`); LOOK AT THE PICTURES. Not in `all`.
//   scripts/heavy.sh testbed-ios 30 -- bash app/tools/testbed/session-ios.sh --build -- node app/tools/testbed/run-ios.mjs facts-window-ios
//   (FACTS_LAKE="Cultus Lake", FACTS_ROW="Lake · .*", FACTS_TAP="50%,42%")
import path from 'node:path';

const LAKE = process.env.FACTS_LAKE ?? 'Cultus Lake';
const ROW = process.env.FACTS_ROW ?? 'Lake · .*';
const AT = process.env.FACTS_TAP ?? '50%,42%';

export const factsWindowIos = {
  id: 'facts-window-ios', inAll: false,
  title: `T1506: a lake's Facts card over the kept browse map (${LAKE}), iPhone: light, dark, after Back`,
  async run(ctx) {
    const d = ctx.device, sleep = d.sleep;
    const shot = (name) => d.screenshot(path.join(ctx.dir, `facts-window-ios-${name}.png`));
    await ctx.step('light: Facts, Depth, the lake framed, the map tapped, the card open', async () => {
      d.appearance('light');
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      for (let i = 0; i < 4; i++) { if (!(await ctx.ios.back(ctx))) break; await sleep(1500); }   // the app reopens on a card, a search or a sheet: step out to the map
      await ctx.ios.toMap(ctx);
      await sleep(6000);
      for (let i = 0; i < 3 && (d.hasId('water-close') || d.hasId('water-back')); i++) { await ctx.ios.pageBack(ctx); await sleep(2000); }   // the app reopens on the last card
      ctx.flow('tab', { TAB: 'Facts' });
      await ctx.until(() => d.hasId('info-show'), { ms: 30_000, what: 'the Facts picker (info-show)' });
      ctx.flow('tap-point', { POINT: '44%,86%' }); await sleep(4000);   // the Runs | Depth switch's Depth (a text tap does not find it on iOS)
      ctx.flow('search', { Q: LAKE }); await sleep(2500);
      ctx.flow('tap-text', { TEXT: ROW }); await sleep(2500);
      if (d.hasId('search-panel-close')) ctx.flow('tap-id', { ID: 'search-panel-close' });   // the sheet closes: the map stays framed on the lake
      await sleep(3500);
      shot('map-before-tap');
      ctx.flow('tap-point', { POINT: AT });
      await ctx.until(() => d.hasId('water-close'), { ms: 30_000, what: 'the card' });
      await sleep(5000);
      shot('card-light');
      d.appearance('dark'); await sleep(5000);
      shot('card-dark');
      d.appearance('light'); await sleep(3000);
      if (d.hasId('water-close')) ctx.flow('tap-id', { ID: 'water-close' }); else await ctx.ios.pageBack(ctx);
      await sleep(1200); shot('after-back-1s');
      await sleep(4000); shot('after-back-4s');
      return 'card light, dark, after Back';
    });
  },
};
