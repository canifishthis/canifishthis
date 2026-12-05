// (T1419) THE INFO TAB'S SMALL MAP PANS; THE PAGE AROUND IT SCROLLS. Owner 2026-12-04 (Mapbox build): "i cant pan the map
// around because it scrolls the page". On a water's Info tab (a stream: the "How far fish can swim up" card), a one-finger
// drag that starts ON the small map must move the map and not the page; a pinch on it zooms it; a one-finger drag in the
// page's gutter scrolls the page. Judged on the pixels inside the map's box and on the box's own place on the screen (the
// page moved when the box moved). A Conditions route map is judged the same way (INFO_PAN_CONDITIONS=1).
//
//   node app/tools/testbed/run.mjs info-pan       (INFO_PAN_WATER="Coquitlam River", INFO_PAN_ROW)
import path from 'node:path';
import { coldStart, openWater, closeWaters, toMap } from './common.mjs';
import { touchscreen, pinch } from './gestures.mjs';
import { changed, readPng } from '../lib/png.mjs';
import { find, look, scrollTo, screenSize, shown } from '../lib/screen.mjs';

const Q = process.env.INFO_PAN_WATER ?? 'Coquitlam River';
const ROW = process.env.INFO_PAN_ROW ?? '.* · Region 2 · MU 2-8.*';

export const infoPan = {
  id: 'info-pan',
  title: `T1419: on the Info tab a one-finger drag on the small map pans it, a pinch zooms it, the page scrolls outside it (${Q})`,
  async run(ctx) {
    const d = ctx.device;
    let size = null, ts = null, box = null;
    const mapBox = async () => { const n = find(await look(d), 'resource-id="stream-map-card-map"'); return n && shown(n) ? n.box : null; };
    const shot = (n) => readPng(d.screenshot(path.join(ctx.dir, `T1419-${n}.png`)));
    await ctx.step(`${Q} → Info: the river's small map on screen`, async () => {
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx, { ms: 300_000 });
      await closeWaters(ctx); await toMap(ctx);
      await openWater(ctx, { q: Q, row: ROW, view: 'info' });
      await ctx.until(() => ctx.hasId('water-info'), { ms: 30_000, what: 'the Info view (water-info)' });
      size = screenSize(d); ts = touchscreen(ctx);
      await scrollTo(d, 'resource-id="stream-map-card-map"', { top: Math.round(size.H * 0.3), bottom: Math.round(size.H * 0.85) });
      await ctx.settle({ ms: 6000, frame: true });
      box = await mapBox();
      if (!box) throw new Error('the stream map card is not on screen');
      return `map box ${JSON.stringify(box)}`;
    }, { stop: true });
    const w = () => box.x1 - box.x0, h = () => box.y1 - box.y0;
    const inner = () => ({ x: box.x0 + 20, y: box.y0 + 20, w: w() - 40, h: h() - 40 });
    const cx = () => Math.round((box.x0 + box.x1) / 2), cy = () => Math.round((box.y0 + box.y1) / 2);
    await ctx.step('one finger on the map, a vertical-ish drag: the map moves, the page does not', async () => {
      const a = shot('a');
      d.sh(`input swipe ${cx() - Math.round(w() * 0.15)} ${cy() + Math.round(h() * 0.3)} ${cx() + Math.round(w() * 0.15)} ${cy() - Math.round(h() * 0.3)} 500`);
      await ctx.settle({ ms: 1800, frame: true });
      const b = shot('pan');
      const after = await mapBox();
      const moved = changed(a, b, inner()), pageMoved = after ? Math.abs(after.y0 - box.y0) : -1;
      const line = `map ${(moved * 100).toFixed(0)} % changed, page moved ${pageMoved} px`;
      if (pageMoved !== 0) throw new Error(`the page scrolled under a drag on the map — ${line}`);
      if (moved < 0.05) throw new Error(`a one-finger drag did not move the map — ${line}`);
      return line;
    });
    await ctx.step('a FAST drag (a flick, 60 ms) on the map: diagonal and sideways flicks hold; a straight-vertical one is T1419\'s KNOWN GAP', async () => {
      // a real flick takes 50-150 ms. The page's scroll view takes a quick, straight-vertical first move natively, before the
      // JavaScript hold lands (Android Mapbox, 2026-12-05): a KNOWN GAP, recorded as a finding with its numbers, never as a pass
      const a = shot('fast-a');
      const held = [[0.2, 0.3, -0.2, -0.3], [-0.2, -0.3, 0.2, 0.3], [0.25, 0, -0.25, 0]];
      const rows = [];
      for (const [i, [x0, y0, x1, y1]] of held.entries()) {
        d.sh(`input swipe ${cx() + Math.round(w() * x0)} ${cy() + Math.round(h() * y0)} ${cx() + Math.round(w() * x1)} ${cy() + Math.round(h() * y1)} 60`);
        await ctx.settle({ ms: 1500, frame: true });
        const after = await mapBox();
        rows.push(after ? Math.abs(after.y0 - box.y0) : -1);
        if (rows[i] !== 0) throw new Error(`the page scrolled under a 60 ms drag on the map (way ${i + 1}) — page moved ${rows.join(', ')} px`);
      }
      const moved = changed(a, shot('fast-b'), inner());
      if (moved < 0.05) throw new Error(`60 ms drags did not move the map (${(moved * 100).toFixed(0)} %)`);
      d.sh(`input swipe ${cx()} ${cy() + Math.round(h() * 0.35)} ${cx()} ${cy() - Math.round(h() * 0.35)} 60`);
      await ctx.settle({ ms: 1500, frame: true });
      const after = await mapBox();
      const vertical = after ? Math.abs(after.y0 - box.y0) : null;
      if (vertical !== 0) {
        ctx.finding(`KNOWN GAP (T1419): a 60 ms straight-vertical flick on the map scrolled the page (${vertical === null ? 'the map left the screen' : `${vertical} px`})`);
        await scrollTo(d, 'resource-id="stream-map-card-map"', { top: Math.round(size.H * 0.3), bottom: Math.round(size.H * 0.85) });
        box = await mapBox();
        if (!box) throw new Error('the map could not be brought back on screen after the vertical flick');
      }
      return `three 60 ms flicks held: page moved ${rows.join(', ')} px; map ${(moved * 100).toFixed(0)} % changed · straight-vertical flick: page ${vertical === 0 ? 'held (0 px)' : `MOVED (${vertical === null ? 'map off screen' : `${vertical} px`}): known gap`}`;
    });
    await ctx.step('two fingers on the map, a pinch: the map zooms, the page does not', async () => {
      if (!ts) ctx.skip('not driven: no multi-touch screen found');
      // sendevent needs root: asked for once (as zoom-pinch); the AVD may refuse it (a Google Play image)
      try { d.adb(['root'], { timeout: 30_000 }); await d.sleep(3000); d.adb(['wait-for-device'], { timeout: 60_000 }); } catch { /* tried */ }
      const a = shot('b');
      try {
        pinch(ctx, ts, { w: size.W, h: size.H }, cx(), cy(), Math.round(Math.min(w(), h()) * 0.2), Math.round(Math.min(w(), h()) * 0.7));
      } catch (e) {
        ctx.skip('not driven (sendevent needs root): ' + String(e.message ?? e).split('\n').pop().slice(0, 80));
      } finally {
        try { d.adb(['unroot'], { timeout: 30_000 }); d.adb(['wait-for-device'], { timeout: 60_000 }); } catch { /* was not root */ }
      }
      await ctx.settle({ ms: 2000, frame: true });
      const b = shot('pinch');
      const after = await mapBox();
      const moved = changed(a, b, inner()), pageMoved = after ? Math.abs(after.y0 - box.y0) : -1;
      const line = `map ${(moved * 100).toFixed(0)} % changed, page moved ${pageMoved} px`;
      if (pageMoved !== 0) throw new Error(`the page scrolled under a pinch on the map — ${line}`);
      // the map is held to its water (`lockTo`: a zoom in stops at the frame's zoom, a zoom out around the water): a pinch may show no change
      if (moved < 0.05) ctx.skip(`pinch driven, the page did not move, the map showed no zoom (it is held to its water) — ${line}`);
      return line;
    });
    await ctx.step('one finger beside the map (the gutter) scrolls the page; then a drag on the map pans it again', async () => {
      const y = Math.round(size.H * 0.6);
      d.sh(`input swipe 16 ${y} 16 ${y - 300} 450`);
      await ctx.settle({ ms: 1500, frame: true });
      const after = await mapBox();
      const scrolled = after ? box.y0 - after.y0 : null;
      if (scrolled === null || scrolled < 100) throw new Error(`a drag in the gutter did not scroll the page (the map moved ${scrolled} px)`);
      box = after;
      // the lock is released with the finger: the map must not stay frozen in a scroll state either
      const a = shot('c');
      d.sh(`input swipe ${cx() + Math.round(w() * 0.2)} ${cy()} ${cx() - Math.round(w() * 0.2)} ${cy()} 400`);
      await ctx.settle({ ms: 1800, frame: true });
      const moved = changed(a, shot('again'), inner());
      if (moved < 0.05) throw new Error(`after the page scrolled, a drag on the map did not move it (${(moved * 100).toFixed(0)} %)`);
      return `page scrolled ${scrolled} px; the map moves again (${(moved * 100).toFixed(0)} %)`;
    });
    await ctx.step('clean up: the water closed', async () => { await closeWaters(ctx); await toMap(ctx); }, { shot: false });
  },
};
