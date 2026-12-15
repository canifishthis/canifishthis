// (T1421, owner 2026-12-06 "A: Shoot from the phones") THE STORE SET'S RAW SHOTS FROM THE REAL APP. One scene list for both phones; each
// platform's scenario (scenarios/store-shots.mjs on the kept n1_pixel_mapbox, scenarios-ios/store-shots.mjs on the kept n1_iphone_mapbox) hands in
// `h`, the few things that differ (cold start, back to the map, the camera link, a result row's words, where a node is). The captures go to
// <store>/raw-phone/<kind>-<scene>.png with frames.json (store-shots/phone.mjs); `node app/tools/store-shots.mjs --phone` frames them.
// Seeded state: the clock is the phone's (the day's rules and gauge readings are live), the first-run notices are closed by appUp, the saved spot
// is made through the app's own add page at Cultus Lake (GPS set there), the camera by the test-bed link (canifishthis://testbed/camera).
import fs from 'node:fs';
import path from 'node:path';
import { readPng } from './png.mjs';
import { creditsBand, phoneName, RAW_SIZE } from '../../store-shots/phone.mjs';
import { SAVE_SIZE_LINE } from './app-words.mjs';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../..');
export const RAW_DIR = process.env.STORE_PHONE_RAW ?? path.join(REPO, 'docs/app-integration/store/graphics/raw-phone');
/** the saved spot's place (T1567, owner 2026-12-14 "lower mainland is cheesey", then "the where did i park needs a more zooemd out
 *  better location"): the Stamp River at Stamp Falls park (Vancouver Island), on the river's line (a part's midpoint in bundle.sqlite
 *  part_geo), its parking picked east of it on the park's land. A Cowichan Lake spot filled the frame with lake. */
export const SPOT_AT = { lon: -124.91696, lat: 49.33149 };
export const SPOT_TITLE = 'Stamp Falls';
export const SPOT_WATER = 'Stamp River';

/** (T1567) the printed credit words are DRAWN in the picture: since T1497 they are bare words with a paper halo, no card (the 1-px
 * border this used to look for is gone). Inside the row's box, >= 30 % of the sample columns hold an ink pixel (the letters) AND
 * >= 30 % hold a light one (the halo): a sheet or the keyboard over the row has no ink there, a dark map has no light, so neither passes */
export function wordsDrawn(img, b) {
  const x0 = Math.round(b.x0), x1 = Math.round(b.x1), y0 = Math.max(0, Math.round(b.y0)), y1 = Math.min(img.h, Math.round(b.y1));
  if (x1 <= x0 || y1 - y0 < 4 || y0 >= img.h) return false;
  const sum = (x, y) => { const i = (y * img.w + x) * img.ch; return img.px[i] + img.px[i + 1] + img.px[i + 2]; };
  let ink = 0, light = 0, n = 0;
  for (let x = x0; x < Math.min(x1, img.w); x += 2) {
    n++;
    let k = false, l = false;
    for (let y = y0; y < y1 && !(k && l); y++) { const v = sum(x, y); if (v < 270) k = true; if (v >= 600) l = true; }
    if (k) ink++; if (l) light++;
  }
  return n > 0 && ink / n >= 0.3 && light / n >= 0.3;
}

/**
 * (as the web set's `band`) NO MAP FRAME MAY SHOW THE OUT-OF-COVERAGE BAND: south of the border the base map is a flat dark grey-green, which ends the frame
 * with a blank slab. Rows of the map area (from `top` to `bottom`, px) whose sampled pixels are that grey; 40+ rows in a row is a band. Returns [y0, y1] or null.
 */
export function greyBand(img, top, bottom) {
  const x0 = Math.round(img.w * 0.05), x1 = Math.round(img.w * 0.7), n = 24;
  const grey = (r, g, b) => { const hi = Math.max(r, g, b), lo = Math.min(r, g, b), lum = (r + g + b) / 3; return hi - lo <= 34 && lum >= 112 && lum <= 152 && g >= r - 2; };
  let run = 0;
  for (let y = Math.max(0, Math.round(top)); y < Math.min(img.h, Math.round(bottom)); y++) {
    let m = 0;
    for (let i = 0; i < n; i++) { const x = x0 + Math.floor(i * (x1 - x0) / n), o = (y * img.w + x) * img.ch; if (grey(img.px[o], img.px[o + 1], img.px[o + 2])) m++; }
    run = m >= n * 0.55 ? run + 1 : 0;
    if (run >= 40) return [y - run + 1, y];
  }
  return null;
}

/** a scene's map-ness, said by the scene itself: true = a map frame (the Mapbox logo and the printed credit line must be on the screen, drawn, with no grey slab above them);
 * false = a page with no map (a credit card showing there is an error: the scene is not what it says); 'covered' = the map is up but a sheet covers its foot (06 search, owner 2026-12-07 "Keep as is") */
export const MAP_KINDS = [true, false, 'covered'];
/** forget a scene's old capture before it runs: a scene that fails must not leave its last good picture and entry for --phone to frame */
export function forget(h, scene) {
  fs.rmSync(path.join(RAW_DIR, phoneName(h.kind, scene)), { force: true });
  const f = path.join(RAW_DIR, 'frames.json');
  if (!fs.existsSync(f)) return;
  const all = JSON.parse(fs.readFileSync(f, 'utf8'));
  delete all[phoneName(h.kind, scene).replace(/\.png$/, '')];
  fs.writeFileSync(f, JSON.stringify(all, null, 2) + '\n');
}

/** one capture: the picture into raw-phone, and where the map's Mapbox logo and printed credit row are (null: no credits on this screen, by the scene's own word) */
export async function capture(h, scene, { map }) {
  if (!MAP_KINDS.includes(map)) throw new Error(`${scene}: say whether it is a map frame (map: true, false or 'covered'), not ${JSON.stringify(map)}`);
  fs.mkdirSync(RAW_DIR, { recursive: true });
  const file = path.join(RAW_DIR, phoneName(h.kind, scene));
  // (T1567) since T1497 the credit words fold into an "i" 5 s after the map opens (CREDITS_FOLD_MS) and every scene waits longer
  // than that: a map frame presses the "i" first, then reads the row and takes the picture inside those 5 s
  if (map === true) await h.unfoldCredits?.();
  let band = await h.creditsBox();
  h.d.screenshot(file);
  const img = readPng(file), [W, H] = RAW_SIZE[h.kind];
  if (img.w !== W || img.h !== H) throw new Error(`${scene}: the ${h.kind} capture is ${img.w}x${img.h}, the store set needs ${W}x${H}`);
  // the node is in the screen reader's tree even when a sheet or the keyboard covers it: the words must be DRAWN in the picture
  if (band && !wordsDrawn(img, band)) band = null;
  let credits = null;
  if (map === true) {
    if (!band) throw new Error(`${scene}: a map frame, but the printed credit line (map-credits-line) is not on the screen`);
    // the row = the printed credit line + the SDK's logo row under it (about 0.106 of the width tall in every layout seen: 115 px of 1080)
    credits = creditsBand([{ y0: band.y0, y1: band.y1 + 0.106 * W }], H, 10);
    const slab = greyBand(img, H * 0.15, band.y1 + 0.2 * W);
    if (slab) throw new Error(`${scene}: the map shows the grey out-of-coverage band (rows ${slab.join('-')}): move the camera north`);
  } else if (band) throw new Error(`${scene}: said to have ${map === false ? 'no map' : 'its map foot covered'}, but the printed credit line is drawn on the screen: the scene is not what it says`);
  return capture.write(h, scene, credits, W, H, file);
}
capture.write = (h, scene, credits, W, H, file) => {
  const f = path.join(RAW_DIR, 'frames.json');
  const all = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  all[phoneName(h.kind, scene).replace(/\.png$/, '')] = { w: W, h: H, credits };
  fs.writeFileSync(f, JSON.stringify(all, null, 2) + '\n');
  return { file, credits };
};

const wait = (h, ms) => h.d.sleep(ms);
/** the Map base (not Satellite): the kept devices remember the last base; the store set is the rules map */
async function streets(h) { await ground(h, 'map'); }
/** (T1567) the map's base by its option id: 'map' or 'satellite' */
async function ground(h, k) {
  h.flow('tap-text', { TEXT: 'Choose layers.*' }); await wait(h, 1200);
  // literal ids, so testbed-static.test.ts and store-shots/hooks.test.ts find each in the app source
  const option = { satellite: { ID: 'option-ground\\.satellite' }, map: { ID: 'option-ground\\.map' } }[k];
  h.flow('tap-id', option); await wait(h, 800);
  h.flow('tap-text', { TEXT: 'Done' }); await wait(h, 1500);
}
/** (T1567) the Vedder at Vedder Crossing, close enough for the satellite picture to read as a river */
// (T1567, owner 2026-12-14: Skeena, Nass or Vancouver Island, not the Lower Mainland) the cameras
const TERRACE_CLOSE = { lon: -128.585, lat: 54.512, zoom: 12.6 };   // the Skeena at Terrace, Ferry Island: the satellite frame
const SKEENA = { lon: -128.55, lat: 54.6, zoom: 8.6 };              // the Skeena valley round Terrace: the rules map, salmon, search
const SKEENA_SPLIT = { lon: -128.75, lat: 54.45, zoom: 9.2 };       // the lower Skeena: its sections
const SOUTH_ISLAND = { lon: -123.85, lat: 48.82, zoom: 8.6 };       // south Vancouver Island: the Change map

/** the saved spot, made once through the add page (with its parking) when the Spots list does not have it */
async function ensureSpot(h) {
  if (h.d.screenText().some((w) => w === SPOT_TITLE)) return;
  await h.addSpot(SPOT_TITLE); await wait(h, 3000); h.flow('tab', { TAB: 'Spots' }); await wait(h, 2500);
}
/** scene name -> what it does; each ends in `capture` */
export const SCENES = {
  '01-map': async (h) => { await h.toMap(); await streets(h); await h.camera(SKEENA); await wait(h, 10000); return capture(h, '01-map', { map: true }); },
  // (T1567) search: the set's one Lower Mainland frame (owner: "diverse", the headline northern)
  '06-search': async (h) => { await h.toMap(); await h.camera(SKEENA); await wait(h, 6000);
    h.flow('search', { Q: 'Vedder' }); await wait(h, 4000); h.flow('hide-keyboard'); await wait(h, 1500); return capture(h, '06-search', { map: 'covered' }); },
  '18-regs-trout': async (h) => { await h.openWater('Cowichan River', 'regs'); await wait(h, 4000);
    h.flow('tap-text', { TEXT: 'Keep' }); await wait(h, 2500);
    h.flow('scroll-to', { TEXT: 'Species and limits' }); h.flow('nudge-up'); await wait(h, 1500); return capture(h, '18-regs-trout', { map: false }); },
  // 21 Conditions: a river's chart with the forecast, and the Conditions map (the day tiles at its foot)
  '11-cond-chart': async (h) => { await h.openWater('Cowichan River', 'conditions'); await wait(h, 9000);
    h.flow('scroll-to-id', { ID: 'chart-legend' }); h.flow('nudge-down'); await wait(h, 2000); return capture(h, '11-cond-chart', { map: false }); },
  '12-cond-change': async (h) => { await h.toMap(); h.flow('tab', { TAB: 'Conditions' }); await wait(h, 3000);
    await h.camera(SOUTH_ISLAND); await wait(h, 6000);   // the map's chips: Flow | Level | Temp | Change
    // (T1567) iOS labels the chip with its whole sentence ("Change: how the flow moves..."), Android with the word
    h.flow('tap-text', { TEXT: 'Change(: .*)?' }); await wait(h, 7000); return capture(h, '12-cond-change', { map: true }); },
  // 16 a river split into sections: the map framed on it, then one section's rules
  '14-split-map': async (h) => { await h.openWater('Skeena River', 'regs'); await wait(h, 3000); await h.closeWater();
    await h.camera(SKEENA_SPLIT); await wait(h, 9000); return capture(h, '14-split-map', { map: true }); },
  // (T1567, owner 2026-12-14 "An open section") the first section, stepping up the river, that is not closed all year
  '15-split-rules': async (h) => {
    for (let steps = 0; steps <= 4; steps++) {
      await h.openWater('Skeena River', 'map'); await wait(h, 6000);
      for (let i = 0; i < steps; i++) { h.flow('tap-id', { ID: 'water-map-step-up' }); await wait(h, 2500); }
      h.flow('tap-id', { ID: 'water-map-regs' }); await wait(h, 4000);
      h.flow('scroll-to-id', { ID: 'keep-strip' }); await wait(h, 1500);
      if (!h.d.screenText().some((w) => /^Closed all year$/.test(w))) return capture(h, '15-split-rules', { map: false });
      await h.closeWater();
    }
    throw new Error('15-split-rules: every Skeena section tried (5) is closed all year');
  },
  // 22 salmon: the map in Salmon mode, and the Facts tab (the runs)
  '04-salmon': async (h) => { await h.toMap(); h.flow('tap-id', { ID: 'regs-paint-salmon' }); await h.camera(SKEENA); await wait(h, 9000); return capture(h, '04-salmon', { map: true }); },
  '05-runs': async (h) => { await h.toMap(); h.flow('tab', { TAB: 'Facts' }); await wait(h, 5000); return capture(h, '05-runs', { map: true }); },
  // 23 offline: a saved spot (made through the add page at Cultus Lake, 4 stars) and the Help page
  '07-saved-spot': async (h) => { await h.toMap(); h.flow('tab', { TAB: 'Spots' }); await wait(h, 2500);
    await ensureSpot(h); h.flow('tap-text', { TEXT: `^${SPOT_TITLE}$` }); await wait(h, 7000); return capture(h, '07-saved-spot', { map: false }); },
  // (T1567, owner 2026-12-14 "a spot with a parking location (shown on map then the spot info (with next few days) on bottom") the spot's Map
  '07-spot-map': async (h) => { await h.toMap(); h.flow('tab', { TAB: 'Spots' }); await wait(h, 2500);
    await ensureSpot(h); h.flow('tap-text', { TEXT: `^${SPOT_TITLE}$` }); await wait(h, 5000);
    h.flow('tap-id', { ID: 'spot-map' }); await wait(h, 5000);
    // (T1567) the camera north of the spot: the frame's crop is the map's lower part, the spot in its middle
    h.flow('tap-id', { ID: 'regs-paint-standard' }); await h.camera({ ...SPOT_AT, lat: SPOT_AT.lat + 0.0055, zoom: 13.6 }); await wait(h, 8000); return capture(h, '07-spot-map', { map: true }); },
  '20-help': async (h) => { await h.toMap(); h.flow('tab', { TAB: 'More' }); await wait(h, 2000);
    h.flow('scroll-to', { TEXT: 'Help' }); h.flow('tap-text', { TEXT: 'Help' }); await wait(h, 3000);
    // (T1567) scroll-to stops with the heading at the screen's foot: three nudges bring the section up to the middle
    h.flow('scroll-to', { TEXT: '.*Offline and updates.*' }); for (let i = 0; i < 3; i++) h.flow('nudge-up'); await wait(h, 1500);
    return capture(h, '20-help', { map: false }); },
  // (T1567, owner 2026-12-14 "Satellite + offline save") the satellite map on the Vedder, then its save window downloading
  '24-satellite': async (h) => { await h.toMap(); h.flow('tap-id', { ID: 'regs-paint-standard' }); await ground(h, 'satellite'); await h.camera(TERRACE_CLOSE); await wait(h, 12000);
    return capture(h, '24-satellite', { map: true }); },
  '25-offline-save': async (h) => {
    // (T1567) an earlier run's save removed first: with one held, the window says "the old part is removed" and shows no size line
    await h.clearSaves?.();
    await h.toMap(); await ground(h, 'satellite');                                // as corridor-save: Satellite on before the river
    // the Skeena: a big save (about 270 MB), so the bar is seen part-way; the Vedder's window gave no size line on 052509e51 (rc.3 chat 12-14)
    await h.openWater('Skeena River', 'map'); await wait(h, 6000);
    h.flow('tap-id', { ID: 'satellite-home-rail' }); await wait(h, 1500);
    h.flow('tap-id', { ID: 'satellite-block-main' });
    // Download stays greyed until the window has worked out the size (corridor-save waits the same way, up to 60 s)
    const end = Date.now() + 60_000;
    while (!h.d.screenText().some((w) => SAVE_SIZE_LINE.test(w))) {
      if (Date.now() > end) {
        h.d.screenshot(path.join(RAW_DIR, '_debug-25-window.png'));
        throw new Error(`25-offline-save: the save window never showed its size line, so Download stayed greyed (saw: ${h.d.screenText().join(' | ').slice(0, 600)})`);
      }
      await wait(h, 2000);
    }
    h.flow('tap-id', { ID: 'option-standard' }); await wait(h, 8000);             // Standard; the two pictures, live from Mapbox
    h.d.link('hsdpa', 'none');                                                   // slowed: the bar is seen part-way
    try {
      // about half of the Skeena's 45 MB on the slowed link. (T1567) A phone that cannot slow its link (the iPhone simulator: the
      // Mac's full speed saved it before a picture could follow the press) shows the finished save instead (h.waitSaved)
      h.flow('tap-id', { ID: 'corridor-save-download' });
      if (h.waitSaved) await h.waitSaved(); else await wait(h, 14000);
      // the window's map is a map: its credit words are printed, unfolded like every map frame
      return await capture(h, '25-offline-save', { map: true });
    } finally { h.d.link('full', 'none'); await h.closeWater().catch(() => {}); await h.toMap(); await streets(h); }
  },
};
// every scene forgets its old capture first (a failed scene leaves a hole, never last run's picture)
for (const [name, fn] of Object.entries(SCENES)) SCENES[name] = async (h) => { forget(h, name); return fn(h); };
