// (T831, T836) THE iPHONE SHOTS OWED BY TWO MERGED FIXES, light and dark, by name only (`inAll: false`):
//   t831-ios  a gauged water's Conditions (Coquitlam River, Region 2): the route map draws its lines, the gauge dots and
//             the accent-violet "you are here" pin (`T831-ios-route-<look>.png`). The map sits under the gauge chart
//             (T920), below the first screen: the page is scrolled until its frame (`donor-route-map`) is whole on screen,
//             and the accent pixels are counted INSIDE that frame (the first version counted the whole screen and passed
//             on the page's own violet buttons with the map off screen, 2026-11-20); the shot is the proof beside the web's;
//   t836-ios  the spot photo viewer: a seeded spot with three photos (on its one visit, T1317: opened from the visit's page),
//             opened from its thumbnail, the counter, a tap that
//             hides the buttons and one that brings them back, a swipe to the next photo, a drag down that closes it
//             (`T836-ios-<step>-<look>.png`).
//   node app/tools/testbed/run-ios.mjs t831-ios t836-ios
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { changed, count, readPng } from '../lib/png.mjs';
import { runYaml } from '../lib/ios-flow.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
// the search row by its accessibility text on iOS ("Show <name>, …"; a data name, kept out of the static check's scan)
const COQUITLAM = 'Show Coquitlam River,.*Region 2.*';
const LOOKS = ['light', 'dark'];
/** a swipe by screen percentages (Maestro's own), throwing with Maestro's words */
function swipe(ctx, name, from, to, ms) {
  const r = runYaml(ctx.dir, name, `appId: ca.canifishthis.app\n---\n- swipe: { start: "${from}", end: "${to}", duration: ${ms} }\n`);
  if (!r.ok) throw new Error(`${name}: ${r.said || 'see flows-ios/'}`);
}

/** the accent violet (color.ui.accent: light #5F26E0, dark #A97CFF), within 60 summed */
const near = (r, g, b, [R, G, B]) => Math.abs(r - R) + Math.abs(g - G) + Math.abs(b - B) < 60;
const accent = (r, g, b) => near(r, g, b, [0x5f, 0x26, 0xe0]) || near(r, g, b, [0xa9, 0x7c, 0xff]);

export const t831Ios = {
  id: 't831-ios',
  inAll: false,
  title: 'T831: a gauged water\'s route map on iOS draws its lines, gauge dots and the "you are here" pin (light, dark)',
  async run(ctx) {
    const d = ctx.device;
    for (const look of LOOKS) {
      await ctx.step(`${look}: Coquitlam River → Conditions, the route map`, async () => {
        d.appearance(look);
        await ctx.ios.coldStart(ctx, { ms: 600_000 });
        ctx.flow('search', { Q: 'Coquitlam River' });
        await d.sleep(2500);
        ctx.flow('open-result', { LINE: COQUITLAM });
        await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page (water-back)' });
        await d.sleep(2500);
        ctx.flow('tap-id', { ID: 'water-view-conditions' });
        await ctx.until(() => d.hasId('river-page'), { ms: 30_000, what: 'the Conditions view (river-page)' });
        await d.sleep(4000);
        // (T2196) the gauges and their map are under "What this is based on", closed when the page opens
        ctx.flow('scroll-to-id', { ID: 'based-on' }); ctx.flow('tap-id', { ID: 'based-on' }); await d.sleep(1500);
        // the map under the chart: scroll in the left gutter (a drag ON the map pans it) until its frame is whole on screen
        // the screen in points is the hierarchy's root (the app's window: the first non-empty box at 0,0); the largest box is not: a scroll view's content
        // runs below the screen (the first run stopped with the map half off the bottom)
        const rootOf = (ns) => ns.find((x) => x.box.x0 === 0 && x.box.y0 === 0 && x.box.x1 > 0 && x.box.y1 > 0)?.box ?? null;
        const screen = () => rootOf(d.nodes());
        let map = null;
        for (let i = 0; i < 8; i++) {
          const ns = d.nodes(), H = rootOf(ns)?.y1 ?? 0;
          map = ns.find((x) => x.id === 'donor-route-map') ?? null;
          if (map && map.box.y0 >= H * 0.12 && map.box.y1 <= H * 0.88) break;
          map = null;
          swipe(ctx, `t831-down-${look}-${i}`, '4%,72%', '4%,42%', 700);
          await d.sleep(1200);
        }
        if (!map) throw new Error(`the route map (donor-route-map) never came whole on screen (screen ${JSON.stringify(screen())})`);
        await d.sleep(9000);                              // the route map's lines are read out of the atlas, then drawn
        const file = path.join(ctx.dir, `T831-ios-route-${look}.png`);
        d.screenshot(file);
        const img = readPng(file);
        // inside the map's frame only (points → pixels), its middle 80 % by 70 % (the zoom buttons' corner left out)
        const k = img.w / (screen()?.x1 || img.w);
        const b = map.box, bw = b.x1 - b.x0, bh = b.y1 - b.y0;
        const box = { x: Math.round((b.x0 + bw * 0.1) * k), y: Math.round((b.y0 + bh * 0.2) * k),
                      w: Math.round(bw * 0.8 * k), h: Math.round(bh * 0.7 * k) };
        const n = count(img, box, accent);
        const w = d.screenText();
        await ctx.ios.pageBack(ctx);
        if (n < 40) throw new Error(`no accent pixels inside the route map's frame (${n}): no "you are here" pin (${path.basename(file)})`);
        return `${n} accent pixels inside the route map (frame ${b.x0},${b.y0}-${b.x1},${b.y1} pt): the pin; gauge named: ${w.find((x) => /^Coquitlam River (above|at|near) /i.test(x)) ?? 'see the shot'} · ${path.basename(file)}`;
      });
    }
    d.appearance('light');
  },
};

export const t836Ios = {
  id: 't836-ios',
  inAll: false,
  title: 'T836: the spot photo viewer on iOS (from its thumbnail, counter, tap to hide, strip, drag down) (light, dark)',
  async run(ctx) {
    const d = ctx.device;
    const shot = (name) => d.screenshot(path.join(ctx.dir, `T836-ios-${name}.png`));
    const words = () => d.screenText();
    const counter = () => words().find((x) => /^\d+ of \d+$/.test(x)) ?? null;
    await ctx.step('a spot with three photos seeded into the app\'s files', async () => {
      d.stop(); await d.sleep(1000);
      const root = path.join(d.dataDir(), 'Documents', 'spots');
      fs.mkdirSync(path.join(root, 'photos'), { recursive: true });
      const refs = ['a', 'b', 'c'].map((x) => `photos/l6-${x}.jpg`);
      // three DIFFERENT pictures (the test photo, turned 90° and 180°), so a move to the next one shows in the pixels
      const src = path.join(HERE, '..', 'media', 'testbed-photo.jpg');
      refs.forEach((r, i) => {
        if (i === 0) fs.copyFileSync(src, path.join(root, r));
        else execFileSync('sips', ['-r', String(90 * i), src, '--out', path.join(root, r)], { stdio: 'ignore' });
      });
      const now = Date.now();
      // (T1317) the stored shape since 0.11.0: a spot with its visits, in spots-v2.spots
      const spot = { id: 'l6-photos', createdAt: now, updatedAt: now, lat: 49.1, lon: -121.95, item: null,
        waterName: null, title: 'Photo spot', about: '', folder: null,
        visits: [{ id: 'l6-photos', createdAt: now, visitedAt: now, notes: '', photos: refs, reading: null, weather: null,
                   trace: null, panel: null, rating: null, clarity: null }] };
      fs.writeFileSync(path.join(root, 'spots-v2.spots'), JSON.stringify([spot]));
      fs.writeFileSync(path.join(root, 'spots-v2.converted'), 'seeded');   // never a conversion over the seed
      return `${refs.length} photos`;
    });
    for (const look of LOOKS) {
      await ctx.step(`${look}: opened from its thumbnail; the counter`, async () => {
        d.appearance(look);
        await ctx.ios.coldStart(ctx);
        ctx.flow('tab', { TAB: 'Spots' }); await d.sleep(2500);
        ctx.flow('tap-text', { TEXT: 'Photo spot.*' }); await d.sleep(2500);
        // (T1317) the photos are the visit's: its page (from the visit's card) holds the thumbnails the viewer opens from
        ctx.flow('scroll-to', { TEXT: 'Open this visit: .*' });
        // (T2098) "Add a visit" stays at the foot over the page: the scroll stops with the card under it, and the press would be its
        const clear = () => {
          const ns = d.nodes(), at = (re) => ns.find((n) => re.test(n.text) || re.test(n.desc))?.box;
          const card = at(/^Open this visit: /), foot = at(/^Add a visit/);
          return !!card && (!foot || (card.y0 + card.y1) / 2 < foot.y0 - 8);
        };
        for (let i = 0; i < 3 && !clear(); i++) { swipe(ctx, `visit-clear-${look}-${i}`, '50%, 60%', '50%, 40%', 600); await d.sleep(800); }
        if (!clear()) throw new Error("the visit's card stays under \"Add a visit\"");
        ctx.flow('tap-text', { TEXT: 'Open this visit: .*' }); await d.sleep(2000);
        ctx.flow('scroll-to', { TEXT: 'Photo 1 of .*' });
        shot(`1-thumbs-${look}`);
        ctx.flow('tap-text', { TEXT: 'Photo 1 of .*' });
        await d.sleep(250);
        shot(`2-opening-${look}`);                         // mid-way: growing out of the thumbnail
        await d.sleep(1500);
        shot(`3-open-${look}`);
        if (!d.hasId('photo-viewer') && !d.hasId('photo-image')) throw new Error('the viewer did not open');
        return `counter: ${counter() ?? 'none in the tree'}`;
      });
      await ctx.step(`${look}: a tap hides the buttons, a second brings them back`, async () => {
        ctx.flow('tap-point', { POINT: '50%,50%' });
        await d.sleep(1200);
        const hid = counter();
        shot(`4-hidden-${look}`);
        ctx.flow('tap-point', { POINT: '50%,50%' });
        await d.sleep(1200);
        const back = counter();
        shot(`5-shown-${look}`);
        if (hid || !back) throw new Error(`after one tap the counter was ${hid ?? 'gone'}; after two ${back ?? 'gone'}`);
        return `hidden, then back ("${back}")`;
      });
      await ctx.step(`${look}: a swipe to the next photo`, async () => {
        swipe(ctx, `t836-next-${look}`, '85%, 50%', '15%, 50%', 300);
        await d.sleep(1500);
        const c = counter();
        shot(`6-next-${look}`);
        const a = readPng(path.join(ctx.dir, `T836-ios-5-shown-${look}.png`)), b = readPng(path.join(ctx.dir, `T836-ios-6-next-${look}.png`));
        const moved = changed(a, b, { x: 0, y: Math.round(a.h * 0.25), w: a.w, h: Math.round(a.h * 0.5) });
        const said = `the picture ${(moved * 100).toFixed(0)} % changed; counter ${c ?? 'not shown (the buttons hidden?)'}`;
        if (moved < 0.05) throw new Error(`a swipe left did not move to the next photo: ${said}`);
        if (c !== '2 of 3') throw new Error(`the next photo is shown but ${said} (wanted the buttons up and "2 of 3")`);
        return said;
      });
      await ctx.step(`${look}: a drag down closes it, back on the visit's page`, async () => {
        swipe(ctx, `t836-down-${look}`, '50%, 45%', '50%, 85%', 400);
        await d.sleep(300);
        shot(`7-closing-${look}`);
        await d.sleep(1500);
        shot(`8-closed-${look}`);
        if (d.hasId('photo-viewer') || d.hasId('photo-image')) throw new Error('the viewer is still open after a drag down');
        return 'closed';
      });
    }
    d.appearance('light');
  },
};
