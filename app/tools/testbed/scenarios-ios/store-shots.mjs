// (T1421) THE STORE SET FROM THE iPHONE SIMULATOR: raw captures of the real Mapbox app, 1206x2622 (the App Store's 6.3" size; the 6.9" and
// 6.5" frames are framed from it), into <store>/raw-phone/ios-<scene>.png (lib/store-shots.mjs has the scene list).
//   scripts/heavy.sh … -- bash app/tools/testbed/session-ios.sh -- node app/tools/testbed/run-ios.mjs store-shots   (STORE_SCENES=01-map,06-search)
import { addAtMineIos } from './keyboard.mjs';
import { SCENES, SPOT_AT } from '../lib/store-shots.mjs';

export const storeShotsIos = {
  id: 'store-shots', inAll: false, title: 'T1421 store set from the phone (iOS)',
  async run(ctx) {
    const d = ctx.device, { coldStart, toMap, pageBack } = ctx.ios;
    const h = { kind: 'ios', d, flow: (n, v) => ctx.flow(n, v),
      toMap: async () => toMap(ctx),
      camera: async (c) => {
        d.openUrl(`canifishthis://testbed/camera?lon=${c.lon}&lat=${c.lat}&zoom=${c.zoom}`); await d.sleep(2000);
        if (d.screenText().some((w) => /^Open in /.test(w))) ctx.flow('tap-text', { TEXT: 'Open' });   // iOS asks before it hands a custom link to the app
        await d.sleep(3000);
      },
      openWater: async (q, view) => {
        await toMap(ctx);
        ctx.flow('search', { Q: q }); ctx.flow('open-result', { LINE: `Show ${q},.*` });
        for (let i = 0; i < 20 && !d.hasId('water-view-regs'); i++) await d.sleep(1000);
        ctx.flow('tap-id', { ID: `water-view-${view}` });
      },
      addSpot: async (title) => {
        d.geo(SPOT_AT.lon, SPOT_AT.lat); await addAtMineIos(ctx);
        // the software keyboard can stay up over Next on this simulator (seen 2026-12-07): the flow's own wait fails; Next is pressed by its words until step 3 shows
        try { ctx.flow('spot-name-nokb', { TITLE: title }); } catch { /* step 2 still up: below */ }
        for (let i = 0; i < 6 && !d.hasId('add-save'); i++) { try { ctx.flow('tap-text', { TEXT: 'Next' }); } catch { /* not there */ } await d.sleep(2000); }
        ctx.flow('tap-text', { TEXT: 'Yesterday' }); ctx.flow('tap-id', { ID: 'add-star-4' }); ctx.flow('tap-id', { ID: 'add-save' });
        for (let i = 0; i < 20 && !d.hasId('spot-title'); i++) await d.sleep(1500);
      },
      closeWater: async () => pageBack(ctx),
      // iOS nodes are in points; the capture is in pixels
      creditsBox: async () => {
        const ns = d.nodes(), n = ns.find((x) => x.id === 'map-credits-line'), win = ns.find((x) => x.box.x0 === 0 && x.box.y0 === 0 && x.box.x1 > 0);
        if (!n || !win) return null;
        // the window node must be the whole screen: its shape is the simulator's 1206x2622 (the points are scaled by it)
        if (Math.abs(win.box.y1 / win.box.x1 - 2622 / 1206) > 0.01) throw new Error(`creditsBox: the window node is ${win.box.x1}x${win.box.y1}, not the iPhone's 1206x2622 shape`);
        const k = 1206 / win.box.x1;
        return { x0: n.box.x0 * k, x1: n.box.x1 * k, y0: n.box.y0 * k, y1: n.box.y1 * k };
      } };
    const want = process.env.STORE_SCENES?.split(',');
    // the status bar as Apple's own pictures have it (9:41, full battery and bars); put back at the end (simctl status_bar clear)
    await ctx.step('the app up, light theme, status bar 9:41', async () => {
      d.simctl(['status_bar', d.udid(), 'override', '--time', '9:41', '--batteryState', 'charged', '--batteryLevel', '100', '--wifiBars', '3', '--cellularBars', '4']);
      d.appearance('light'); await coldStart(ctx, { ms: 600_000 });
    });
    for (const [name, fn] of Object.entries(SCENES)) {
      if (want && !want.includes(name) && !want.includes(name.slice(0, 2))) continue;
      // a scene that fails is a failed step in the report; the others still run (a set with a hole is said, never silently short)
      try { await ctx.step(name, async () => { const r = await fn(h); return `${r.file} credits ${JSON.stringify(r.credits)}`; }); } catch (e) { ctx.finding(`${name}: ${e.message}`); await h.toMap().catch(() => {}); }
    }
    await ctx.step('status bar put back', async () => { d.simctl(['status_bar', d.udid(), 'clear']); return 'cleared'; });
  },
};
