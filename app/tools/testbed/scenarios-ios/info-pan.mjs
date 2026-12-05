// (T1419) THE INFO TAB'S SMALL MAP PANS; THE PAGE AROUND IT SCROLLS — on iOS (the simulator, MapLibre; a Mapbox simulator
// when the owner's `n1_iphone_mapbox` run is used). As the Android scenario (scenarios/info-pan.mjs): a one-finger drag that
// starts ON the river's small map moves the map and not the page; a one-finger drag in the left gutter scrolls the page; and
// the map pans again afterwards. Points are iOS points; the map's pixels are read from a simulator screenshot (scale =
// pixels per point). A pinch is not driven here (Maestro has no two-finger gesture): the pinch is the engine's own.
//
//   node app/tools/testbed/run-ios.mjs info-pan       (INFO_PAN_WATER="Coquitlam River")
import path from 'node:path';
import { changed, readPng } from '../lib/png.mjs';
import { find, shown } from '../lib/screen.mjs';

const Q = process.env.INFO_PAN_WATER ?? 'Coquitlam River';
const LINE = process.env.INFO_PAN_LINE ?? `Show ${Q},.*Region 2.*`;

export const infoPanIos = {
  id: 'info-pan',
  inAll: false,
  title: `T1419: iOS: on the Info tab a one-finger drag on the small map pans it, the page scrolls outside it (${Q})`,
  async run(ctx) {
    const d = ctx.device, sleep = d.sleep;
    let box = null, scale = 1, H = 0;
    const mapBox = () => { const n = find(d.nodes(), 'resource-id="stream-map-card-map"'); return n && shown(n) ? n.box : null; };
    const shot = (name) => { const f = path.join(ctx.dir, `T1419-ios-${name}.png`); d.screenshot(f); return readPng(f); };
    const inner = () => ({ x: Math.round((box.x0 + 10) * scale), y: Math.round((box.y0 + 10) * scale),
                           w: Math.round((box.x1 - box.x0 - 20) * scale), h: Math.round((box.y1 - box.y0 - 20) * scale) });
    const w = () => box.x1 - box.x0, h = () => box.y1 - box.y0;
    const mid = () => [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];

    await ctx.step(`${Q} → Info: the river's small map on screen`, async () => {
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      ctx.flow('search', { Q }); await sleep(2500);
      ctx.flow('open-result', { LINE });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: `the ${Q} page (water-back)` });
      ctx.flow('tap-id', { ID: 'water-view-info' });
      await ctx.until(() => d.hasId('water-info'), { ms: 30_000, what: 'the Info view (water-info)' });
      const ns = d.nodes();
      H = ns.reduce((m, n) => Math.max(m, n.box.y1), 0);
      for (let i = 0; i < 12; i++) {
        const b = mapBox();
        if (b && b.y0 > H * 0.25 && b.y1 < H * 0.85) break;
        ctx.swipe([10, H * 0.7], [6, H * 0.45], 450); await sleep(700);
      }
      await ctx.settle({ ms: 6000, frame: true });
      box = mapBox();
      if (!box) throw new Error('the stream map card is not on screen');
      const img = shot('0');
      scale = img.w / ns.reduce((m, n) => Math.max(m, n.box.x1), 1);
      return `map box ${JSON.stringify(box)}, ${scale.toFixed(2)} px per point`;
    });
    await ctx.step('one finger on the map: the map moves, the page does not', async () => {
      const a = shot('a'), [cx, cy] = mid();
      ctx.swipe([cx - w() * 0.15, cy + h() * 0.3], [cx + w() * 0.15, cy - h() * 0.3], 500);
      await ctx.settle({ ms: 2500, frame: true });
      const b = shot('pan'), after = mapBox();
      const moved = changed(a, b, inner()), pageMoved = after ? Math.abs(after.y0 - box.y0) : -1;
      const line = `map ${(moved * 100).toFixed(0)} % changed, page moved ${pageMoved} points`;
      if (pageMoved > 1) throw new Error(`the page scrolled under a drag on the map — ${line}`);
      if (moved < 0.05) throw new Error(`a one-finger drag did not move the map — ${line}`);
      return line;
    });
    await ctx.step('a FAST drag (a flick, 60 ms) on the map: diagonal and sideways flicks hold; a straight-vertical one is recorded', async () => {
      // a real flick takes 50-150 ms (on Android a straight-vertical one scrolls the page: T1419's KNOWN GAP; here it is measured)
      const a = shot('fast-a'), [cx, cy] = mid();
      const held = [[0.2, 0.3, -0.2, -0.3], [-0.2, -0.3, 0.2, 0.3], [0.25, 0, -0.25, 0]];
      const rows = [];
      for (const [i, [x0, y0, x1, y1]] of held.entries()) {
        ctx.swipe([cx + w() * x0, cy + h() * y0], [cx + w() * x1, cy + h() * y1], 60);
        await ctx.settle({ ms: 2000, frame: true });
        const after = mapBox();
        rows.push(after ? Math.round(Math.abs(after.y0 - box.y0)) : -1);
        if (rows[i] > 1 || rows[i] < 0) throw new Error(`the page scrolled under a 60 ms drag on the map (way ${i + 1}) — page moved ${rows.join(', ')} points`);
      }
      const moved = changed(a, shot('fast-b'), inner());
      if (moved < 0.05) throw new Error(`60 ms drags did not move the map (${(moved * 100).toFixed(0)} %)`);
      ctx.swipe([cx, cy + h() * 0.35], [cx, cy - h() * 0.35], 60);
      await ctx.settle({ ms: 2000, frame: true });
      const after = mapBox();
      const vertical = after ? Math.round(Math.abs(after.y0 - box.y0)) : null;
      if (vertical === null || vertical > 1) {
        ctx.finding(`T1419: a 60 ms straight-vertical flick on the map scrolled the page on iOS (${vertical === null ? 'the map left the screen' : `${vertical} points`})`);
        for (let i = 0; i < 12 && !(mapBox() && mapBox().y0 > H * 0.25 && mapBox().y1 < H * 0.85); i++) { ctx.swipe([(box.x0 + box.x1) / 2, H * 0.45], [(box.x0 + box.x1) / 2, H * 0.75], 450); await sleep(700); }
        box = mapBox();
        if (!box) throw new Error('the map could not be brought back on screen after the vertical flick');
      }
      return `three 60 ms flicks held: page moved ${rows.join(', ')} points; map ${(moved * 100).toFixed(0)} % changed · straight-vertical flick: page ${vertical === 0 || (vertical !== null && vertical <= 1) ? 'held' : `MOVED (${vertical === null ? 'map off screen' : `${vertical} points`})`}`;
    });
    await ctx.step('one finger under the map scrolls the page; then the map pans again', async () => {
      // beside the map: on the card's own text under it (the edge strip is the system's swipe), a page drag
      const x = (box.x0 + box.x1) / 2, y = Math.min(box.y1 + 60, H - 40);
      ctx.swipe([x, y], [x, y - 200], 450); await ctx.settle({ ms: 2000, frame: true });
      const after = mapBox(), scrolled = after ? box.y0 - after.y0 : null;
      if (scrolled === null || scrolled < 40) throw new Error(`a drag in the gutter did not scroll the page (the map moved ${scrolled} points)`);
      box = after;
      const a = shot('c'), [cx, cy] = mid();
      ctx.swipe([cx + w() * 0.2, cy], [cx - w() * 0.2, cy], 400); await ctx.settle({ ms: 2500, frame: true });
      const moved = changed(a, shot('again'), inner());
      if (moved < 0.05) throw new Error(`after the page scrolled, a drag on the map did not move it (${(moved * 100).toFixed(0)} %)`);
      return `page scrolled ${scrolled} points; the map moves again (${(moved * 100).toFixed(0)} %)`;
    });
  },
};
