// (T1424) A TAP ON A SPOT'S PIN, OR ITS PARKING P, OPENS THE SPOT (Android; the iPhone twin is scenarios-ios/spot-tap.mjs).
// Two spots are saved at Cultus Lake's middle (the add page, At my location): A with a parking picked on the map east of it of it, then B
// 15 m from A (the two are one group at the framing zoom). Every tap is ONE tap at a place read off the screenshot (the
// pin, the P: lib/spot-pin.mjs), and the step FAILS unless that first tap opens the spot's page: no second try, no offsets.
//   1 the selected pin, centred (Show on map)             5 the water page's map (Cultus Lake → Map): the pin
//   2 the parking P                                       6 (c) a group (B saved): a tap zooms in, no spot page
//   3 (a) an UNSELECTED pin at the framing zoom, off-centre (the pan forgets the selection)
//   4 (b) a pin tapped right after a zoom-out: a pinch about the pin (two touch slots, root), then ONE tap 18 dp from the
//         pin's middle at once, then again once the camera has settled. `spotUnder` reads the zoom the marks were last
//         placed at (Map.native `spotsAt`, set when the camera settles), so a tap just after a zoom-out is checked
//         against a target sized at the OLD zoom. A miss here is the bug: the numbers (ms from the lift, x, y) are said.
// The spots are deleted again at the end, by their own titles. Mapbox AVD: `install -r` only, HEAVY_LOCK heavy-job-3.
//
//   node app/tools/testbed/run.mjs spot-tap        SAVED_AT="lon,lat"
import path from 'node:path';
import { addAtMine, openSpot, saveSpot } from './spots.mjs';
import { coldStart, toMap, closeWaters, openWater } from './common.mjs';
import { touchscreen, pinch } from './gestures.mjs';
import { findPin, findFace } from '../lib/spot-pin.mjs';
import { changed, readPng } from '../lib/png.mjs';
import { all, look, screenSize } from '../lib/screen.mjs';

const AT = process.env.SAVED_AT ? (([lon, lat]) => ({ lon, lat }))(process.env.SAVED_AT.split(',').map(Number)) : { lon: -121.9870, lat: 49.0535 };   // Cultus Lake's middle
/** B is 0.0002° (15 m) from A */
const B_EAST = 0.0002;
/** the titles of this scenario's spots start so: only these are ever deleted */
const MINE = 'Testbed pin T1424';

export const spotTap = {
  id: 'spot-tap',
  title: 'Spot pin tap (T1424): one tap on the pin, the parking P, an unselected pin, a pin just after a zoom-out, a group',
  async run(ctx) {
    const d = ctx.device;
    const { W, H } = screenSize(d);
    const dp = Number(d.sh('wm density').match(/(\d+)/)[1]) / 160;            // px per dp: the finders speak dp, `input tap` px
    const tag = Date.now().toString(36).slice(-5);
    const A = `${MINE} A ${tag}`, B = `${MINE} B ${tag}`;
    const shot = (name) => { const f = path.join(ctx.dir, `T1424-${name}.png`); d.screenshot(f); return f; };
    const px = (p) => p && [p[0] * dp, p[1] * dp];
    const pinAt = (f) => px(findPin(f, W / dp));
    const tapAt = (p) => d.sh(`input tap ${Math.round(p[0])} ${Math.round(p[1])}`);
    const back = async () => {
      d.sh('input keyevent 4');
      await ctx.until(() => !ctx.hasId('spot-title'), { ms: 5000, soft: true });
      await d.sleep(1500);
    };
    /** ONE tap; the spot's page must be up within 5 s. Back to the map after. */
    const opens = async (name, at, what) => {
      if (!at) throw new Error(`${what} is not on the screen (see T1424-${name}.png)`);
      if (ctx.hasId('spot-title')) throw new Error(`a spot page is already open before the tap on ${what}: the step would pass for nothing`);
      tapAt(at);
      const ok = await ctx.until(() => ctx.hasId('spot-title'), { ms: 5000, soft: true });
      shot(`${name}-after`);
      if (!ok) throw new Error(`the first tap on ${what} at ${at.map(Math.round)} did not open the spot (saw: ${d.screenText().slice(0, 10).join(' | ').slice(0, 200)})`);
      await back();
      return `the FIRST tap on ${what} at ${at.map(Math.round)} opened the spot`;
    };
    /** this scenario's old spots (a run that stopped) deleted by title */
    const purge = async () => {
      let n = 0;
      for (let i = 0; i < 6; i++) {
        ctx.flow('tab', { TAB: 'Spots' });
        await d.sleep(1500);
        const row = d.screenText().find((w) => w.startsWith(MINE));
        if (!row) break;
        ctx.flow('tap-text', { TEXT: row });
        await ctx.until(() => ctx.hasId('spot-title'), { ms: 8000, soft: true });
        ctx.flow('spot-delete');
        await d.sleep(2000);
        n++;
      }
      return n;
    };
    const show = async (title) => {
      await closeWaters(ctx);
      await toMap(ctx);
      await openSpot(ctx, title);
      ctx.flow('tap-id', { ID: 'spot-map' });
      await ctx.until(async () => all(await look(d), 'resource-id="spot-mark:"', { prefix: true }).length > 0, { ms: 20_000, what: 'the spot-mark node' });
      await d.sleep(3000);
    };
    let rooted = false;
    try {
      await ctx.step('setup: Wi-Fi, GPS at Cultus Lake, cold start, old test spots deleted', async () => {
        await d.net('wifi'); d.link('full', 'none');
        d.geo(AT.lon, AT.lat);
        await coldStart(ctx);
        await closeWaters(ctx);
        await toMap(ctx);
        return `${await purge()} old test spot(s) deleted`;
      }, { shot: false, stop: true });

      await ctx.step(`save "${A}" with a parking picked on the map east of it`, async () => {
        await addAtMine(ctx, { title: A, atStep2: async () => {
          // the parking by "Pick on the map" (the phone's fix is not read twice): the picker opens on the spot, a tap 250 px east
          ctx.flow('tap-text', { TEXT: 'Pick on the map' });
          await ctx.waitText(/^Where do you park/, 20_000);
          await d.sleep(2500);
          d.sh(`input tap ${Math.round(W / 2 + 250)} ${Math.round(H * 0.38)}`);
          await d.sleep(1500);
          ctx.flow('tap-text', { TEXT: 'Use this point' });
          await d.sleep(1500);
        } });
        await saveSpot(ctx, { skip: true });
      }, { stop: true });

      await ctx.step('Show on map: the selected pin, centred: ONE tap opens the spot', async () => {
        await show(A);
        const f = shot('1-framed');
        return opens('1-framed', pinAt(f), 'the selected pin');
      });

      await ctx.step('the parking P: ONE tap opens the spot', async () => {
        const f = shot('2-parking');
        const pin = findPin(f, W / dp);
        return opens('2-parking', px((findFace(f, W / dp, { avoid: pin ? [pin] : [] }) ?? findFace(f, W / dp, { avoid: pin ? [pin] : [], size: 8, light: true }))), 'the parking P');
      });

      await ctx.step('(a) an unselected pin at the framing zoom, off-centre (after a pan): ONE tap opens the spot', async () => {
        d.sh(`input swipe ${Math.round(W * 0.72)} ${Math.round(H * 0.55)} ${Math.round(W * 0.34)} ${Math.round(H * 0.66)} 400`);
        await d.sleep(2500);
        const f = shot('3-unselected');
        return opens('3-unselected', pinAt(f), 'the unselected pin');
      });

      await ctx.step('(b) a pin tapped right after a pinch zoom-out (and again once settled)', async () => {
        const ts = touchscreen(ctx);
        if (!ts) throw new Error('no multi-touch screen found (getevent -pl)');
        try { d.adb(['root'], { timeout: 30_000 }); rooted = true; } catch (e) { throw new Error(`no root on this emulator: the pinch cannot be driven (${String(e.message ?? e).split('\n')[0].slice(0, 80)})`); }
        await d.sleep(3000);
        d.adb(['wait-for-device'], { timeout: 60_000 });
        const f = shot('4-before-pinch');
        const pin = pinAt(f);
        if (!pin) throw new Error('the pin is not on the screen before the pinch (see T1424-4-before-pinch.png)');
        // about the pin: it stays where it is on the screen while the map zooms out by about half a level
        pinch(ctx, ts, { w: W, h: H }, Math.round(pin[0]), Math.round(pin[1]), Math.round(W * 0.55), Math.round(W * 0.38));
        const t0 = Date.now();
        const off = [pin[0] - 18 * dp, pin[1]];
        tapAt(off);
        const ms = Date.now() - t0;
        const quick = await ctx.until(() => ctx.hasId('spot-title'), { ms: 5000, soft: true });
        shot('4-quick-after');
        const said = `quick tap ${Math.round(off[0])},${Math.round(off[1])} (18 dp from the pin) ${ms} ms after the lift: ${quick ? 'opened' : 'MISSED'}`;
        if (quick) await back(); else await d.sleep(500);
        await d.sleep(2500);
        const g = shot('4-settled');
        const pin2 = pinAt(g);
        if (!pin2) throw new Error(`${said}; after settling the pin is not on the screen (see T1424-4-settled.png)`);
        tapAt([pin2[0] - 18 * dp, pin2[1]]);
        const late = await ctx.until(() => ctx.hasId('spot-title'), { ms: 5000, soft: true });
        shot('4-settled-after');
        if (late) await back();
        if (!quick || !late) throw new Error(`${said}; settled tap ${late ? 'opened' : 'MISSED'}`);
        return `${said}; settled tap opened`;
      });
      if (rooted) { try { d.adb(['unroot'], { timeout: 30_000 }); } catch { /* was not root */ } rooted = false; await d.sleep(2000); }

      await ctx.step("the water page's map (Cultus Lake → Map): ONE tap on the pin opens the spot", async () => {
        await closeWaters(ctx);
        await toMap(ctx);
        await openWater(ctx, { q: 'Cultus', row: 'Lake · .*Lindell Beach.*', view: 'map' });
        await d.sleep(4000);
        const f = shot('6-water');
        return opens('6-water', pinAt(f), 'the pin on the water page map');
      });

      await ctx.step(`save "${B}" 15 m from A: the two are one group`, async () => {
        await closeWaters(ctx);
        await toMap(ctx);
        d.geo(AT.lon + B_EAST, AT.lat);
        // the name typed by hand: the shared flow's hideKeyboard presses Back when no keyboard is up, which leaves step 2 (seen on the Mapbox build); Back is pressed only when Next is not on the screen
        await addAtMine(ctx, { atStep2: async () => {
          ctx.flow('tap-id', { ID: 'add-name' });
          await d.sleep(800);
          d.sh('input keycombination 113 29 || true');                  // Ctrl+A: select the default name
          d.sh(`input text "${B.replace(/ /g, '%s')}"`);
          await d.sleep(800);
          if (!ctx.hasId('add-next')) d.sh('input keyevent 4');   // Back hides the keyboard only when Next is hidden behind it (else Back leaves step 2)
          await d.sleep(2500);
        } });
        await saveSpot(ctx, { skip: true });
        d.geo(AT.lon, AT.lat);
      }, { stop: true });

      await ctx.step('(c) a group: a tap zooms in and opens no spot', async () => {
        await show(B);
        const f = shot('5-group');
        const grp = px(findFace(f, W / dp) ?? findFace(f, W / dp, { size: 8, light: true })) ?? [W / 2, H / 2];
        tapAt(grp);
        await d.sleep(3000);
        const opened = ctx.hasId('spot-title');
        const g = shot('5-group-after');
        const moved = changed(readPng(f), readPng(g), { x: 0, y: Math.round(H * 0.15), w: W, h: Math.round(H * 0.7) });
        if (opened) throw new Error(`a tap on the group at ${grp.map(Math.round)} opened a spot`);
        if (moved < 0.05) throw new Error(`a tap on the group at ${grp.map(Math.round)} did not zoom the map (${(moved * 100).toFixed(0)} % changed)`);
        return `a tap on the group at ${grp.map(Math.round)} zoomed the map in (${(moved * 100).toFixed(0)} % changed), no spot page`;
      });
    } finally {
      if (rooted) { try { d.adb(['unroot'], { timeout: 30_000 }); } catch { /* was not root */ } }
    }
    await ctx.step('cleanup: this run\'s test spots deleted', async () => {
      await closeWaters(ctx);
      await toMap(ctx);
      return `${await purge()} test spot(s) deleted`;
    }, { shot: false });
  },
};
