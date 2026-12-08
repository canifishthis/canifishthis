// (0.12.0 batch 3 phone proof) PICTURES OF THE SWITCHES ON THE PHONE. Not in `all`.
//  1. T1303 B (the key moves at once, the pressed button shows busy until the colours land): a frame sequence taken by
//     adb `screencap` right after each tap (about 0.4 s apart), then one after the colours land.
//  2. T1378 the small Layers button on a water's Facts maps: its box next to the zoom buttons.
//
//   node app/tools/testbed/run.mjs b3-proof
import path from 'node:path';
import { coldStart, openWater, closeWaters, toMap } from './common.mjs';
import { find, look, tap } from '../lib/screen.mjs';

const Q = process.env.LS_WATER ?? 'Vedder River';
const ROW = process.env.LS_ROW ?? 'Stream · .*';
const LAKE = process.env.B3_LAKE ?? 'Cultus Lake';
const FRAMES = Number(process.env.B3_FRAMES ?? 5);

export const b3Proof = {
  id: 'b3-proof', inAll: false, title: '0.12.0 batch 3: key-at-once frames and the small Layers button on the Facts maps',
  async run(ctx) {
    const d = ctx.device;
    const out = (n) => path.join(ctx.dir, `b3-${n}.png`);
    /** tap at the node, then screencap FRAMES times as fast as adb allows */
    async function seq(name, tapFn) {
      const t0 = Date.now();
      tapFn();
      const marks = [];
      for (let i = 0; i < FRAMES; i++) { d.screenshot(out(`${name}-f${i}`)); marks.push(Date.now() - t0); }
      await ctx.settle({ ms: 8000, frame: true });
      d.screenshot(out(`${name}-landed`));
      return `${name}: frames at ${marks.join(', ')} ms after the tap, then landed`;
    }
    await ctx.step('the map up on Rules', async () => {
      await d.net('wifi');
      await coldStart(ctx, { ms: 300_000 });
      await closeWaters(ctx); await toMap(ctx);
      await ctx.settle({ ms: 8000, frame: true });
    });
    const res = [];
    await ctx.step('Rules -> Conditions -> Rules frames', async () => {
      let ns = await look(d);
      const tabs = (n) => find(ns, `text="${n}"`) ?? find(ns, `content-desc="${n}"`);
      const c = ns.find((n) => n.text.toUpperCase() === 'CONDITIONS' && n.box.y0 > 1200);
      const r = ns.find((n) => n.text.toUpperCase() === 'RULES' && n.box.y0 > 1200);
      if (!c || !r) throw new Error('no tab bar nodes');
      res.push(await seq('conditions', () => tap(d, c)));
      res.push(await seq('rules', () => tap(d, r)));
      return res.join('\n');
    });
    await ctx.step('Rules: Standard -> Salmon -> Standard frames (Game fish -> Salmon)', async () => {
      const ns = await look(d);
      const s = find(ns, 'resource-id="regs-paint-salmon"'), g = find(ns, 'resource-id="regs-paint-standard"');
      if (!s || !g) throw new Error('no paint buttons');
      res.push(await seq('salmon', () => tap(d, s)));
      const ns2 = await look(d);
      res.push(await seq('standard', () => tap(d, find(ns2, 'resource-id="regs-paint-standard"'))));
      return res.slice(-2).join('\n');
    });
    await ctx.step(`${Q}: Facts view, the stream map card's small Layers button`, async () => {
      await openWater(ctx, { q: Q, row: ROW, view: 'info' });
      await ctx.until(() => ctx.hasId('water-info'), { ms: 30_000, what: 'the Info view' });
      await ctx.settle({ ms: 6000, frame: true });
      d.screenshot(out('facts-stream-map'));
    });
    await ctx.step(`${LAKE}: Facts view, the depth map's small Layers button`, async () => {
      await openWater(ctx, { q: LAKE, row: process.env.B3_LAKE_ROW ?? 'Lake · .*', view: 'info' });
      await ctx.until(() => ctx.hasId('water-info'), { ms: 30_000, what: 'the Info view' });
      ctx.flow('scroll-to-id', { ID: 'info-depth-map' });
      await ctx.settle({ ms: 6000, frame: true });
      d.screenshot(out('facts-depth-map'));
    });
    await closeWaters(ctx);
  },
};
