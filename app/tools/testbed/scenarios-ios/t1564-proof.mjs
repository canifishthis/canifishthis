// (T1564, owner pick D) PROOF, iPHONE: the Android `t1564-proof` twin: on Mamquam River and an unnamed stream the Map tab's
// download button stands under Layers, the credits "i" has the corner, each opens on a tap. Light. Not in `all`.
//   node app/tools/testbed/run-ios.mjs t1564-proof-ios      (session-ios.sh --engine mapbox: n1_iphone_mapbox only)
import { railUnderLayers } from '../lib/rail-under-layers.mjs';

const AT = { lon: -123.103781, lat: 49.760061 };
const NAMELESS = /Unnamed stream · Region \d+/;
const GRID = [];
for (const y of [30, 36, 42, 48, 54, 60]) for (const x of [15, 28, 41, 59, 72, 85]) GRID.push([x, y]);

export const t1564ProofIos = {
  id: 't1564-proof-ios', inAll: false, title: 'T1564: the download button under Layers on the iPhone (named, unnamed)',
  async run(ctx) {
    const d = ctx.device;
    const check = (label) => railUnderLayers(ctx, { label, nodes: async () => d.nodes(), tap: (id) => ctx.flow('tap-id', { ID: id }) });
    const size = () => { const ns = d.nodes(); return { w: Math.max(...ns.map((n) => n.box.x1)), h: Math.max(...ns.map((n) => n.box.y1)) }; };
    await ctx.step('setup: light, cold start', async () => { d.appearance('light'); await ctx.ios.coldStart(ctx, { ms: 600_000 }); await d.sleep(4000); }, { shot: false, stop: true });
    await ctx.step('a named water (Mamquam River): its Map tab', async () => {
      ctx.flow('search', { Q: 'Mamquam' }); await d.sleep(2000);
      ctx.flow('open-result', { LINE: '.*Mamquam River.*' });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page (water-back)' });
      ctx.flow('tap-id', { ID: 'water-view-map' });
      return check('named');
    });
    await ctx.step('an unnamed stream: its Map tab', async () => {
      ctx.flow('tap-id', { ID: 'water-back' }); await d.sleep(2500);
      d.openUrl(`canifishthis://testbed/camera?lon=${AT.lon}&lat=${AT.lat}&zoom=14`); await d.sleep(9000);
      let found = null;
      for (const [x, y] of GRID) {
        const s = size(); ctx.flow('ios-tap-at', { POINT: `${Math.round(s.w * x / 100)},${Math.round(s.h * y / 100)}` }); await d.sleep(4500);
        if (d.hasId('water-close') || d.hasId('water-back')) {
          if ([...d.screenText()].some((w) => NAMELESS.test(w))) { found = `${x}%,${y}%`; break; }
          try { ctx.flow('tap-id', { ID: d.hasId('water-close') ? 'water-close' : 'water-back' }); } catch { /* back out below */ }
          await d.sleep(1500);
        }
      }
      if (!found) throw new Error('no unnamed stream found');
      ctx.flow('tap-text', { TEXT: 'Map' }); await d.sleep(6000);
      return `${await check('unnamed')}; found at ${found}`;
    });
  },
};
