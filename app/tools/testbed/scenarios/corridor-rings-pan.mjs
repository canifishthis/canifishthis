// (T1449) THE RINGS' PRESS TARGETS FOLLOW THE MAP (Mapbox AVD): the water's Map tab, the stretch window open on the whole
// river; the map PANNED by a real touch from between the two rings; once it rests each ring's target (its accessibility
// node) has moved with the ring drawn; then a ring DRAGGED from where it is now drawn moves it ("From x km to y km").
// Pictures: out/<run>/T1449-rings-*.png. Not in `all`; needs no download.
//   node app/tools/testbed/run.mjs corridor-rings-pan        (session.sh --engine mapbox: the Mapbox AVD only)
import path from 'node:path';
import { coldStart, openWater, toMap } from './common.mjs';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';

const Q = process.env.CORRIDOR_Q ?? 'Mamquam';
const ROW = process.env.CORRIDOR_ROW ?? '.*Mamquam River.*';

export const corridorRingsPan = {
  id: 'corridor-rings-pan',
  inAll: false,
  title: 'T1449: the rings\' press targets follow a pan; a ring dragged after it moves',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1449-rings-${n}.png`));
    const text = () => d.screenText();
    const ring = (re) => d.screenNodes().find((n) => re.test(n.text)) ?? null;
    let before;

    await ctx.step(`${Q}: its Map tab, the window open on the whole river`, async () => {
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx);
      await toMap(ctx);
      ctx.flow('layers-satellite');
      ctx.flow('tap-text', { TEXT: 'Done' });
      await openWater(ctx, { q: Q, row: ROW, view: 'map' });
      await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row (satellite-home-rail)' });
      ctx.flow('tap-id', { ID: 'satellite-home-rail' });
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => text().some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the window\'s size line' });
      await d.sleep(6000);
      const s = ring(/^Start of the part/), e = ring(/^End of the part/);
      if (!s || !e) throw new Error('the two rings are not on screen');
      before = { s, e };
      shot('1-before');
      return `rings at ${s.cx},${s.cy} and ${e.cx},${e.cy}`;
    }, { stop: true });

    await ctx.step('the map panned from between the rings: each ring\'s target moved with it', async () => {
      const { s, e } = before;
      const mx = Math.round((s.cx + e.cx) / 2), my = Math.round((s.cy + e.cy) / 2);
      const dx = Math.round((s.cx - e.cx) * 0.2), dy = Math.round((s.cy - e.cy) * 0.2);   // toward the lower ring: both stay on the map
      d.sh(`input swipe ${mx} ${my} ${mx + dx} ${my + dy} 1500`); await d.sleep(3500);
      const s2 = ring(/^Start of the part/), e2 = ring(/^End of the part/);
      if (!s2 || !e2) throw new Error('a ring\'s target is gone after the pan');
      const moved = Math.hypot(dx, dy), got = [Math.hypot(s2.cx - s.cx, s2.cy - s.cy), Math.hypot(e2.cx - e.cx, e2.cy - e.cy)];
      shot('2-panned');
      if (moved > 40 && (got[0] < moved * 0.5 || got[1] < moved * 0.5)) {
        throw new Error(`the targets did not follow the pan: the map moved ${moved.toFixed(0)} px, the targets ${got.map((g) => g.toFixed(0))}`);
      }
      before = { s: s2, e: e2 };
      return `pan ${dx},${dy} (${moved.toFixed(0)} px); targets moved ${got.map((g) => g.toFixed(0)).join(' and ')} px`;
    });

    await ctx.step('a ring dragged from where it is now drawn: "From x km to y km"', async () => {
      const { s, e } = before;
      const x = Math.round(s.cx + (e.cx - s.cx) * 0.3), y = Math.round(s.cy + (e.cy - s.cy) * 0.3);
      d.sh(`input swipe ${s.cx} ${s.cy} ${x} ${y} 1500`); await d.sleep(2500);
      const range = await ctx.until(() => text().find((w) => /^From [\d.]+ km to [\d.]+ km$/.test(w)), { ms: 10_000, what: '"From x km to y km"' });
      const s3 = ring(/^Start of the part/);
      shot('3-dragged');
      if (!s3 || Math.hypot(s3.cx - s.cx, s3.cy - s.cy) < 20) throw new Error('the ring did not move');
      return range;
    });
  },
};
