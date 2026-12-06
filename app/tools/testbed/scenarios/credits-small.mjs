// T1435 (owner 2026-12-06: "make sure scale and attribution + watermark are done proper on these small maps too"): the Facts
// tab's small map (StreamMapCard) on a Mapbox phone: the logo, and the printed credit line inside the map's own width.
import path from 'node:path';
import { coldStart, openWater, closeWaters, toMap } from './common.mjs';
import { find, look, scrollTo, screenSize, shown } from '../lib/screen.mjs';
const Q = process.env.CREDITS_SMALL_WATER ?? 'Coquitlam River';
const ROW = process.env.CREDITS_SMALL_ROW ?? '.* · Region 2 · MU 2-8.*';
export const creditsSmall = {
  id: 'credits-small', inAll: false, title: `T1435 the small Facts map's logo and credit line (${Q})`,
  async run(ctx) {
    const d = ctx.device;
    await ctx.step(`${Q} → Info: the small map, shot`, async () => {
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx, { ms: 300_000 });
      await closeWaters(ctx); await toMap(ctx);
      await openWater(ctx, { q: Q, row: ROW, view: 'info' });
      await ctx.until(() => ctx.hasId('water-info'), { ms: 30_000, what: 'the Info view (water-info)' });
      const size = screenSize(d);
      await scrollTo(d, 'resource-id="stream-map-card-map"', { top: Math.round(size.H * 0.3), bottom: Math.round(size.H * 0.85) });
      await ctx.settle({ ms: 6000, frame: true });
      const n = find(await look(d), 'resource-id="stream-map-card-map"');
      if (!n || !shown(n)) throw new Error('the stream map card is not on screen');
      d.screenshot(path.join(ctx.dir, 'credits-small-android-facts.png'));
      if (!ctx.hasId('map-credits-line')) throw new Error('the small map has no printed credit line');
      return `map box ${JSON.stringify(n.box)}`;
    });
  },
};
