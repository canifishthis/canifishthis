// (T1449) iPHONE (Mapbox): THE RINGS' PRESS TARGETS FOLLOW THE MAP, the Android `corridor-rings-pan` scenario's twin: the
// stretch window open on the whole river of Mamquam River; the map panned from between the two rings; once it rests each
// ring's target has moved with the ring drawn; then a ring dragged from where it is now drawn moves it. Pictures:
// T1449-ios-rings-*.png. Not in `all`.
//   node app/tools/testbed/run-ios.mjs corridor-rings-pan-ios      (session-ios.sh --engine mapbox: n1_iphone_mapbox only)
import path from 'node:path';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';

const WATER = process.env.CORRIDOR_Q ?? 'Mamquam';
const LINE = process.env.CORRIDOR_ROW ?? '.*Mamquam River.*';
const words = (d) => [...d.screenText()];

export const corridorRingsPanIos = {
  id: 'corridor-rings-pan-ios',
  inAll: false,
  title: 'T1449: the rings\' press targets follow a pan on the iPhone; a ring dragged after it moves',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1449-ios-rings-${n}.png`));
    const ring = (re) => {
      const n = d.nodes().find((x) => re.test(x.desc) || re.test(x.text));
      return n ? { name: n.desc || n.text, cx: (n.box.x0 + n.box.x1) / 2, cy: (n.box.y0 + n.box.y1) / 2 } : null;
    };
    let before;

    await ctx.step(`${WATER}: its Map tab, the window open on the whole river`, async () => {
      d.appearance('light');
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await d.sleep(4000);
      ctx.flow('search', { Q: WATER });
      await d.sleep(2000);
      ctx.flow('open-result', { LINE });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page (water-back)' });
      ctx.flow('tap-id', { ID: 'water-view-map' });
      await ctx.until(() => d.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row (satellite-home-rail)' });
      await d.sleep(3000);
      ctx.flow('tap-id', { ID: 'satellite-home-rail' });
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      await ctx.until(() => words(d).some((w) => SAVE_SIZE_LINE.test(w)), { ms: 60_000, what: 'the window\'s size line' });
      await d.sleep(6000);
      const s = ring(/^Start of the part/), e = ring(/^End of the part/);
      if (!s || !e) throw new Error('the two rings are not on screen');
      before = { s, e };
      shot('1-before');
      return `rings at ${s.cx},${s.cy} and ${e.cx},${e.cy}`;
    }, { stop: true });

    await ctx.step('the map panned from between the rings: each ring\'s target moved with it', async () => {
      const { s, e } = before;
      const mx = (s.cx + e.cx) / 2, my = (s.cy + e.cy) / 2;
      const dx = (s.cx - e.cx) * 0.2, dy = (s.cy - e.cy) * 0.2;      // toward the lower ring: both stay on the map
      ctx.swipe([mx, my], [mx + dx, my + dy], 1500); await d.sleep(3500);
      const s2 = ring(/^Start of the part/), e2 = ring(/^End of the part/);
      if (!s2 || !e2) throw new Error('a ring\'s target is gone after the pan');
      const moved = Math.hypot(dx, dy), got = [Math.hypot(s2.cx - s.cx, s2.cy - s.cy), Math.hypot(e2.cx - e.cx, e2.cy - e.cy)];
      shot('2-panned');
      if (moved > 20 && (got[0] < moved * 0.5 || got[1] < moved * 0.5)) {
        throw new Error(`the targets did not follow the pan: the map moved ${moved.toFixed(0)} pt, the targets ${got.map((g) => g.toFixed(0))}`);
      }
      before = { s: s2, e: e2 };
      return `pan ${dx.toFixed(0)},${dy.toFixed(0)} (${moved.toFixed(0)} pt); targets moved ${got.map((g) => g.toFixed(0)).join(' and ')} pt`;
    });

    await ctx.step('a ring dragged from where it is now drawn: "From x km to y km"', async () => {
      const { s, e } = before;
      ctx.swipe([s.cx, s.cy], [s.cx + (e.cx - s.cx) * 0.3, s.cy + (e.cy - s.cy) * 0.3], 1500); await d.sleep(2500);
      const range = await ctx.until(() => words(d).find((w) => /^From [\d.]+ km to [\d.]+ km$/.test(w)), { ms: 10_000, what: '"From x km to y km"' });
      const s3 = ring(/^Start of the part/);
      shot('3-dragged');
      if (!s3 || Math.hypot(s3.cx - s.cx, s3.cy - s.cy) < 10) throw new Error('the ring did not move');
      return range;
    });
  },
};
