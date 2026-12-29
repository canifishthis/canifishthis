// (T255) 4. SPOTS OFFLINE: a spot made with no network ("At my location" on Cultus Lake), named, with a photo from the
// device's gallery; it says what it could not record (the weather); it survives a cold start offline; back online it
// fills in its weather/gauge context by itself (the reconnect refresh) — asked through the SYNC ADAPTER (sync/), so the
// same steps prove account sync when T223 lands (`--sync account`).
//
// (T1315/T1317, 0.11.0) WALKS THE NEW PAGES. The old capture (pick the water, the exact spot, "When were you there?",
// a draft with "Save spot") is the ADD PAGE's three steps now: 1 Where (At my location → the map opens on the fix to pick
// the water), 2 The spot (the name), 3 This visit (the day, stars, notes, photos; "Save spot and visit"). The read that
// T307 timed ("the capture must not wait on the network offline") happens at that Save now, so it is timed from the Save
// to the spot's page. A spot is its page plus a page per visit: what a visit recorded (the weather, the "it can be filled
// in" line, its gauges in "Gauges behind the estimate") and its notes are on the VISIT's page, so the adapter and the
// edit open the visit's card. Added: a second spot saved with "Skip: spot only" (T1317 E), offline: "0 visits", the
// line that none is saved, and it survives the cold start like the first.
import path from 'node:path';
import { coldStart, onSpotPage, toMap } from './common.mjs';
import { all, find, look, shown, tap, within } from '../lib/screen.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
export const LAKE = { lon: -121.9870, lat: 49.0535 };
/** SPOTS_AT="lon,lat" (T314): save the spot elsewhere — e.g. on a gauged river, so its gauges are pending offline too */
const AT = process.env.SPOTS_AT ? (([lon, lat]) => ({ lon, lat }))(process.env.SPOTS_AT.split(',').map(Number)) : LAKE;           // Cultus Lake's middle: any tap near the pin picks the lake

/** The lines "Gauges behind the estimate" (spot/Record.tsx) draws, one of them always unless the water has no gauge. */
/** (`gauges-fold`: the saved estimate's own gauge fold, DonorPanel, drawn whenever the record holds a panel) */
const GAUGE_LINES = ['spot-gauges-pending', 'spot-gauges-day', 'spot-gauges-flow', 'spot-observed', 'gauges-fold'];

/** What the fold says on a water with no gauge (core gaugeSide.ts NO_GAUGE_SENTENCE). Right for Cultus Lake, which has none
 *  in the release; a gauged water (SPOTS_AT) that says it did not fill, so it is taken at the lake only. */
const NO_GAUGE = 'The app cannot show conditions for this water. This water has no gauge. The nearest gauges are on much bigger rivers.';

/** Wait for a testID; when it never comes, the error carries the screen's first words (what the page said instead). */
async function need(ctx, id, what, ms = 15_000) {
  const ok = await ctx.until(() => ctx.hasId(id), { ms, soft: true });
  if (!ok) throw new Error(`no ${what} (${id}) in ${ms / 1000} s (saw: ${ctx.device.screenText().slice(0, 10).join(' | ').slice(0, 300)})`);
}

/**
 * Taps round the pin on the add page's "pick the water" map. The map fills the screen from its top (under the status bar:
 * the app's root SafeAreaView pads every edge, apps/mobile/src/App.tsx) to the panel's heading, and is centred on the fix.
 * A lake answers anywhere near the pin; a river is a line or a narrow polygon: on the pin, then either side of it, then
 * across it.
 */
const PICK_OFFSETS = [[0, 40], [0, 0], [0, 12], [0, -12], [0, 24], [0, -24], [30, 0], [-30, 0], [0, 60], [0, -60]];
/** The status bar's height in px, from the window's insets (`dumpsys window`); null when it does not say. */
function statusBarPx(d) {
  const m = /(?:type=statusBars|ITYPE_STATUS_BAR)[^\n]*?frame=\[-?\d+,-?\d+\]\[-?\d+,(\d+)\]/.exec(d.sh('dumpsys window'));
  return m ? Number(m[1]) : null;
}
/**
 * Where the pin is, and `from`: what the map's top was taken from, said in the step's note and its error (never a silent
 * guess). `map-corner` is a zero-height View on this map, so uiautomator usually leaves it out and the status bar's inset
 * (`dumpsys window`) is what runs; the 24 dp guess only when neither answers.
 */
async function pinOnPick(d) {
  const ns = await look(d);
  const dp = Number(/(\d+)/.exec(d.sh('wm density'))?.[1] ?? 420) / 160;
  const head = ns.find((n) => shown(n) && /^(Tap the stream or lake your spot is on|Tap the exact place)$/.test(n.text));
  const [W, H] = d.sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number);
  // the map's top: its corner overlay sits 8 dp under it (MapScreen, no inset on this map); else the status bar's foot
  const corner = find(ns, 'resource-id="map-corner"');
  const bar = corner ? null : statusBarPx(d);
  const mapTop = corner ? corner.box.y0 - Math.round(8 * dp) : bar ?? Math.round(24 * dp);
  // the panel's heading sits 16 dp under the panel's top edge (PickView's padding)
  const mapBottom = head ? head.box.y0 - Math.round(16 * dp) : Math.round(H * 0.7);
  const from = `map top ${mapTop} px from ${corner ? 'map-corner' : bar !== null ? 'the status bar (dumpsys window)' : 'a 24 dp guess (no map-corner, no dumpsys inset)'}`
    + `, bottom ${mapBottom} px from ${head ? 'the panel heading' : 'a 70 % guess (no panel heading)'}`;
  return { x: Math.round(W / 2), y: Math.round((mapTop + mapBottom) / 2), from };
}

/**
 * (T1315) THE ADD PAGE, "At my location", to its step 3. From anywhere with the tab bar: the Spots tab → Add
 * (`spots-add`) → 1 Where: At my location (`add-mine`; Android's location prompt allowed) → the map opens on the fix:
 * taps round the pin until it says "Water picked: …" → Next (`add-pick-use`) → 2 The spot: the name typed when given
 * (flow `spot-name`), Next → 3 This visit, the `day` chip pressed when given ("Yesterday": a day whose record is whole).
 * Returns step 2's line under its small map ("<water> · <lat, lon>") and where the pin was taken from (`pinOnPick`'s
 * `from`). Saving is `saveSpot`'s: photos and stars go on step 3 first.
 */
export async function addAtMine(ctx, { title = null, day = null, atStep2 = null } = {}) {
  const { device: d } = ctx;
  ctx.flow('tab', { TAB: 'Spots' });
  await need(ctx, 'spots-add', 'Add on the Spots list');
  ctx.flow('tap-id', { ID: 'spots-add' });
  await need(ctx, 'add-mine', 'At my location on step 1');
  ctx.flow('tap-id', { ID: 'add-mine' });
  // the location prompt (a fresh install), then the map opened on the fix to pick the water
  const atMap = await ctx.until(() => {
    if (d.screenText().some((x) => /Allow .* location/.test(x))) { ctx.flow('tap-text', { TEXT: 'While using the app' }); return false; }
    return ctx.hasId('add-pick-use');
  }, { ms: 30_000, soft: true });
  if (!atMap) throw new Error(`At my location did not open the map to pick the water (saw: ${d.screenText().slice(0, 10).join(' | ').slice(0, 300)})`);
  const pin = await pinOnPick(d);
  let picked = null;
  for (const [dx, dy] of PICK_OFFSETS) {
    d.sh(`input tap ${pin.x + dx} ${pin.y + dy}`);
    picked = await ctx.until(() => d.screenText().find((w) => /^Water picked: /.test(w)), { ms: 4000, soft: true });
    if (picked) break;
  }
  if (!picked) throw new Error(`no water picked by ${PICK_OFFSETS.length} taps round the pin at ${pin.x},${pin.y} (${pin.from}; saw: ${d.screenText().slice(0, 8).join(' | ')})`);
  ctx.flow('tap-id', { ID: 'add-pick-use' });
  await need(ctx, 'add-name', 'step 2 (the spot\'s name)');
  const ns = await look(d);
  const whereRow = find(ns, 'resource-id="add-where"');
  const where = whereRow ? (within(ns, whereRow).find((n) => n.text.includes(' · '))?.text ?? '') : '';
  await atStep2?.();                                   // (T1424) the caller's own step 2 work (its parking)
  if (title) ctx.flow('spot-name', { TITLE: title });
  else ctx.flow('tap-id', { ID: 'add-next' });
  await need(ctx, 'add-save', 'step 3 (This visit)');
  if (day) ctx.flow('tap-text', { TEXT: day });
  return `${where || picked} (pin ${pin.x},${pin.y}: ${pin.from})`;
}

/** (T1567) Step 2's parking, picked on the map: "Pick on the map", one tap at x,y on the picker (the spot's own point sits at
 *  its middle), "Use this point". Pass as `addAtMine`'s `atStep2`: the store pictures and the store video park the same way. */
export const pickParking = (x, y) => async (ctx) => {
  ctx.flow('tap-text', { TEXT: 'Pick on the map' });
  // ctx.until, not the runner's waitText: the store video's own ctx (store-video/drive.mjs) has the waits only
  await ctx.until(() => ctx.device.screenText().some((w) => /^Where do you park/.test(w)), { ms: 20_000, what: 'the parking picker' });
  await ctx.device.sleep(2500);
  ctx.device.sh(`input tap ${x} ${y}`); await ctx.device.sleep(1500);
  ctx.flow('tap-text', { TEXT: 'Use this point' }); await ctx.device.sleep(1500);
};

/**
 * (T1315/T1317 E) Step 3's Save ("Save spot and visit") or, with `skip`, "Skip: spot only" (it asks nothing while step 3
 * holds nothing of a visit). `onTap` runs as soon as the button is pressed. Tapped by adb (no Maestro start-up in the time), then waited for until the saved spot's page
 * shows. The water is read here (T307: offline it must not wait on the network). Returns the milliseconds.
 */
export async function saveSpot(ctx, { skip = false, onTap = null } = {}) {
  const d = ctx.device;
  const ns = await look(d);
  const btn = skip ? find(ns, 'resource-id="add-skip"') : find(ns, 'resource-id="add-save"');
  if (!btn) throw new Error(`no ${skip ? '"Skip: spot only"' : 'Save'} on step 3 (saw: ${d.screenText().slice(0, 8).join(' | ')})`);
  tap(d, btn);
  onTap?.();             // the caller's mark: a spot may now exist (its cleanup looks for it) even if its page is slow
  const t0 = Date.now();
  await need(ctx, 'spot-title', 'saved spot\'s page', 30_000);
  return Date.now() - t0;
}

/** Spots → the spot by its title → its page; with `visit`, its newest visit's page (the card's label is "Open this visit: …"). */
export async function openSpot(ctx, title, { visit = false } = {}) {
  ctx.flow('tab', { TAB: 'Spots' });
  await ctx.waitText(new RegExp(title), 15_000);
  ctx.flow('tap-text', { TEXT: title });          // the row's own label ("Show … on the map" is the other button)
  if (!await ctx.until(() => onSpotPage(ctx), { ms: 15_000, soft: true }))
    throw new Error(`no spot's page (spot-title, spot-visits) in 15 s (saw: ${ctx.device.screenText().slice(0, 10).join(' | ').slice(0, 300)})`);
  if (!visit) return;
  ctx.flow('scroll-to', { TEXT: 'Open this visit: .*' });
  ctx.flow('tap-text', { TEXT: 'Open this visit: .*' });
  await need(ctx, 'visit-title', 'visit\'s page');
}

export const spots = {
  id: 'spots',
  title: 'Spots offline: added with a photo, persist, fill in on reconnect; a spot with no visit (Skip: spot only)',
  async run(ctx) {
    const spot = { title: `Testbed ${Date.now().toString(36).slice(-5)}`, photo: true };
    const bare = { title: `Testbed bare ${Date.now().toString(36).slice(-4)}` };
    const { device: d } = ctx;
    await ctx.step(`setup: ${ctx.sync.name} sync adapter, a photo in the gallery, GPS on Cultus Lake`, async () => {
      await ctx.sync.setup();
      d.addPhoto(path.join(HERE, '..', 'media', 'testbed-photo.jpg'), `testbed-${Date.now()}.jpg`);
      d.geo(AT.lon, AT.lat);
      await d.net('wifi');
      await coldStart(ctx);   // every scenario starts from a fresh launch (the data stays)
    }, { shot: false });
    await ctx.step('offline (airplane mode)', async () => { await d.net('offline'); });
    await ctx.step(`Spots → Add → At my location → the water → named "${spot.title}", offline`, async () =>
      addAtMine(ctx, { title: spot.title }), { stop: true });
    await ctx.step('step 3: a photo from the gallery (the system photo picker)', async () => {
      ctx.flow('spot-add-photo');
      await d.sleep(3000);
      return d.screenText().find((w) => /photo/i.test(w)) ?? 'photo added';
    });
    await ctx.step('Save spot and visit, offline: the spot\'s page at once (T307)', async () => {
      const ms = await saveSpot(ctx);
      // each screen read costs ~1 s itself, so < 3 s here means the save's read did not wait on the network (was 10 s+)
      if (ms > 3000) throw new Error(`the save took ${ms} ms offline (T307: should be instant)`);
      return `Save → the spot's page in ${ms} ms (T307)`;
    }, { stop: true });
    await ctx.step('it is stored (adapter: expectStored)', async () => ctx.sync.expectStored(spot));
    await ctx.step('it says what it could not record offline (adapter: expectPending)', async () => ctx.sync.expectPending(spot));
    let bareSaved = false;
    await ctx.step(`T1317 E: a second spot, "${bare.title}", saved with "Skip: spot only": no visit, and it says so`, async () => {
      await addAtMine(ctx, { title: bare.title });
      // marked for the cleanup as soon as Skip is pressed: a page slower than the wait must not leave the spot behind
      await saveSpot(ctx, { skip: true, onTap: () => { bareSaved = true; } });
      const ns = await look(d);
      const sub = find(ns, 'resource-id="spot-subtitle"');
      const none = find(ns, 'resource-id="spot-visits-none"');
      const cards = all(ns, 'resource-id="visit-card-"', { prefix: true }).filter((n) => /^Open this visit: /.test(n.desc));
      if (!sub || !/0 visits$/.test(sub.text)) throw new Error(`the page's line is "${sub?.text ?? 'not drawn'}", not "… · 0 visits"`);
      if (!none) throw new Error('no "No visit is saved for this spot yet." under VISITS · 0');
      if (cards.length) throw new Error(`${cards.length} visit card(s) on a spot saved with Skip`);
      d.sh('input keyevent 4');
      return `${sub.text} · ${none.text}`;
    });
    await ctx.step('cold start, still offline: both spots, the first with its photo, are still there', async () => {
      await coldStart(ctx, { ms: 60_000 });
      await ctx.sync.expectStored(spot);
      if (bareSaved) await ctx.sync.expectStored(bare);
      // the row's words: title, then its lines; a row without a photo says No photo before its title
      const w = d.screenText();
      const at = w.findIndex((x) => x === spot.title);
      if (at > 0 && /No photo/.test(w[at - 1] ?? '')) throw new Error('the row says No photo: the photo was not kept');
      return `listed with its photo · ${w[at + 1] ?? ''}`;
    });
    let editing = false;
    await ctx.step('edit the visit offline: notes typed (keyboard up: is "Save changes" above it?)', async () => {
      // (T819) SHOT is RELATIVE: Maestro (2.x) refuses a takeScreenshot path outside its own --test-output-dir, so an
      // absolute path into the run folder failed the flow at its first screenshot (the edit was never reached); the
      // shots now land beside the flow's own log, in maestro/spots/<run>/
      ctx.flow('spot-notes', { TITLE: spot.title, NOTES: 'edited offline by the test bed', SHOT: 'spots-notes' });
      await d.sleep(1500);
      const w = d.screenText();
      editing = w.some((x) => /edited offline by the test bed/.test(x));
      if (!editing) throw new Error(`the notes field is not on screen after typing (saw: ${w.slice(0, 8).join(' | ')})`);
      const visible = w.includes('Save changes');
      if (!visible) ctx.finding('visit edit (Android 15, edge-to-edge): with the keyboard up, "Save changes" is under the keyboard');
      return visible ? '"Save changes" visible above the keyboard' : '"Save changes" hidden by the keyboard';
    });
    await ctx.step('system back closes the keyboard only (the edit stays)', async () => {
      if (!editing) ctx.skip('the edit form was not reached');
      d.sh('input keyevent 4');
      await d.sleep(1500);
      const w = d.screenText();
      if (!w.some((x) => /edited offline by the test bed/.test(x))) {
        const asked = w.some((x) => /unsaved changes/i.test(x));
        ctx.finding(`visit edit: one system back with the keyboard up ${asked ? 'asked about unsaved changes' : 'left the edit and its unsaved notes without asking'}`);
        throw new Error(`back left the edit (saw: ${w.slice(0, 6).join(' | ')})`);
      }
    });
    await ctx.step('Save changes; cold start offline; the notes are kept (the visit\'s card shows them)', async () => {
      ctx.flow('tap-text', { TEXT: 'Save changes' });
      await d.sleep(2000);
      await coldStart(ctx, { ms: 60_000 });
      await openSpot(ctx, spot.title);
      ctx.flow('scroll-to', { TEXT: 'edited offline by the test bed' });     // the card's notes, under VISITS · 1
      const said = await ctx.waitText(/edited offline by the test bed/, 5_000);
      d.sh('input keyevent 4');
      return `kept: "${said}"`;
    });
    let synced = false;
    await ctx.step('back online → its weather fills in by itself (adapter: expectSynced)', async () => {
      d.logcatClear();
      await d.net('wifi');
      const r = await ctx.sync.expectSynced(spot);
      synced = true;
      return r;
    });
    if (!synced) {
      await ctx.step("diagnosis: does the visit page's own Refresh fill it?", async () => {
        const js = d.logcatJs().split('\n').filter((l) => /ReactNativeJS/.test(l)).slice(-6).join(' / ');
        await openSpot(ctx, spot.title, { visit: true });
        // (T314) what the page says BEFORE the manual Refresh and after it: did the reconnect refresh leave anything the
        // button then fills, or only what no refresh can fill yet (the visit day's own days)?
        await d.sleep(2000);
        const said = () => d.screenText().filter((w) => /gauge|not available|not recorded|not been read|pending|°C|for the time of year|No weather/i.test(w)).slice(0, 8).join(' | ');
        ctx.finding(`before manual Refresh: ${said()}`);
        ctx.flow('tap-text', { TEXT: 'Refresh' });
        await d.sleep(8000);
        ctx.finding(`after manual Refresh: ${said()}`);
        const left = d.screenText().find((w) => /No weather was recorded/.test(w));
        ctx.finding(`spot made offline not filled after reconnect (2 min); manual Refresh ${left ? 'did NOT fill it either' : 'filled it'}${js ? ` — JS log: ${js.slice(0, 400)}` : ''}`);
        if (left) throw new Error('manual Refresh did not fill it either');
        return 'manual Refresh filled it: the reconnect trigger did not fire';
      });
    }
    await ctx.step('the visit after reconnect (its gauges, in "Gauges behind the estimate")', async () => {
      await openSpot(ctx, spot.title, { visit: true });
      ctx.flow('scroll-to', { TEXT: 'Gauges behind the estimate' });
      ctx.flow('tap-text', { TEXT: 'Gauges behind the estimate' });
      await d.sleep(1500);
      // the fold's record line on screen (the scroll stopped at its heading, so the line under it may be below the fold
      // of the screen): the pending line, the day's gauges, the observed line, the flow-only line, or "no gauge"
      const isLine = (n) => shown(n) && n.box.y0 >= 300 && n.box.y1 <= 2170
        && (GAUGE_LINES.includes(n.id) || /^The app cannot show the .* here\. No nearby gauge/.test(n.text)
          || (AT === LAKE && n.text === NO_GAUGE));
      let rec = null;
      for (let i = 0; i < 8 && !rec; i++) {
        rec = (await look(d)).find(isLine) ?? null;
        if (!rec) { d.sh('input swipe 16 1500 16 1000 450'); await d.sleep(500); }   // poll interval: the drag's settle (page gutter)
      }
      if (!rec) throw new Error(`"Gauges behind the estimate" opened with none of its lines (${GAUGE_LINES.join(', ')}, or "no gauge") on screen`);
      // (T314) its gauges filled too, not only its weather: no "not read yet" / "not recorded" line left on the page
      // (the visit day's own flow "can be filled in from the day's record" stays until the day is over: not a refresh's)
      const left = d.screenText().find((w) => /have not been read from their record yet|was not recorded — it can be filled in/.test(w)
                                              && !/from the day's record/.test(w));
      if (left) throw new Error(`the visit's gauges did not fill on reconnect: "${left}"`);
      return `${rec.id || 'no gauge'}: ${rec.text} · ${d.screenText().filter((w) => /°|km\/h|Weather|m³\/s|gauge/i.test(w)).slice(0, 4).join(' · ')}`;
    });
    await ctx.step('clean up: both spots deleted (⋯ → Delete spot)', async () => {
      await openSpot(ctx, spot.title);
      ctx.flow('spot-delete');
      await d.sleep(1500);
      let bareSaid = '';
      if (bareSaved) {
        // Skip was pressed: the spot is deleted when it is listed (its save may have failed after the press)
        ctx.flow('tab', { TAB: 'Spots' });
        const listed = await ctx.until(() => d.screenText().includes(bare.title), { ms: 10_000, soft: true });
        if (listed) {
          await openSpot(ctx, bare.title);
          ctx.flow('spot-delete');
          await d.sleep(1500);
        } else bareSaid = `; "${bare.title}" was not listed (nothing to delete)`;
      }
      await toMap(ctx);
      return `deleted${bareSaid}`;
    });
  },
};
