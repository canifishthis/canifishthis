// (T1421) THE STORE SET FROM THE iPHONE SIMULATOR: raw captures of the real Mapbox app, 1206x2622 (the App Store's 6.3" size; the 6.9" and
// 6.5" frames are framed from it), into <store>/raw-phone/ios-<scene>.png (lib/store-shots.mjs has the scene list).
//   scripts/heavy.sh … -- bash app/tools/testbed/session-ios.sh -- node app/tools/testbed/run-ios.mjs store-shots   (STORE_SCENES=01-map,06-search)
import { addAtMineIos } from './keyboard.mjs';
import { SCENES, SPOT_AT, SPOT_TITLE } from '../lib/store-shots.mjs';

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
        // (T1567) step 2's parking, picked on the map at the point Android taps (880,1000 of 1080x2400: east of the spot, the park's
        // land), as parking-menu does on this phone; (T1596) 85%,44% here, not 81%,42%: that put the P under the spot's name, so the name was dropped
        ctx.flow('tap-text', { TEXT: 'Pick on the map' });
        await ctx.waitText(/^Where do you park/, 20_000); await d.sleep(3000);
        ctx.flow('tap-point', { POINT: '85%,44%' }); await d.sleep(1500);
        ctx.flow('tap-text', { TEXT: 'Use this point' }); await d.sleep(1500);
        // the software keyboard can stay up over Next on this simulator (seen 2026-12-07): the flow's own wait fails; Next is pressed by its words until step 3 shows
        try { ctx.flow('spot-name-nokb', { TITLE: title }); } catch { /* step 2 still up: below */ }
        for (let i = 0; i < 6 && !d.hasId('add-save'); i++) { try { ctx.flow('tap-text', { TEXT: 'Next' }); } catch { /* not there */ } await d.sleep(2000); }
        ctx.flow('tap-text', { TEXT: 'Yesterday' }); ctx.flow('tap-id', { ID: 'add-star-4' }); ctx.flow('tap-id', { ID: 'add-save' });
        for (let i = 0; i < 20 && !d.hasId('spot-title'); i++) await d.sleep(1500);
      },
      closeWater: async () => pageBack(ctx),
      // (T1567) since T1497 the credit words fold into an "i" 5 s after the map opens, and on this phone one read of the screen
      // (a Maestro start) takes longer than that. So the row is read FIRST, while folded (the words open on the "i"'s own row,
      // from about 0.4 of the width to its right edge), then the "i" is pressed and the picture taken at once; capture's
      // wordsDrawn still asks the pixels whether the words are drawn on that row, so a late picture fails, never passes
      unfoldCredits: async () => {
        pre ??= creditsRow();
        // no "i" when the words are still open (the map opened under 5 s ago): the pixel check below says whether they are drawn
        try { ctx.flow('tap-id-quick', { ID: 'map-credits-fold' }); } catch { /* said by wordsDrawn */ }
      },
      creditsBox: async () => { const b = pre ?? creditsRow(); pre = null; return b; },
      // (T1567) the simulator shares the Mac's network (d.link does nothing) and saves the Skeena in seconds: the frame is the finished save
      waitSaved: async () => {
        await ctx.until(() => d.screenText().some((w) => / is saved$/.test(w)), { ms: 120_000, what: 'the save window\'s "… is saved"' });
        await d.sleep(2000);
      },
      // (T1567) as corridor-save-ios: More > Offline maps, Remove on each satellite area row by its own testID (on iOS its name is its
      // spoken words, not "Remove"), then back to the map (the page hides the tab bar: toMap cold-starts)
      clearSaves: async () => {
        await toMap(ctx); ctx.flow('tab', { TAB: 'More' }); await d.sleep(1500);
        ctx.flow('scroll-to', { TEXT: 'Offline maps' }); ctx.flow('tap-text', { TEXT: 'Offline maps' }); await d.sleep(2000);
        ctx.flow('scroll-to', { TEXT: '.*Wi-Fi only' }); await d.sleep(1000);   // the page's foot: its area rows are above
        for (let i = 0; i < 5; i++) {
          const act = d.screenText().ids.find((x) => x.startsWith('offline-act-imagery-'));
          if (!act) break;
          ctx.flow('tap-id', { ID: `offline-act-${act.slice('offline-act-'.length)}` }); await d.sleep(2500);
        }
        if (d.hasId('offline-imagery')) throw new Error('an earlier satellite save could not be removed');
        await toMap(ctx);
      },
    };
    // iOS nodes are in points; the capture is in pixels. The printed line, or (folded) the row its words open on
    let pre = null;
    const creditsRow = () => {
      const ns = d.nodes(), win = ns.find((x) => x.box.x0 === 0 && x.box.y0 === 0 && x.box.x1 > 0);
      const n = ns.find((x) => x.id === 'map-credits-line'), fold = ns.find((x) => x.id === 'map-credits-fold');
      if ((!n && !fold) || !win) return null;
      // the window node must be the whole screen: its shape is the simulator's 1206x2622 (the points are scaled by it)
      if (Math.abs(win.box.y1 / win.box.x1 - 2622 / 1206) > 0.01) throw new Error(`creditsBox: the window node is ${win.box.x1}x${win.box.y1}, not the iPhone's 1206x2622 shape`);
      const k = 1206 / win.box.x1, b = n ? n.box : { x0: win.box.x1 * 0.4, x1: fold.box.x1, y0: fold.box.y0, y1: fold.box.y1 };
      return { x0: b.x0 * k, x1: b.x1 * k, y0: b.y0 * k, y1: b.y1 * k };
    };
    const want = process.env.STORE_SCENES?.split(',');
    // the status bar as Apple's own pictures have it (9:41, full battery and bars); put back at the end (simctl status_bar clear)
    await ctx.step('the app up, light theme, status bar 9:41', async () => {
      d.simctl(['status_bar', d.udid(), 'override', '--time', '9:41', '--batteryState', 'charged', '--batteryLevel', '100', '--wifiBars', '3', '--cellularBars', '4']);
      d.appearance('light'); await coldStart(ctx, { ms: 600_000 });
    });
    // (T1596) STORE_RESPOT=1: the saved spot deleted by its own title first, so 07's scenes make it again (a changed parking pick)
    if (process.env.STORE_RESPOT === '1') await ctx.step('the saved spot deleted (STORE_RESPOT)', async () => {
      await h.toMap(); ctx.flow('tab', { TAB: 'Spots' }); await d.sleep(2500);
      ctx.flow('tap-text', { TEXT: `^${SPOT_TITLE}$` }); await d.sleep(2000);
      if (!d.hasId('spot-title')) throw new Error(`no page opened for ${SPOT_TITLE}`);
      ctx.flow('spot-delete'); await d.sleep(2000); return `${SPOT_TITLE} deleted`;
    });
    for (const [name, fn] of Object.entries(SCENES)) {
      if (want && !want.includes(name) && !want.includes(name.slice(0, 2))) continue;
      // a scene that fails is a failed step in the report; the others still run (a set with a hole is said, never silently short)
      try { await ctx.step(name, async () => { const r = await fn(h); return `${r.file} credits ${JSON.stringify(r.credits)}`; }); } catch (e) { ctx.finding(`${name}: ${e.message}`); await h.toMap().catch(() => {}); }
    }
    await ctx.step('status bar put back', async () => { d.simctl(['status_bar', d.udid(), 'clear']); return 'cleared'; });
  },
};
