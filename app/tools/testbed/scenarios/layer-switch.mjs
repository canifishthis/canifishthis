// (T1378, owner pick A 2026-12-03) THE LAYER SWITCH ON EVERY MAP, on the phone: Satellite chosen once, then each map
// surface is shot with its Layers button (Rules, Conditions, Facts, a water's Map, the spot location picker, and the picker
// again with no connection). Not in `all`. The map is put back to Map at the end.
//
//   node app/tools/testbed/run.mjs layer-switch
import path from 'node:path';
import { coldStart, openWater, closeWaters, toMap } from './common.mjs';

const Q = process.env.LS_WATER ?? 'Vedder River';
const ROW = process.env.LS_ROW ?? 'Stream · .*';

export const layerSwitch = {
  id: 'layer-switch', inAll: false, title: 'T1378 the layer switch on every map (tabs, water map, spot location picker)',
  async run(ctx) {
    const d = ctx.device;
    const shot = (name) => d.screenshot(path.join(ctx.dir, `layer-switch-android-${name}.png`));
    const needButton = (where) => { if (!d.screenText().some((x) => /^Choose layers/.test(x))) throw new Error(`${where}: no Layers button`); };
    await ctx.step('Satellite on, from the Rules tab', async () => {
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx, { ms: 300_000 });
      await closeWaters(ctx); await toMap(ctx);
      ctx.flow('layers-satellite');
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
    await ctx.step(`${Q}: the water Map tab, the switch, its sheet`, async () => {
      await openWater(ctx, { q: Q, row: ROW, view: 'map' });
      await ctx.settle({ ms: 8000, frame: true });
      shot('water-map');
      needButton('the water map');
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
      await d.sleep(1500);
      shot('water-map-sheet');
      ctx.flow('tap-text', { TEXT: 'Done' });
      await d.sleep(1000);
      await closeWaters(ctx);
    });
    await ctx.step(`${Q}: the Facts map card (a small map: no switch yet, owner to pick)`, async () => {
      await openWater(ctx, { q: Q, row: ROW, view: 'info' });
      await ctx.until(() => ctx.hasId('water-info'), { ms: 30_000, what: 'the Info view' });
      await ctx.settle({ ms: 6000, frame: true });
      shot('facts-card');
      await closeWaters(ctx);
    });
    await ctx.step('the spot location picker: the switch, satellite online, its sheet; then offline', async () => {
      await toMap(ctx);
      ctx.flow('tab', { TAB: 'Spots' });
      await ctx.until(() => ctx.hasId('spots-add'), { ms: 15_000, what: 'Add on the Spots list' });
      ctx.flow('tap-id', { ID: 'spots-add' });
      await ctx.until(() => ctx.hasId('add-mine'), { ms: 15_000, what: 'At my location' });
      ctx.flow('tap-id', { ID: 'add-mine' });
      const up = await ctx.until(() => {
        if (d.screenText().some((x) => /Allow .* location/.test(x))) { ctx.flow('tap-text', { TEXT: 'While using the app' }); return false; }
        return ctx.hasId('add-pick-use');
      }, { ms: 30_000, soft: true });
      if (!up) throw new Error('the picker did not open');
      await ctx.settle({ ms: 8000, frame: true });
      shot('picker-online');
      needButton('the spot picker');
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
      await d.sleep(1500);
      shot('picker-sheet');
      ctx.flow('tap-text', { TEXT: 'Done' });
      await d.sleep(1000);
      await d.net('offline');
      await d.sleep(6000);
      shot('picker-offline');
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
      await d.sleep(1500);
      shot('picker-offline-sheet');
      ctx.flow('tap-text', { TEXT: 'Done' });
      await d.net('wifi');
      d.sh('input keyevent 4'); await d.sleep(1200);
    });
    await ctx.step('the Map base put back', async () => {
      await closeWaters(ctx); await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
      await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' });
      await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' });
    });
  },
};
