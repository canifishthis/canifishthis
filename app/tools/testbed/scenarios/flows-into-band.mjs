// (T1061) A MAP OPENED THROUGH "FLOWS INTO" HAS NO BLANK BAND. Stave Lake (a lake: no steps row) -> its "Flows into Blind Slough" (a river: the
// steps row) -> its "Flows into Hayward Lake" (a lake again). The Map bar (`water-map-bar`) keeps its height between waters of one shape (T731) but
// never from a river into a lake: the lake's bar used to stay as tall as the river's, 186 px of blank above its parts row. Each water's gap from
// the bar's top edge to its first row (`water-map-parts-one`, the lake's "This lake is one part") must be the bar's own padding, and the lake's
// bar no taller than the lake's bar was when opened fresh. FAILS on a gap over GAP_MAX_PX or on a lake's bar taller than its fresh one by 20 px.
//
//   node app/tools/testbed/run.mjs flows-into-band     FLOWS_Q / FLOWS_ROW: the first lake (default Stave Lake)
import path from 'node:path';
import { coldStart, openWater } from './common.mjs';
import { find, look, tap } from '../lib/screen.mjs';

const Q = process.env.FLOWS_Q ?? 'Stave Lake';
const ROW = process.env.FLOWS_ROW ?? 'Lake · Region 2 · MU 2-8 · near Stave Falls.*';
const GAP_MAX_PX = 90;

const read = async (d) => {
  const ns = await look(d);
  const bar = find(ns, 'resource-id="water-map-bar"'), row = find(ns, 'resource-id="water-map-parts-one"');
  return { ns, bar, row, gap: bar && row ? row.box.y0 - bar.box.y0 : null, height: bar ? bar.box.y1 - bar.box.y0 : null };
};

export const flowsIntoBand = {
  id: 'flows-into-band',
  title: `T1061: ${Q} → Flows into (a river) → Flows into (a lake): no blank band in the lake's Map bar`,
  async run(ctx) {
    const d = ctx.device;
    let fresh = null;
    await ctx.step('setup: Wi-Fi, a cold start', async () => { await d.net('wifi'); d.link('full', 'none'); await coldStart(ctx); }, { shot: false, stop: true });
    await ctx.step(`${Q} opened on its Map: the bar's height and gap when opened fresh`, async () => {
      await openWater(ctx, { q: Q, row: ROW, view: 'map' });
      await ctx.until(() => ctx.hasId('water-map-step-down'), { ms: 20_000, what: 'the Flows into link (water-map-step-down)' });
      fresh = await read(d);
      if (!fresh.bar || fresh.gap === null) throw new Error(`no map bar or no one-part row on ${Q} (water-map-bar / water-map-parts-one)`);
      return `bar ${fresh.height} px, gap ${fresh.gap} px`;
    });
    await ctx.step('Flows into the river (the steps row), then Flows into the lake: the lake\'s bar is its own height', async () => {
      tap(d, find(await look(d), 'resource-id="water-map-step-down"'));
      await ctx.until(() => ctx.hasId('water-map-leave-go'), { ms: 10_000, what: 'the Go to … confirm sheet (T1483)' });
      tap(d, find(await look(d), 'resource-id="water-map-leave-go"'));
      await ctx.until(() => ctx.hasId('water-map-steps'), { ms: 20_000, what: 'the river\'s Map (water-map-steps)' });
      await d.sleep(2500);
      tap(d, find(await look(d), 'resource-id="water-map-step-down"'));
      await ctx.until(() => ctx.hasId('water-map-leave-go'), { ms: 10_000, what: 'the Go to … confirm sheet (T1483)' });
      tap(d, find(await look(d), 'resource-id="water-map-leave-go"'));
      await ctx.until(async () => { const r = await read(d); return r.row && !(await look(d)).some((n) => n.id === 'water-map-steps'); }, { ms: 20_000, what: 'the next lake\'s Map (a one-part row, no steps)' });
      await d.sleep(2500);
      const r = await read(d);
      d.screenshot(path.join(ctx.dir, 'T1061-lake-via-flows-into.png'));
      if (r.gap > GAP_MAX_PX) throw new Error(`a blank band: ${r.gap} px from the bar's top to its first row (bar ${r.height} px; a fresh lake's was ${fresh.gap} px / ${fresh.height} px)`);
      if (r.height > fresh.height + 20) throw new Error(`the lake's bar is ${r.height} px, ${r.height - fresh.height} px taller than a fresh lake's (${fresh.height} px)`);
      return `gap ${r.gap} px, bar ${r.height} px (fresh lake: ${fresh.gap} / ${fresh.height})`;
    });
  },
};
