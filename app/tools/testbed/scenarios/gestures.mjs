// (T300 item 5) THE SMALL MAPS TAKE A PAN AND A PINCH: on a water's Map view and on its Conditions route map, a
// one-finger drag moves the map (the page around it does not scroll instead) and a two-finger pinch zooms it. The
// drag is `input swipe`; the pinch is two touch slots written to the emulator's touchscreen (`sendevent`, multi-touch
// protocol B) in one shell call. Judged on the pixels inside the map's own box, before and after.
//
//   node app/tools/testbed/run.mjs gestures       (GESTURE_WATER="Vedder River")
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';
import { fromTop, openBasis, routeMap } from './route-scroll.mjs';
import { changed, readPng } from '../lib/png.mjs';
import { find, screenNow, shown } from '../lib/screen.mjs';

const WATER = process.env.GESTURE_WATER ?? 'Vedder River';

/** The touchscreen's event node and its axis ranges (`getevent -pl`). */
export function touchscreen(ctx) {
  const out = ctx.device.sh('getevent -pl');
  for (const blk of out.split(/\nadd device \d+: /)) {
    const dev = /^(?:add device \d+: )?(\/dev\/input\/event\d+)/.exec(blk)?.[1];
    const mx = /ABS_MT_POSITION_X\s*:.*?max (\d+)/.exec(blk), my = /ABS_MT_POSITION_Y\s*:.*?max (\d+)/.exec(blk);
    if (dev && mx && my) return { dev, maxX: Number(mx[1]), maxY: Number(my[1]), pressure: /ABS_MT_PRESSURE/.test(blk),
                                  slot: /ABS_MT_SLOT/.test(blk) };
  }
  return null;
}

/** Two fingers from `d0` apart to `d1` apart (px, along x) about (cx, cy), in `steps` frames. */
export function pinch(ctx, ts, size, cx, cy, d0, d1, steps = 12) {
  const sx = ts.maxX / size.w, sy = ts.maxY / size.h, D = ts.dev;
  const ev = (t, c, v) => `sendevent ${D} ${t} ${c} ${v}`;
  const lines = [];
  for (let i = 0; i <= steps; i++) {
    const d = d0 + ((d1 - d0) * i) / steps;
    const pts = [[cx - d / 2, cy], [cx + d / 2, cy]];
    pts.forEach(([x, y], k) => {
      lines.push(ev(3, 47, k));                                              // ABS_MT_SLOT
      if (i === 0) lines.push(ev(3, 57, 100 + k));                           // ABS_MT_TRACKING_ID
      lines.push(ev(3, 53, Math.round(x * sx)), ev(3, 54, Math.round(y * sy)));
      if (ts.pressure) lines.push(ev(3, 58, 50));
    });
    if (i === 0) lines.push(ev(1, 330, 1));                                  // BTN_TOUCH down
    lines.push(ev(0, 0, 0));                                                 // SYN_REPORT
  }
  lines.push(ev(3, 47, 0), ev(3, 57, -1), ev(3, 47, 1), ev(3, 57, -1), ev(1, 330, 0), ev(0, 0, 0));
  ctx.device.sh(lines.join('; '));
}

const px = (b) => (b && b.x1 > b.x0 && b.y1 > b.y0 ? { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 } : null);

/** The water's Map view: the map from the view's top (`water-map`) down to its bar (`water-map-bar`), px; null when either is not
 *  on screen, and while the waiting cover lies over the map (its going would read as a pan). By the app's own ids: the map's spoken label ("Showing a Map…") was MapLibre's, gone from the phones with T1433. */
export function waterMapBox(nodes) {
  if (shown(find(nodes, 'resource-id="water-map-cover"')) || shown(find(nodes, 'resource-id="water-map-waiting"'))) return null;
  const view = find(nodes, 'resource-id="water-map"'), bar = find(nodes, 'resource-id="water-map-bar"');
  return shown(view) && shown(bar) ? px({ ...view.box, y1: bar.box.y0 }) : null;
}

/** `boxOf`: the map's box now ({ x, y, w, h } px), null when it is not on screen */
async function drive(ctx, label, size, ts, boxOf) {
  const shot = (n) => readPng(ctx.device.screenshot(path.join(ctx.dir, `T300-${label}-${n}.png`)));
  const box = await boxOf();
  if (!box) throw new Error('no map on screen');
  const inner = { x: box.x + 20, y: box.y + 20, w: box.w - 40, h: box.h - 40 };
  const cx = Math.round(box.x + box.w / 2), cy = Math.round(box.y + box.h / 2);
  const a = shot('a');
  // one finger, mostly sideways with some vertical travel (a vertical drag is what a page scroll would take)
  ctx.device.sh(`input swipe ${cx - Math.round(box.w * 0.25)} ${cy + Math.round(box.h * 0.15)} ${cx + Math.round(box.w * 0.25)} ${cy - Math.round(box.h * 0.15)} 500`);
  await ctx.settle({ ms: 1800, frame: true });
  const b = shot('pan');
  const after = await boxOf();
  const panMoved = changed(a, b, inner), boxMoved = after ? Math.abs(after.y - box.y) : -1;
  const out = [`box ${box.w}x${box.h}@${box.x},${box.y}`, `pan: map ${(panMoved * 100).toFixed(0)} % changed, box moved ${boxMoved} px`];
  let fail = null;
  if (panMoved < 0.05) fail = 'a one-finger drag did not move the map';
  else if (boxMoved !== 0) fail = `the page moved under the drag (${boxMoved} px)`;
  if (ts) {
    const d0 = Math.round(Math.min(box.w, box.h) * 0.2), d1 = Math.round(Math.min(box.w, box.h) * 0.7);
    try { pinch(ctx, ts, size, cx, cy, d0, d1); } catch (e) {
      // sendevent needs root on a Google Play image: the pinch cannot be driven, say so (the pan result stands)
      out.push(`pinch: not driven (${String(e.message ?? e).split('\n').pop().slice(0, 80)})`);
      if (fail) throw new Error(`${fail} — ${out.join(' · ')}`);
      return out.join(' · ');
    }
    await ctx.settle({ ms: 2000, frame: true });
    const c = shot('pinch');
    const pinchMoved = changed(b, c, inner), box2 = await boxOf();
    out.push(`pinch: map ${(pinchMoved * 100).toFixed(0)} % changed, box moved ${box2 ? Math.abs(box2.y - box.y) : -1} px`);
    if (!fail && pinchMoved < 0.05) fail = 'a two-finger pinch did not zoom the map';
  } else out.push('pinch: no multi-touch screen found (getevent), not driven');
  if (fail) throw new Error(`${fail} — ${out.join(' · ')}`);
  return out.join(' · ');
}

export const gestures = {
  id: 'gestures',
  title: `T300 item 5: pan + pinch on the water Map view and the Conditions route map (${WATER})`,
  async run(ctx) {
    let size = null, ts = null;
    await ctx.step(`${WATER} opened from search`, async () => {
      await ctx.device.net('wifi'); ctx.device.link('full', 'none');
      await coldStart(ctx, { ms: 90_000 });
      await toMap(ctx);
      const m = /(\d+)x(\d+)/.exec(ctx.device.sh('wm size'));
      size = { w: Number(m?.[1] ?? 1080), h: Number(m?.[2] ?? 2400) };
      ts = touchscreen(ctx);
      ctx.flow('search', { Q: WATER });
      ctx.flow('open-result', { LINE: WATER });
      // the water's own view strip by id (its words "Map" / "Conditions" are the tab bar's too)
      await ctx.until(() => ctx.hasId('water-view-map'), { ms: 20_000, what: 'the water view strip (water-view-map)', soft: true });
      if (!ctx.hasId('water-view-map')) {
        const w = ctx.device.screenText();
        throw new Error(`no water views (saw: ${w.slice(0, 10).join(' | ').slice(0, 300)})`);
      }
      return ts ? `touchscreen ${ts.dev} (${ts.maxX}x${ts.maxY}${ts.pressure ? ', pressure' : ''})` : 'no touchscreen found';
    });
    await ctx.step('the water Map view: pan + pinch', async () => {
      ctx.flow('tap-id', { ID: 'water-view-map' });
      await ctx.settle({ ms: 5000, frame: true });
      const boxOf = () => waterMapBox(screenNow(ctx.device));
      await ctx.until(boxOf, { ms: 20_000, what: 'the water\'s map over its bar (water-map, water-map-bar)' });
      await ctx.settle({ ms: 5000, frame: true });                            // drawn and at rest before the first shot
      return drive(ctx, 'mapview', size, ts, boxOf);
    });
    await ctx.step('the Conditions route map: pan + pinch', async () => {
      ctx.flow('tap-id', { ID: 'water-view-conditions' });
      await ctx.settle({ ms: 8000, frame: true });                            // the routes in before the map mounts
      // (T920) the route map sits under the chart: the page is scrolled until it is whole on screen
      await ctx.until(() => ctx.hasId('river-page'), { ms: 30_000, what: 'the Conditions view (river-page)' });
      openBasis(ctx);
      await ctx.until(() => fromTop(ctx.device, size.h, 20, 0.2), { ms: 90_000, what: 'the route map (donor-route-map)' });
      await ctx.settle({ ms: 8000, frame: true });
      return drive(ctx, 'route', size, ts, async () => px((await routeMap(ctx.device, size.h))?.box));
    });
    await ctx.step('back to the map', async () => { await toMap(ctx); });
  },
};
