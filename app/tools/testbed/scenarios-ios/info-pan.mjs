// (T1419) THE INFO TAB'S SMALL MAP PANS; THE PAGE AROUND IT SCROLLS — on iOS (the simulator; Mapbox, the phone's only map
// since T1433). As the Android scenario (scenarios/info-pan.mjs): a one-finger drag that
// starts ON the river's small map moves the map and not the page; a one-finger drag in the left gutter scrolls the page; and
// the map pans again afterwards. (T1637) Since T1507 the map is pinned at the top: the page's own texts under it say whether
// the page scrolled, not the map's box. Points are iOS points; the map's pixels are read from a simulator screenshot (scale =
// pixels per point). A pinch is not driven here (Maestro has no two-finger gesture): the pinch is the engine's own.
//
//   node app/tools/testbed/run-ios.mjs info-pan       (INFO_PAN_WATER="Coquitlam River")
import path from 'node:path';
import { changed, readPng } from '../lib/png.mjs';
import { find, pageShift, shown } from '../lib/screen.mjs';

const Q = process.env.INFO_PAN_WATER ?? 'Coquitlam River';
const LINE = process.env.INFO_PAN_LINE ?? `Show ${Q},.*Region 2.*`;

export const infoPanIos = {
  id: 'info-pan',
  inAll: false,
  title: `T1419: iOS: on the Info tab a one-finger drag on the small map pans it, the page scrolls outside it (${Q})`,
  async run(ctx) {
    const d = ctx.device, sleep = d.sleep;
    let box = null, scale = 1, H = 0;
    const mapBox = () => { const n = find(d.nodes(), 'resource-id="stream-pinned-map"'); return n && shown(n) ? n.box : null; };
    /** how far the page under the pinned map moved since `before` (points, either way); null: past what the screen shows */
    const pageMovedSince = (before) => { const s = pageShift(before, d.nodes(), box.y1); return s === null ? null : Math.abs(s); };
    const shot = (name) => { const f = path.join(ctx.dir, `T1419-ios-${name}.png`); d.screenshot(f); return readPng(f); };
    const inner = () => ({ x: Math.round((box.x0 + 10) * scale), y: Math.round((box.y0 + 10) * scale),
                           w: Math.round((box.x1 - box.x0 - 20) * scale), h: Math.round((box.y1 - box.y0 - 20) * scale) });
    const w = () => box.x1 - box.x0, h = () => box.y1 - box.y0;
    const mid = () => [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];

    await ctx.step(`${Q} → Info: the river's small map on screen`, async () => {
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      // the app reopens on the water the last run left (its state is kept): closed first, as a reader would
      for (let i = 0; i < 3 && d.hasId('water-close'); i++) { ctx.flow('tap-id', { ID: 'water-close' }); await sleep(2000); }
      await ctx.ios.toMap(ctx);   // and the Rules tab: the app reopens on whichever tab the last run left
      ctx.flow('search', { Q }); await sleep(2500);
      ctx.flow('open-result', { LINE });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: `the ${Q} page (water-back)` });
      ctx.flow('tap-id', { ID: 'water-view-info' });
      await ctx.until(() => d.hasId('water-info'), { ms: 30_000, what: 'the Info view (water-info)' });
      const ns = d.nodes();
      H = ns.reduce((m, n) => Math.max(m, n.box.y1), 0);
      await ctx.until(mapBox, { ms: 30_000, what: "the river's pinned map (stream-pinned-map)" });
      await ctx.settle({ ms: 6000, frame: true });
      box = mapBox();
      if (!box) throw new Error("the river's pinned map is not on screen");
      if (pageShift(d.nodes(), d.nodes(), box.y1) !== 0) throw new Error('no text of the page is on screen under the map: nothing to judge a scroll by');
      const img = shot('0');
      scale = img.w / ns.reduce((m, n) => Math.max(m, n.box.x1), 1);
      return `map box ${JSON.stringify(box)}, ${scale.toFixed(2)} px per point`;
    });
    await ctx.step('one finger on the map: the map moves, the page does not', async () => {
      const a = shot('a'), page = d.nodes(), [cx, cy] = mid();
      ctx.swipe([cx - w() * 0.15, cy + h() * 0.3], [cx + w() * 0.15, cy - h() * 0.3], 500);
      await ctx.settle({ ms: 2500, frame: true });
      const moved = changed(a, shot('pan'), inner()), pageMoved = pageMovedSince(page);
      const line = `map ${(moved * 100).toFixed(0)} % changed, page moved ${pageMoved} points`;
      if (pageMoved === null || pageMoved > 1) throw new Error(`the page scrolled under a drag on the map — ${line}`);
      if (moved < 0.05) throw new Error(`a one-finger drag did not move the map — ${line}`);
      return line;
    });
    await ctx.step('a FAST drag (a flick, 60 ms) on the map, four ways: measured; a flick that scrolls the page is recorded', async () => {
      // a real flick takes 50-150 ms (on Android the page's scroll view can take one: T1419's KNOWN GAP; here it is measured)
      const ways = [['diagonal up', 0.2, 0.3, -0.2, -0.3], ['diagonal down', -0.2, -0.3, 0.2, 0.3], ['sideways', 0.25, 0, -0.25, 0], ['straight up', 0, 0.35, 0, -0.35]];
      const rows = [];
      let mapMoved = 0;
      for (const [name, x0, y0, x1, y1] of ways) {
        const a = shot('fast-a'), before = d.nodes(), [cx, cy] = mid();
        ctx.swipe([cx + w() * x0, cy + h() * y0], [cx + w() * x1, cy + h() * y1], 60);
        await ctx.settle({ ms: 2000, frame: true });
        const page = pageMovedSince(before);
        const held = page !== null && page <= 1;
        if (held) mapMoved = Math.max(mapMoved, changed(a, shot('fast-b'), inner()));
        rows.push(`${name}: page ${held ? 'held' : `MOVED (${page === null ? 'more than the screen' : `${page} points`})`}`);
        if (!held) {
          ctx.finding(`T1419: a 60 ms ${name} flick on the map scrolled the page on iOS (${page === null ? 'more than the screen' : `${page} points`})`);
          for (let i = 0; i < 4; i++) { ctx.swipe([8, H * 0.6], [8, H * 0.85], 300); await sleep(700); }   // the page back at its top
        }
      }
      return rows.join(' · ') + ` · map up to ${(mapMoved * 100).toFixed(0)} % changed on a held flick`;
    });
    await ctx.step('one finger under the map scrolls the page; then the map pans again', async () => {
      // beside the map: on the card's own text under it (the edge strip is the system's swipe), a page drag
      const x = (box.x0 + box.x1) / 2, y = Math.min(box.y1 + 260, H - 40), before = d.nodes();
      ctx.swipe([x, y], [x, y - 200], 450); await ctx.settle({ ms: 2000, frame: true });
      const scrolled = pageShift(before, d.nodes(), box.y1), after = mapBox();
      if (scrolled === null || scrolled < 40) throw new Error(`a drag under the map did not scroll the page (it moved ${scrolled} points)`);
      if (!after || Math.abs(after.y0 - box.y0) > 1) throw new Error('the map is pinned, but it moved with the page');
      const a = shot('c'), [cx, cy] = mid();
      // (T1637) back towards the river (north-west): the flicks above leave the map at the south-east edge of its hold (`lockTo`), where a
      // drag further out moves nothing and one along the edge slides flat grey over flat grey
      ctx.swipe([cx - w() * 0.2, cy - h() * 0.3], [cx + w() * 0.2, cy + h() * 0.3], 400); await ctx.settle({ ms: 2500, frame: true });
      const moved = changed(a, shot('again'), inner());
      if (moved < 0.05) throw new Error(`after the page scrolled, a drag on the map did not move it (${(moved * 100).toFixed(0)} %)`);
      return `page scrolled ${scrolled} points; the map moves again (${(moved * 100).toFixed(0)} %)`;
    });
  },
};
