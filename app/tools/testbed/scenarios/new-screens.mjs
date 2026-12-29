// (T1367 part 3, from T1361) A SMOKE FLOW OVER EVERY SCREEN A RELEASE ADDS: each is opened once on the release APK and the step
// passes when the app is still up and the screen's own marker is drawn. The runner already fails any step whose window saw a
// FATAL EXCEPTION, so "no crash" needs no check of its own here. It is deliberately SHALLOW (that is what saved-spots, spots and
// the others are for); what it adds is that nothing a release introduces is first opened by an angler.
//
//   RULE (T1367): a PR that adds a screen adds ONE `screen(...)` line to SCREENS below, in the same PR.
//
// Needs the same start as saved-spots: Wi-Fi, GPS on the Fraser at Hope; a spot is saved (and deleted at the end) so the spot
// page and the visit page exist to be opened. Folders, the Info tab and More need nothing saved.
//
//   node app/tools/testbed/run.mjs new-screens        (the release gate runs it: scripts/release-gate.sh)
import { addAtMine, openSpot, saveSpot } from './spots.mjs';
import { coldStart, closeWaters, openWater, toMap } from './common.mjs';
import { all, look, shown } from '../lib/screen.mjs';

const AT = { lon: -121.4517, lat: 49.3862 };   // the Fraser at Hope, as saved-spots
const Q = process.env.ALERT_Q ?? 'Coquitlam River';
const ROW = process.env.ALERT_ROW ?? '.* · Region 2 · MU 2-8.*';

/** One line per screen: its title and the marker id (resource-id) that says it is up. `open` runs with `ctx` and `spot`. */
const screen = (title, marker, open) => ({ title, marker, open });
const SCREENS = [
  screen('add page, step 1 (Where) with its step bar', 'add-steps', async (ctx) => {
    ctx.flow('tab', { TAB: 'Spots' });
    await ctx.until(() => ctx.hasId('spots-add'), { ms: 15_000, what: 'the Spots tab (spots-add)' });
    ctx.flow('tap-id', { ID: 'spots-add' });
    await ctx.until(() => ctx.hasId('add-mine'), { ms: 15_000, what: 'step 1 (add-mine)' });
  }),
  screen('add page, steps 2 and 3 (The spot, This visit)', 'add-step-3', async (ctx, spot) => {
    ctx.device.sh('input keyevent 4');           // out of step 1: addAtMine walks all three from the Spots tab
    await addAtMine(ctx, { title: spot.title, day: 'Yesterday' });
  }),
  screen('spot page', 'spot-title', async (ctx, spot) => { await saveSpot(ctx, { onTap: () => { spot.saved = true; } }); }),
  screen('visit page', 'visit-title', async (ctx, spot) => { await closeWaters(ctx); await toMap(ctx); await openSpot(ctx, spot.title, { visit: true }); }),
  screen('folder list and the new-folder sheet', 'folder-new', async (ctx) => {
    await closeWaters(ctx); await toMap(ctx);
    ctx.flow('tab', { TAB: 'Spots' });
    await ctx.until(() => ctx.hasId('folder-new'), { ms: 15_000, what: 'the folder list (folder-new)' });
  }),
  screen('Info tab of a water', 'water-info', async (ctx) => { await openWater(ctx, { q: Q, row: ROW, view: 'info' }); }),
  screen('More', 'tab-more', async (ctx) => {
    await closeWaters(ctx); await toMap(ctx);
    ctx.flow('tab', { TAB: 'More' });
    // its rows by their ids, not three rows' words: the data block above them grows, and those rows are below the screen now
    await ctx.until(async () => all(await look(ctx.device), 'resource-id="menu-item-"', { prefix: true }).some(shown), { ms: 15_000, what: 'More (its rows, menu-item-)' });
  }),
];

export const newScreens = {
  id: 'new-screens',
  title: 'Smoke (T1367): every screen a release adds is opened once on the release APK; none may crash',
  async run(ctx) {
    const d = ctx.device;
    const spot = { title: `Testbed smoke ${Date.now().toString(36).slice(-5)}`, saved: false };
    await ctx.step('setup: Wi-Fi, GPS on the Fraser at Hope, a cold start', async () => {
      await d.net('wifi'); d.link('full', 'none');
      d.geo(AT.lon, AT.lat);
      await coldStart(ctx);
      await closeWaters(ctx);
      await toMap(ctx);
    }, { shot: false, stop: true });
    for (const s of SCREENS) {
      await ctx.step(`open: ${s.title}`, async () => {
        await s.open(ctx, spot);
        if (!d.pidOf()) throw new Error(`the app is not running after opening ${s.title}`);
        // a marker that is not an id on this screen (the tab bar's) is the app still answering, which the pid check holds
        if (!/^tab-/.test(s.marker) && !ctx.hasId(s.marker)) throw new Error(`${s.title}: ${s.marker} is not drawn`);
      });
    }
    await ctx.step('clean up: the smoke spot deleted', async () => {
      if (!spot.saved) return 'no spot was saved: nothing to delete';
      await closeWaters(ctx); await toMap(ctx);
      await openSpot(ctx, spot.title);
      ctx.flow('spot-delete');
      await ctx.until(() => ctx.hasId('spots-screen') && !d.screenText().includes(spot.title), { ms: 10_000, what: 'the spot gone from the list' });
      await toMap(ctx);
    });
  },
};
