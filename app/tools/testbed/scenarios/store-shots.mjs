// (T1421) THE STORE SET FROM THE PIXEL EMULATOR: raw captures of the real Mapbox app, 1080x2400, into <store>/raw-phone/and-<scene>.png
// (lib/store-shots.mjs has the scene list; store-shots.mjs --phone frames them). STORE_SCENES=01-map,06-search picks scenes (default all).
//   scripts/heavy.sh … -- bash app/tools/testbed/session.sh -- node app/tools/testbed/run.mjs store-shots --no-r2
import { addAtMine, saveSpot } from './spots.mjs';
import { coldStart, toMap, openWater, closeWaters } from './common.mjs';
import { find, look, tap } from '../lib/screen.mjs';
import { RAW_DIR, SCENES, SPOT_AT, SPOT_WATER } from '../lib/store-shots.mjs';

export const storeShots = {
  id: 'store-shots', inAll: false, title: 'T1421 store set from the phone (Android)',
  async run(ctx) {
    const d = ctx.device;
    const h = { kind: 'and', d, flow: (n, v) => ctx.flow(n, v),
      toMap: async () => { await closeWaters(ctx); await toMap(ctx); },
      camera: async (c) => { d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/camera?lon=${c.lon}&lat=${c.lat}&zoom=${c.zoom}' ${d.APP_ID} >/dev/null`); },
      closeWater: async () => closeWaters(ctx),
      // (T1567) the spot with its parking: step 2's "Pick on the map", a point right of the spot (east, the park's land), as parking-menu does; the picker is kept for a look
      addSpot: async (title) => {
        d.geo(SPOT_AT.lon, SPOT_AT.lat);
        const where = await addAtMine(ctx, { title, day: 'Yesterday', atStep2: async () => {
          ctx.flow('tap-text', { TEXT: 'Pick on the map' });
          await ctx.waitText(/^Where do you park/, 20_000); await d.sleep(2500);
          d.sh('input tap 880 1000'); await d.sleep(1500); d.screenshot(`${RAW_DIR}/_debug-parking.png`);
          ctx.flow('tap-text', { TEXT: 'Use this point' }); await d.sleep(1500);
        } });
        if (!where.startsWith(SPOT_WATER)) throw new Error(`the spot's water is not ${SPOT_WATER}: ${where}`);
        ctx.flow('tap-id', { ID: 'add-star-4' }); await saveSpot(ctx);
      },
      openWater: (q, view) => openWater(ctx, { q, row: 'Stream · .*', view }),
      unfoldCredits: async () => { const n = find(await look(d), 'resource-id="map-credits-fold"'); if (n) { tap(d, n); await d.sleep(900); } },
      // (T1567) busyOk: Help's "Checking" example spins for as long as it shows (T1451), so uiautomator never goes idle there
      creditsBox: async () => { const n = find(await look(d, { busyOk: true }), 'resource-id="map-credits-line"'); return n ? n.box : null; } };
    const want = process.env.STORE_SCENES?.split(',');
    // the status bar in demo mode (12:00, full battery and bars), as the store pictures have it; put back at the end
    const demo = (cmd, extra = '') => d.sh(`am broadcast -a com.android.systemui.demo -e command ${cmd} ${extra} >/dev/null`);
    // (T1567) the whole bar each scene: the emulator's own network icons came back between scenes (3G on some frames, none on others)
    const demoBar = () => { demo('enter'); demo('clock', '-e hhmm 1200'); demo('battery', '-e level 100 -e plugged false');
      demo('network', '-e wifi show -e level 4 -e fully true'); demo('network', '-e mobile show -e datatype none -e level 4 -e fully true');
      demo('notifications', '-e visible false'); };
    await ctx.step('the app up, light theme, status bar in demo mode', async () => {
      d.sh('settings put global sysui_demo_allowed 1'); demoBar();
      d.sh('cmd uimode night no'); await coldStart(ctx, { ms: 120_000 });
    });
    for (const [name, fn] of Object.entries(SCENES)) {
      if (want && !want.includes(name) && !want.includes(name.slice(0, 2))) continue;
      // a scene that fails is a failed step in the report; the others still run (a set with a hole is said, never silently short)
      // (T1567) the status bar again before each scene: sent once right after a cold boot it did not take (12:42 on 12-14)
      demoBar(); await d.sleep(500);
      try { await ctx.step(name, async () => { const r = await fn(h); return `${r.file} credits ${JSON.stringify(r.credits)}`; }); } catch (e) { ctx.finding(`${name}: ${e.message}`); await h.toMap().catch(() => {}); }
    }
    await ctx.step('status bar put back', async () => { demo('exit'); return 'exited'; });
  },
};
