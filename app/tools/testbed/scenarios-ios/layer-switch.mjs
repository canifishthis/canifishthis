// (T1378, owner pick A 2026-12-03) THE LAYER SWITCH ON EVERY MAP, iPhone: Satellite chosen once, then each map surface is
// shot with its Layers button (Rules, Conditions, Facts, a water's Map, the spot location picker and its sheet). Not in `all`.
// The map is put back to Map at the end.
//
//   node app/tools/testbed/run-ios.mjs layer-switch
import path from 'node:path';
const Q = process.env.LS_WATER ?? 'Vedder River';
const LINE = process.env.LS_LINE ?? `Show ${Q},.*`;

export const layerSwitchIos = {
  id: 'layer-switch', inAll: false, title: 'T1378 the layer switch on every map, iPhone (tabs, water map, spot location picker)',
  async run(ctx) {
    const d = ctx.device, sleep = d.sleep;
    const { coldStart, toMap, pageBack } = ctx.ios;
    const shot = (name) => d.screenshot(path.join(ctx.dir, `layer-switch-ios-${name}.png`));
    const needButton = (where) => { if (!d.screenText().some((x) => /^Choose layers/.test(x))) throw new Error(`${where}: no Layers button`); };
    await ctx.step('Satellite on, from the Rules tab', async () => {
      await coldStart(ctx, { ms: 600_000 });
      for (let i = 0; i < 3 && d.hasId('water-close'); i++) { ctx.flow('tap-id', { ID: 'water-close' }); await sleep(2000); }
      await toMap(ctx);
      ctx.flow('layers-satellite');
      await sleep(800);
      shot('layers-sheet');
      ctx.flow('tap-text', { TEXT: 'Done' });
      await ctx.settle({ ms: 8000, frame: true });
      shot('rules');
      needButton('Rules');
    });
    for (const tab of ['Conditions', 'Facts']) {
      await ctx.step(`${tab} tab: the switch, satellite drawn`, async () => {
        ctx.flow('tab', { TAB: tab });
        await ctx.settle({ ms: 8000, frame: true });
        shot(tab.toLowerCase());
        needButton(tab);
      });
    }
    await ctx.step(`${Q}: the water Map tab, the switch, its sheet; then its Facts map card`, async () => {
      await toMap(ctx);
      ctx.flow('search', { Q }); await sleep(2500);
      ctx.flow('open-result', { LINE });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: `the ${Q} page (water-back)` });
      ctx.flow('tap-id', { ID: 'water-view-map' });
      await ctx.settle({ ms: 8000, frame: true });
      shot('water-map');
      needButton('the water map');
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
      await sleep(1500);
      shot('water-map-sheet');
      ctx.flow('tap-text', { TEXT: 'Done' });
      await sleep(1000);
      ctx.flow('tap-id', { ID: 'water-view-info' });
      await ctx.until(() => d.hasId('water-info'), { ms: 30_000, what: 'the Info view' });
      await ctx.settle({ ms: 6000, frame: true });
      shot('facts-card');
      await pageBack(ctx); await sleep(1500);
    });
    await ctx.step('the spot location picker: the switch, satellite, its sheet', async () => {
      await toMap(ctx);
      ctx.flow('tab', { TAB: 'Spots' });
      await sleep(1500);
      ctx.flow('tap-id', { ID: 'spots-add' });
      await sleep(1500);
      ctx.flow('tap-id', { ID: 'add-mine' });
      for (let i = 0; i < 10 && !d.hasId('add-pick-use'); i++) {
        if (d.screenText().some((x) => /Allow .* to use your location/.test(x))) ctx.flow('ios-alert', { BUTTON: 'Allow While Using App' });
        await sleep(1500);
      }
      if (!d.hasId('add-pick-use')) throw new Error('the picker did not open');
      await ctx.settle({ ms: 8000, frame: true });
      shot('picker');
      needButton('the spot picker');
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
      await sleep(1500);
      shot('picker-sheet');
      ctx.flow('tap-text', { TEXT: 'Done' });
      await sleep(1000);
      ctx.flow('tap-text', { TEXT: 'Cancel' });
      await sleep(1500);
    });
    await ctx.step('the Map base put back', async () => {
      await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
      await sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' });
      await sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' });
    });
  },
};
