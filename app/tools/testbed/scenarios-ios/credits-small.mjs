// T1435 (iPhone): the Facts tab's small map: the logo and the printed credit line inside the map's width.
import path from 'node:path';
import { find, shown } from '../lib/screen.mjs';
const Q = process.env.CREDITS_SMALL_WATER ?? 'Coquitlam River';
const LINE = process.env.CREDITS_SMALL_LINE ?? `Show ${Q},.*Region 2.*`;
export const creditsSmallIos = {
  id: 'credits-small-ios', inAll: false, title: `T1435 the small Facts map's logo and credit line, iPhone (${Q})`,
  async run(ctx) {
    const d = ctx.device, sleep = d.sleep;
    await ctx.step(`${Q} → Info: the small map, shot`, async () => {
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      for (let i = 0; i < 3 && d.hasId('water-close'); i++) { ctx.flow('tap-id', { ID: 'water-close' }); await sleep(2000); }
      await ctx.ios.toMap(ctx);
      ctx.flow('search', { Q }); await sleep(2500);
      ctx.flow('open-result', { LINE });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: `the ${Q} page (water-back)` });
      ctx.flow('tap-id', { ID: 'water-view-info' });
      await ctx.until(() => d.hasId('water-info'), { ms: 30_000, what: 'the Info view (water-info)' });
      const H = d.nodes().reduce((m, n) => Math.max(m, n.box.y1), 0);
      const mapBox = () => { const n = find(d.nodes(), 'resource-id="stream-map-card-map"'); return n && shown(n) ? n.box : null; };
      for (let i = 0; i < 12; i++) {
        const b = mapBox();
        if (b && b.y0 > H * 0.25 && b.y1 < H * 0.85) break;
        ctx.swipe([10, H * 0.7], [6, H * 0.45], 450); await sleep(700);
      }
      await ctx.settle({ ms: 6000, frame: true });
      if (!mapBox()) throw new Error('the stream map card is not on screen');
      d.screenshot(path.join(ctx.dir, 'credits-small-ios-facts.png'));
      if (!d.hasId('map-credits-line')) throw new Error('the small map has no printed credit line');
      return 'ok';
    });
  },
};
