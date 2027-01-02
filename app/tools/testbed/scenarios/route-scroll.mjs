// (T603) THE CONDITIONS ROUTE MAP KEEPS ITS PICTURE WHILE THE PANE SCROLLS. Seen once on build 25: the route map (the
// small map on a water's Conditions, you-are-here and the gauges) drew blank dark green while scrolling. Here the pane is
// flung down and back up ten times; each round the map is photographed while the pane moves, the moment it comes back and
// again once the screen rests, and its box is measured (lib/screen.mjs `blankShare`: how much of it is one flat colour).
//   FAILS   the map is one flat colour after the screen has rested (it did not draw again)
//   FINDING it was flat only while moving or in the first frame back (a flash), with the shot
// Every round's two shots are kept (T603-route-NN-{moving,back,rest}.png): if it reproduces, they are the capture for its own
// ticket.
//
//   node app/tools/testbed/run.mjs route-scroll      ROUTE_Q / ROUTE_ROW: the water · ROUTE_ROUNDS (10)
import path from 'node:path';
import { coldStart, openWater, closeWaters, toMap } from './common.mjs';
import { BLANK_AT, blankShare, blankShareOf, look, screenSize, shown } from '../lib/screen.mjs';
import { changed, count, readPng } from '../lib/png.mjs';

const Q = process.env.ROUTE_Q ?? 'Coquitlam River';
const ROW = process.env.ROUTE_ROW ?? '.* · Region 2 · MU 2-8.*';
const ROUNDS = Number(process.env.ROUTE_ROUNDS ?? 10);

/** The route map's box, by the app's own id (`DonorMap.tsx`). (T1637) It was found by MapLibre's spoken label: gone from the phones with T1433. */
export async function routeMap(d, H) {
  const ns = await look(d);
  return ns.find((n) => n.id === 'donor-route-map' && shown(n) && n.box.y1 - n.box.y0 < H * 0.6) ?? null;
}
/** the map's picture without its buttons' corners and its frame: the middle 80 % by 70 % */
const core = (b) => { const w = b.x1 - b.x0, h = b.y1 - b.y0; return { x0: Math.round(b.x0 + w * 0.1), x1: Math.round(b.x1 - w * 0.1), y0: Math.round(b.y0 + h * 0.2), y1: Math.round(b.y1 - h * 0.1) }; };

/** (T2196) The gauges and their map are under "What this is based on", closed when the page opens. */
export function openBasis(ctx) { ctx.flow('scroll-to-id', { ID: 'based-on' }); ctx.flow('tap-id', { ID: 'based-on' }); }

/**
 * (T920) THE ROUTE MAP IS NOW UNDER THE CHART (header, headline, detail, chart, map, donors): the pane is brought to its top
 * (six flings up), then dragged down in its left gutter until the map is on screen with room around it. Returns the map.
 * `top`: how high on the screen the map may stand; this file's rounds drag it up from there and need the room, a pinch does not.
 */
export async function fromTop(d, H, x = 20, top = 0.25) {
  for (let k = 0; k < 6; k++) d.sh(`input swipe ${x} ${Math.round(H * 0.4)} ${x} ${Math.round(H * 0.8)} 120`);
  for (let i = 0; i < 14; i++) {
    const m = await routeMap(d, H);
    if (m && m.box.y0 >= H * top && m.box.y1 <= H * 0.9) return m;
    d.sh(`input swipe ${x} ${Math.round(H * 0.7)} ${x} ${Math.round(H * 0.45)} 450`);
    await d.sleep(600);   // poll interval: the drag's own settle
  }
  return null;
}

export const routeScroll = {
  id: 'route-scroll',
  title: `The Conditions route map still draws after ${ROUNDS} scrolls down and up (T603: seen blank once on build 25) — ${Q}`,
  async run(ctx) {
    const d = ctx.device;
    const { H } = screenSize(d);
    let home = null;
    await ctx.step(`${Q} → Conditions: the route map drawn`, async () => {
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx);
      await closeWaters(ctx);
      await toMap(ctx);
      await openWater(ctx, { q: Q, row: ROW, view: 'conditions' });
      await ctx.until(() => ctx.hasId('river-page'), { ms: 30_000, what: 'the Conditions view (river-page)' });
      openBasis(ctx);
      const map = await ctx.until(() => fromTop(d, H), { ms: 90_000, what: 'the route map on the Conditions view (under the chart, T920)' });
      await ctx.settle({ ms: 8000, frame: true });
      home = (await routeMap(d, H)).box;
      const file = path.join(ctx.dir, 'T603-route-00-first.png');
      d.screenshot(file);
      const m = blankShareOf(file, core(home));
      if (m.share >= BLANK_AT) throw new Error(`the route map is one flat colour before any scroll (${(m.share * 100).toFixed(1)} % ${m.colour})`);
      return `map box ${JSON.stringify(map.box)} · ${(m.share * 100).toFixed(0)} % its commonest colour (${m.colour}): drawn`;
    }, { stop: true });

    // (T831) the phone drew no route lines, no gauge dots and no "you are here" pin on this map (its `trace` was ignored);
    // the web did. The pin is the accent violet (color.ui.accent: light #5F26E0, dark #A97CFF), so none of it in the map
    // means no pin. Some of it is not proof on its own (an accent outline would pass too), and the lines and dots are in
    // each gauge's own tone: the shot is kept to set beside the web's — a solid line to each gauge downstream, a dashed
    // one to each upstream, arrows along them, a dot per gauge with its share beside it.
    await ctx.step('T831: the route map draws its lines, the gauge dots and the "you are here" pin', async () => {
      const file = path.join(ctx.dir, 'T831-route-pins.png');
      d.screenshot(file);
      const near = (r, g, b, [R, G, B]) => Math.abs(r - R) + Math.abs(g - G) + Math.abs(b - B) < 60;
      const c = core(home);
      const pin = count(readPng(file), { x: c.x0, y: c.y0, w: c.x1 - c.x0, h: c.y1 - c.y0 },
                        (r, g, b) => near(r, g, b, [0x5f, 0x26, 0xe0]) || near(r, g, b, [0xa9, 0x7c, 0xff]));
      if (pin < 40) throw new Error(`no accent pixels in the route map (${pin}): no "you are here" pin drawn (${path.basename(file)})`);
      return `${pin} accent pixels in the map (the pin) · compare ${path.basename(file)} with the web's route map: the lines (solid down, dashed up, arrows), a dot per gauge, its share beside it`;
    });

    await ctx.step(`${ROUNDS} × (fling down the pane, fling back up): the map each time it returns`, async () => {
      // in the pane's left gutter: a drag that starts ON the map is the map's own (it pans), not the pane's scroll
      const x = 20;
      const rows = [];
      const blankAtRest = [], flashes = [];
      for (let i = 1; i <= ROUNDS; i++) {
        const n = String(i).padStart(2, '0');
        // 1. a slow drag: the map moves up the screen but stays on it — its picture WHILE the pane moves
        d.sh(`input swipe ${x} ${Math.round(H * 0.6)} ${x} ${Math.round(H * 0.45)} 500`);
        const mid = path.join(ctx.dir, `T603-route-${n}-moving.png`);
        d.screenshot(mid);
        const moved = await routeMap(d, H);
        if (!moved || Math.abs(moved.box.y0 - home.y0) < 40) throw new Error(`round ${i}: the pane did not scroll (the map is ${moved ? `still at y ${moved.box.y0}` : 'gone after a short drag'})`);
        const m = blankShareOf(mid, core(moved.box));
        // 2. down: three fast drags (flings), the map leaves the screen; 3. up: until the pane is at its top again
        for (let k = 0; k < 3; k++) d.sh(`input swipe ${x} ${Math.round(H * 0.62)} ${x} ${Math.round(H * 0.33)} 120`);
        // back: to the top, then down to the map again (the map comes on screen from below, as a reader scrolls to it)
        const first = await fromTop(d, H);
        const back = path.join(ctx.dir, `T603-route-${n}-back.png`);
        d.screenshot(back);                                  // the first frame back, before anything settles
        await ctx.settle({ ms: 4000, frame: true });
        const map = await routeMap(d, H);
        if (!map) throw new Error(`round ${i}: no route map on screen after scrolling back up`);
        const rest = path.join(ctx.dir, `T603-route-${n}-rest.png`);
        d.screenshot(rest);
        const backImg = readPng(back), restImg = readPng(rest);
        const a = blankShare(backImg, core((first ?? map).box)), b = blankShare(restImg, core(map.box));
        // was the pane already home in the first frame? The strip just above the map (the estimate card's foot) is then
        // the same picture as at rest; while the pane is still gliding it is not, and that frame's "map box" is not the map
        const atHome = !!first && Math.abs(map.box.y0 - first.box.y0) < 8;
        rows.push(`${i}: moving ${(m.share * 100).toFixed(0)} % · back ${atHome ? `${(a.share * 100).toFixed(0)} %` : 'still gliding'} · rest ${(b.share * 100).toFixed(0)} %`);
        if (m.share >= BLANK_AT) flashes.push(`round ${i}, while the pane moved: ${(m.share * 100).toFixed(1)} % ${m.colour} (${path.basename(mid)})`);
        // the first frame is only judged when the pane was already home in it
        if (b.share >= BLANK_AT) blankAtRest.push(`round ${i}: ${(b.share * 100).toFixed(1)} % ${b.colour} (${path.basename(rest)})`);
        else if (a.share >= BLANK_AT && atHome) flashes.push(`round ${i}: ${(a.share * 100).toFixed(1)} % ${a.colour} (${path.basename(back)})`);
      }
      if (flashes.length) ctx.finding(`route map: one flat colour while the pane moved or in the first frame back, drawn again at rest — ${flashes.join('; ')}`);
      if (blankAtRest.length) {
        ctx.finding(`route map BLANK after the screen rested — ${blankAtRest.join('; ')}`);
        throw new Error(`the route map stayed one flat colour after scrolling: ${blankAtRest.join('; ')}`);
      }
      return `${ROUNDS} rounds, share of the map that is its commonest colour — ${rows.join(' | ')}${flashes.length ? ` · ${flashes.length} flash(es) while moving` : ''}`;
    });

    await ctx.step('clean up: the water closed', async () => { await closeWaters(ctx); await toMap(ctx); }, { shot: false });
  },
};
