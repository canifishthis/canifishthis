// (T1436) DOES A TAP ON THE LAYERS SHEET REACH THE MAP UNDER IT? A river is put under the sheet's Done, then under its
// Satellite tile; each way the sheet is opened and tapped LT_TRIES times (default 10), as a reader would: a ground tile, then
// Done. The test-bed build logs `[tap] {…}` for every press that reaches the map's water hit test (`usePress.ts`, the open probe)
// and `[open] {…}` for every water opened: after a tap on the sheet there must be neither, and no water page
// (`water-close`). A CONTROL at the end of each way taps the same point with the sheet closed: it must reach the map
// (`[tap]` with a hit), or the way proved nothing. Not in `all`.
//
//   node app/tools/testbed/run.mjs layers-tap      (LT_TRIES=n; LT_Q / LT_ROW pick another river)
import path from 'node:path';
import { closeWaters, coldStart, toMap } from './common.mjs';
import { settledTarget } from './regs-open.mjs';
import { look } from '../lib/screen.mjs';

const TRIES = Number(process.env.LT_TRIES ?? 10);
const Q = process.env.LT_Q ?? 'Vedder River';
const ROW = process.env.LT_ROW ?? 'Stream · .*';

const mid = (n) => ({ x: Math.round((n.box.x0 + n.box.x1) / 2), y: Math.round((n.box.y0 + n.box.y1) / 2) });
/** The press lines the map logged since the last clear: `[tap]` (the handler reached) and `[open]` (a water opened). */
const reached = (ctx) => ctx.device.logcatJs().split('\n').filter((l) => l.includes('[tap] ') || l.includes('[open] '))
  .map((l) => l.slice(l.indexOf('[')).slice(0, 160));

export const layersTap = {
  id: 'layers-tap',
  inAll: false,
  title: `T1436: a tap on the layers sheet never reaches the map under it (${TRIES} tries each way)`,
  async run(ctx) {
    const d = ctx.device;
    let at = null, done = null, sat = null;
    const openSheet = async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
      await ctx.until(() => ctx.hasId('sheet-panel'), { ms: 8000, what: 'the layers sheet (sheet-panel)' });
      await d.sleep(600);                                    // the slide in (SHEET_MOTION.inMs) is over
    };
    const closed = () => ctx.until(() => !ctx.hasId('sheet-panel'), { ms: 8000, what: 'the layers sheet gone' });
    /** One way: the river under `point`; TRIES times the sheet opened and `act` done on it; then the control. */
    const way = async (name, point, act) => {
      const bad = [];
      // a line logged after a try's read, before the next mark, is that try's (read here, before any flow or mark)
      const late = (i) => { const l = reached(ctx); if (l.length) bad.push(`#${i} (late): ${l.join(' ; ')}`); };
      for (let i = 1; i <= TRIES; i++) {
        if (i > 1) late(i - 1);
        await openSheet();
        d.logcatClear();
        await act(i);
        await closed();
        await d.sleep(1500);                                 // the map's click comes ~300 ms after the touch (double-tap check)
        const lines = reached(ctx);
        const page = ctx.hasId('water-close');
        if (lines.length || page) {
          bad.push(`#${i}: ${page ? 'a water page open; ' : ''}${lines.join(' ; ')}`);
          d.screenshot(path.join(ctx.dir, `T1436-${name}-${i}.png`));
          if (page) await closeWaters(ctx);
        }
      }
      // the control: the same point with the sheet closed reaches the map (and opens the river)
      late(TRIES);
      d.logcatClear();
      d.sh(`input tap ${point.x} ${point.y}`);
      await d.sleep(2500);
      const ctl = reached(ctx);
      const hit = ctl.find((l) => l.startsWith('[tap]') && !/"hit":null/.test(l));
      if (ctx.hasId('water-close')) { d.sh('input keyevent 4'); await d.sleep(2500); }
      if (bad.length) throw new Error(`${bad.length}/${TRIES} sheet taps reached the map: ${bad.join(' | ')}`);
      if (!hit) throw new Error(`control: a tap at ${point.x},${point.y} with the sheet closed did not hit the river (${ctl.join(' ; ') || 'no [tap] line'}): the tries prove nothing`);
      return `${TRIES}/${TRIES} sheet taps never reached the map; control at ${point.x},${point.y} hit ${hit.slice(0, 90)}`;
    };
    const panTo = async (from, to) => {
      d.sh(`input swipe ${from.x} ${from.y} ${to.x} ${to.y} 2500`);   // slow: no fling
      await ctx.settle({ ms: 3000, frame: true });
    };

    await ctx.step('cold start, Wi-Fi', async () => {
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx, { ms: 90_000 });
      await closeWaters(ctx);
    }, { stop: true });
    await ctx.step(`${Q} framed: the app's own tap point on it`, async () => {
      await toMap(ctx);
      d.logcatClear();
      ctx.flow('search', { Q });
      ctx.flow('open-result', { LINE: ROW });
      await d.sleep(3500);
      d.sh('input keyevent 4'); await d.sleep(3000);         // back: the map framed on the water, search closed (T340)
      at = await settledTarget(ctx, 30_000, 5000);
      if (!at) throw new Error('the app named no tap target for the river (no [target] line)');
      return `target at ${at.x},${at.y} px`;
    }, { stop: true });
    await ctx.step('the sheet\'s Done and Satellite tile, measured', async () => {
      await openSheet();
      const n = await look(d);
      const dn = n.find((x) => x.text === 'Done' || x.desc === 'Done');
      const st = n.find((x) => x.id === 'option-ground.satellite');
      d.screenshot(path.join(ctx.dir, 'T1436-sheet.png'));
      if (!dn || !st) throw new Error(`no ${dn ? '' : 'Done '}${st ? '' : 'option-ground.satellite'} on the sheet`);
      done = mid(dn); sat = mid(st);
      ctx.flow('tap-text', { TEXT: 'Done' });
      await closed();
      return `Done at ${done.x},${done.y} px; Satellite at ${sat.x},${sat.y} px`;
    }, { stop: true });
    await ctx.step('the river under Done: a ground tile, then Done (half of them at once)', async () => {
      await panTo(at, done);
      d.screenshot(path.join(ctx.dir, 'T1436-river-under-done.png'));
      return way('done', done, async (i) => {
        const tile = i % 2 ? sat : null;                     // odd tries: Satellite (on/off); even: Done alone
        if (tile && i % 4 === 1) d.sh(`input tap ${tile.x} ${tile.y}; input tap ${done.x} ${done.y}`);   // Satellite then Done at once
        else { if (tile) { d.sh(`input tap ${tile.x} ${tile.y}`); await d.sleep(700); } d.sh(`input tap ${done.x} ${done.y}`); }
      });
    });
    await ctx.step('the river under the Satellite tile: Satellite, then Done', async () => {
      await panTo(done, sat);
      d.screenshot(path.join(ctx.dir, 'T1436-river-under-satellite.png'));
      return way('satellite', sat, async () => {
        d.sh(`input tap ${sat.x} ${sat.y}`);
        await d.sleep(700);
        d.sh(`input tap ${done.x} ${done.y}`);
      });
    });
    await ctx.step('the Map ground put back', async () => {
      await openSheet();
      ctx.flow('tap-id', { ID: 'option-ground\\.map' });
      ctx.flow('tap-text', { TEXT: 'Done' });
      await closed();
    });
  },
};
