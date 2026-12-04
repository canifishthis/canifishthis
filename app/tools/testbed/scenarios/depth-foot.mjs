// (T1401) FACTS -> DEPTH HAS NO PAINTED BAND UNDER THE PICKER. The Depth foot keeps the Runs foot's room (the picker stays at one y, T1301 A) but
// the room is clear and the map shows through, down to the tab bar. Proof: the strip of screen between the picker and the tab bar is the MAP's: after a
// pan most of its pixels change (a painted card, or a grey band that belonged to the foot, would not move). The picker's y is read on Runs and on
// Depth and must be the same. (The grey band seen on the 0.11.0 sweep was the map's own outside-B.C. mask below the border: it moves with the map.)
//
//   node app/tools/testbed/run.mjs depth-foot
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';
import { changed, readPng } from '../lib/png.mjs';
import { find, look, shown, tap } from '../lib/screen.mjs';

const FACTS = /info:\s*"([^"]+)"/.exec(await import('node:fs').then((fs) => fs.readFileSync(new URL('../../../packages/core/src/waterViews.ts', import.meta.url), 'utf8')))?.[1];
const MOVED_AT = 0.3;

export const depthFoot = {
  id: 'depth-foot',
  title: 'Facts → Depth: the strip under the picker is the map (moves with a pan), the picker keeps its y',
  async run(ctx) {
    const d = ctx.device;
    await ctx.step('setup: Wi-Fi, a cold start, the map', async () => { await d.net('wifi'); d.link('full', 'none'); await coldStart(ctx); await toMap(ctx); }, { shot: false, stop: true });
    await ctx.step(`${FACTS} → Depth: the picker stays; the strip under it is the map`, async () => {
      const tabs = await look(d);
      tap(d, tabs.find((n) => n.desc === FACTS && shown(n) && n.box.y0 > 1200));
      await ctx.until(() => ctx.hasId('info-show'), { ms: 15_000, what: `the ${FACTS} picker (info-show)` });
      await d.sleep(2500);
      const onRuns = find(await look(d), 'resource-id="info-show"');
      const depth = (await look(d)).find((n) => n.text === 'Depth' && shown(n) && n.box.y0 > 1200);
      if (!depth) throw new Error('no Depth cell on the picker');
      tap(d, depth);
      await d.sleep(4000);
      const onDepth = find(await look(d), 'resource-id="info-show"');
      if (!onRuns || !onDepth) throw new Error('no picker (info-show) on Runs or on Depth');
      if (Math.abs(onRuns.box.y0 - onDepth.box.y0) > 2) throw new Error(`the picker moved: y ${onRuns.box.y0} on Runs, ${onDepth.box.y0} on Depth`);
      const tab = tabs.find((n) => n.desc === FACTS && shown(n));
      const bandTop = onDepth.box.y1 + 12, bandBottom = tab.box.y0 - 12;
      const a = path.join(ctx.dir, 'depth-before-pan.png'), b = path.join(ctx.dir, 'depth-after-pan.png');
      d.screenshot(a);
      d.sh('input swipe 540 700 540 1100 400');          // drag the map down: its ground moves under the strip
      await d.sleep(2500);
      d.screenshot(b);
      const r = { x: 40, y: bandTop, w: 1000, h: bandBottom - bandTop };
      const share = changed(readPng(a), readPng(b), r);
      if (share < MOVED_AT) throw new Error(`the strip under the picker (y ${bandTop}-${bandBottom}) did not move with the map (${Math.round(share * 100)} % changed): something paints it`);
      return `picker y ${onDepth.box.y0} on both; the strip y ${bandTop}-${bandBottom}: ${Math.round(share * 100)} % of it changed with a pan`;
    });
  },
};
