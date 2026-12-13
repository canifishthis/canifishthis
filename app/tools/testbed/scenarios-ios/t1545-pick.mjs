// (T1545, owner 2026-12-13) iPHONE TWIN of scenarios/t1545-pick.mjs, trimmed: at Squamish around Mashiter Creek (Mapbox), the
// Layers sheet's "Pick a water on the map", a tap on a named stream opens its save window at once; a tap on a stream with no
// name opens its window on the browse map; Cancel stops the wait. No card to press, no offer. Points are iOS points (the app's
// dp); percentages are of the screen's own size. Pictures: T1545-ios-*.png. Not in `all`.
//   node app/tools/testbed/run-ios.mjs t1545-pick-ios      (session-ios.sh --engine mapbox: n1_iphone_mapbox only)
import path from 'node:path';

const AT = { lon: -123.103781, lat: 49.760061 };
const CREEK = 'gnis:14243';
const READ = /^(This part|Whole (river|creek|lake|stream|water)|From )|could not read/;
const NAMELESS = /Unnamed stream · Region \d+/;
const GRID = [];
for (const y of [30, 36, 42, 48, 54, 60]) for (const x of [15, 28, 41, 59, 72, 85]) GRID.push([x, y]);

export const t1545PickIos = {
  id: 't1545-pick-ios',
  inAll: false,
  title: 'T1545: pick on the map on the iPhone: a tap on a named or no-name stream opens its save window at once; Cancel',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1545-ios-${n}.png`));
    const words = () => [...d.screenText()];
    const camera = (z) => d.openUrl(`canifishthis://testbed/camera?lon=${AT.lon}&lat=${AT.lat}&zoom=${z}`);
    const size = () => { const ns = d.nodes(); return { w: Math.max(...ns.map((n) => n.box.x1)), h: Math.max(...ns.map((n) => n.box.y1)) }; };
    const tapPct = async ([x, y]) => { const s = size(); ctx.flow('ios-tap-at', { POINT: `${Math.round(s.w * x / 100)},${Math.round(s.h * y / 100)}` }); await d.sleep(4500); };
    const shown = () => d.hasId('corridor-save-cancel');
    const startPick = async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(2500);
      ctx.flow('tap-id', { ID: 'pick-save-row' }); await d.sleep(2500);
      if (!d.hasId('pick-save-card')) throw new Error('no card after "Pick a water on the map"');
    };
    const cancelWindow = async () => { if (d.hasId('corridor-save-cancel')) { ctx.flow('tap-id', { ID: 'corridor-save-cancel' }); await d.sleep(1500); } };
    const cancelPick = async () => { if (d.hasId('pick-save-cancel')) { ctx.flow('tap-id', { ID: 'pick-save-cancel' }); await d.sleep(1500); } };
    const browseAt = async (z) => { await ctx.ios.toMap(ctx); camera(z); await d.sleep(3000); camera(z); await d.sleep(8000); };
    const windowUp = async () => {
      await ctx.until(() => d.hasId('corridor-save-cancel') || words().some((w) => READ.test(w)), { ms: 60_000, what: 'the save window' });
      await d.sleep(6000);
    };

    await ctx.step('setup: light, cold start', async () => { d.appearance('light'); await ctx.ios.coldStart(ctx, { ms: 600_000 }); await d.sleep(4000); }, { shot: false, stop: true });
    await ctx.step('a named stream: the sheet, the waiting card, the tap opens the save window', async () => {
      await browseAt(12.5);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(2500); shot('1-sheet');
      ctx.flow('tap-id', { ID: 'pick-save-row' }); await d.sleep(2500); shot('2-waiting');
      for (const p of [[50, 48], [50, 45], [48, 50], [52, 47]]) { await tapPct(p); if (shown()) break; }
      if (!shown()) throw new Error('no save window after taps on Mashiter Creek');
      if (d.hasId('water-close')) throw new Error('a water card opened: the pick must open the save window only');
      await windowUp(); shot('3-named-window');
      const head = words().find((w) => /^Save .* for offline/.test(w)) ?? '(no head)';
      await cancelWindow();
      return head;
    });
    await ctx.step('a stream with no name (browse map, z14): the tap opens its window on the map', async () => {
      await cancelPick(); await browseAt(14); await startPick();
      let found = null; const seen = [];
      for (const p of GRID) {
        await tapPct(p);
        if (shown()) {
          const said = words().find((w) => NAMELESS.test(w)) ?? ''; seen.push(`${p} ${said}`);
          if (said) { found = { p, said }; break; }
          await cancelWindow(); await browseAt(14); await startPick();
        } else if (!d.hasId('pick-save-card')) { seen.push(`${p} (wait ended)`); await browseAt(14); await startPick(); }
      }
      if (!found) throw new Error(`no unnamed stream found; taps: ${seen.join('; ') || 'none'}`);
      if (d.hasId('water-close')) throw new Error('a water card opened: the pick must open the save window only');
      await windowUp(); shot('4-unnamed-window');
      const head = words().find((w) => /^Save satellite for offline · /.test(w)) ?? '(no head)';
      await cancelWindow();
      return `at ${found.p}: "${found.said}"; window: ${head}`;
    });
    await ctx.step('Cancel stops the wait', async () => {
      await browseAt(12.5); await startPick();
      ctx.flow('tap-id', { ID: 'pick-save-cancel' }); await d.sleep(1500);
      if (d.hasId('pick-save-card')) throw new Error('Cancel left the card up');
      return 'Cancel puts the card away';
    });
  },
};
