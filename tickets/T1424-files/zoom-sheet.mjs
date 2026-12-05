#!/usr/bin/env node
// T1424 part 2 — the one picture sheet of zoom-proposal.md, from the pictures zoom-shots.mjs took.
//
//   node tickets/T1424-files/zoom-sheet.mjs <shotsDir>      writes zoom-proposal.png beside this file
//
// Reads zoom-marks.json (zoom-shots.mjs) and zoom-water-fit.json (zoom-water-fit.py) beside this file. One portrait sheet,
// 850 css px wide (drawn at 2x): rows Today, A, B, C, D, each at zoom 4, 6, 8 and 9 (a cut of the phone's map at its
// real size, 1 css px = 1 phone px), then one row of what every option shares (close at zoom 12; a water's own map).
// "Real app" is the picture as the app drew it; "MOCKUP" is the same camera with the app's own spot layer given other
// marks. The widths in the column heads are computed here (Web Mercator, 512 px tiles, at the camera's latitude).
import fs from 'node:fs'; import path from 'node:path';
import { open } from '../../app/tools/regs-web/cdp.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const SHOTS = path.resolve(process.argv[2] || 'zoom-shots-out');
const marks = JSON.parse(fs.readFileSync(path.join(HERE, 'zoom-marks.json'), 'utf8'));
const fit = JSON.parse(fs.readFileSync(path.join(HERE, 'zoom-water-fit.json'), 'utf8'));
const PHONE = marks.viewport.width, CENTERS = marks.centers;
/** What a 390 px phone shows across at zoom z, km. */
const acrossKm = (z) => (40075016.686 * Math.cos((CENTERS[z][1] * Math.PI) / 180) / (512 * 2 ** z)) * PHONE / 1000;
const km = (z) => { const k = acrossKm(z); return k >= 20 ? Math.round(k / 10) * 10 : Math.round(k); };

const CW = 195, CH = 240;   // a cell, css px: a cut of the phone's map at 1:1
/** Where each column's cut is centred on the phone's screen (css px), chosen to hold the spots (zoom-marks.json x, y). */
const CUT = { 4: [205, 480], 6: [222, 375], 8: [207, 360], 9: [200, 340] };
const COLS = [[4, 'Zoom 4: fully zoomed out'], [6, 'Zoom 6: south-west B.C.'], [8, 'Zoom 8: the Fraser Valley'], [9, 'Zoom 9: the Vedder River']];
const ROWS = [
  { id: 'Today', title: '', parts: ['Pins at every zoom.', 'Far out, spots that are close together join into one box with a number.', 'The ring marks the spot from "Show on map".'],
    cells: { 4: 'real', 6: 'real', 8: 'real', 9: 'real' } },
  { id: 'A', rec: true, title: 'From zoom 9, the spot you chose last stays',
    parts: ['Pins show from zoom 9.', 'Further out: no pins. Only the spot you chose last stays, with its ring. Its parking P is not shown.'],
    cells: { 4: 'sel', 6: 'sel', 8: 'sel', 9: 'real' } },
  { id: 'B', title: 'From zoom 9, a number further out',
    parts: ['Pins show from zoom 9.', 'Further out: one box for each area, with the number of spots. A tap zooms in to zoom 9 (or to where the box splits).', 'The box with the spot you chose last has a ring. (The boxes are computed by zoom-shots.mjs.)'],
    cells: { 4: 'area', 6: 'area', 8: 'area', 9: 'real' } },
  { id: 'C', title: 'From zoom 8, the spot you chose last stays',
    parts: ['Pins show from zoom 8.', 'Further out: no pins. Only the spot you chose last stays, with its ring. Its parking P is not shown.'],
    cells: { 4: 'sel', 6: 'sel', 8: 'real', 9: 'real' } },
  { id: 'D', title: 'From zoom 9, all hide',
    parts: ['Pins show from zoom 9.', 'Further out: no pins at all.'],
    cells: { 4: 'none', 6: 'none', 8: 'none', 9: 'real' } },
];

const ink = '#15181C', card = '#FFFFFF', line = '#E5E6E1', accent = '#5F26E0';   // themes/light.json color.ui.*
const shotFile = (name) => { const f = path.join(SHOTS, `${name}.png`); if (!fs.existsSync(f)) throw new Error(`zoom-sheet: no ${f}: run zoom-shots.mjs first`); return f; };
/** A cut of a phone picture: window (x, y, w, h) in css px of the 390-wide screen, drawn `scale` times. */
const cut = (name, [x, y, w, h], scale, tag) => `<div class="cell" style="width:${w * scale}px;height:${h * scale}px">
  <div class="pic" style="background-image:url('file://${shotFile(name)}');background-size:${PHONE * scale}px auto;background-position:-${x * scale}px -${y * scale}px"></div>
  <div class="tag ${tag === 'MOCKUP' ? 'mock' : 'real'}">${tag}</div></div>`;
const colCut = (z, kind, today) => cut(`${kind}-z${z}`, [CUT[z][0] - CW / 2, CUT[z][1] - CH / 2, CW, CH], 1,
  kind === 'real' ? (today ? 'Real app' : 'Real app (same as today)') : 'MOCKUP');
const row = (o) => `<div class="row${o.rec ? ' rec' : ''}">
  <div class="head">${o.id === 'Today' ? 'Today' : `${o.id}${o.rec ? ' (Recommended)' : ''}: ${o.title}`}</div>
  <ul>${o.parts.map((p) => `<li>${p}</li>`).join('')}</ul>
  <div class="cells">${COLS.map(([z]) => colCut(z, o.cells[z], o.id === 'Today')).join('')}</div></div>`;
const wm = marks.waterMap, pct = (n) => `${(100 * n / fit.waters).toFixed(1)}%`;
const SHARED_W = 395;
const shared = `<div class="row shared"><div class="head">The same in every option</div>
  <div class="pair">
   <div><div class="cap">Close, zoom 12: every pin and its name, as today.</div>
     ${cut('real-z12', [0, 270, PHONE, 290], SHARED_W / PHONE, 'Real app (same as today)')}</div>
   <div><div class="cap">A water's own map: that water's spots always show. Here ${wm.name} opens at zoom ${Math.floor(wm.zoom)}; the West Arm spot hides.</div>
     ${cut('water-own', [0, wm.top, PHONE, wm.height], SHARED_W / PHONE, 'MOCKUP')}</div>
  </div>
  <p class="foot">${fit.below['9'].toLocaleString('en-CA')} of ${fit.waters.toLocaleString('en-CA')} waters (${pct(fit.below['9'])}) open their own map further out than zoom 9;
  ${fit.below['8'].toLocaleString('en-CA')} (${pct(fit.below['8'])}) further out than zoom 8 (zoom-water-fit.py, release ${fit.release}).</p></div>`;
const page = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  body { margin: 0; background: #F4F4F1; color: ${ink}; font: 20px/1.3 -apple-system, "Helvetica Neue", Arial, sans-serif; }
  .sheet { width: 850px; box-sizing: border-box; padding: 16px 12px; }
  h1 { font-size: 28px; line-height: 1.2; margin: 0 0 6px; } .sub { font-size: 18px; margin: 0 0 12px; }
  .heads, .cells { display: grid; grid-template-columns: repeat(4, ${CW}px); gap: 10px; }
  .heads { padding: 0 12px 6px; } .heads div { font-weight: 700; font-size: 17px; line-height: 1.25; }
  .row { margin-bottom: 14px; padding: 10px 12px 12px; background: ${card}; border: 2px solid ${ink}; box-shadow: 4px 4px 0 ${ink}; }
  .row.rec { border-color: ${accent}; box-shadow: 4px 4px 0 ${accent}; }
  .head { font-size: 26px; font-weight: 800; } .rec .head { color: ${accent}; }
  ul { margin: 4px 0 8px; padding-left: 22px; } li { margin-bottom: 2px; }
  .cell { position: relative; border: 1px solid ${line}; overflow: hidden; }
  .pic { position: absolute; inset: 0; background-repeat: no-repeat; }
  .tag { position: absolute; left: 0; top: 0; padding: 2px 5px; font-size: 13px; font-weight: 800; white-space: nowrap; }
  .tag.real { background: ${card}; color: ${ink}; border: 2px solid ${ink}; }
  .tag.mock { background: ${accent}; color: ${card}; border: 2px solid ${accent}; }
  .pair { display: grid; grid-template-columns: repeat(2, ${SHARED_W}px); gap: 10px; margin-top: 6px; }
  .cap { font-size: 19px; font-weight: 600; min-height: 75px; margin-bottom: 4px; } .foot { margin: 8px 0 0; font-size: 18px; }
</style></head><body><div class="sheet">
  <h1>T1424: from which zoom should your spot pins show?</h1>
  <p class="sub">Web app (MapLibre), a 390 px phone, light; each cell is part of the phone's map at its real size. 21 saved spots.
  "The spot you chose last" is the spot you last opened, showed on the map, or saved (in A, B and C, a new rule).
  <b>MOCKUP</b> = the app's own pin pictures, given other marks. "Show on map" (in the Spots list or on a spot's page)
  always zooms in to the spot (zoom ${marks.afterShow}). Search does not look up saved spots: after a Search the map can stop
  further out than the zoom where pins show. The phone (Mapbox) follows your pick.</p>
  <div class="heads">${COLS.map(([z, h]) => `<div>${h}<br>(a phone shows about ${km(z)} km across)</div>`).join('')}</div>
  ${ROWS.map(row).join('')}
  ${shared}</div></body></html>`;

const html = path.join(SHOTS, 'zoom-proposal.html');
fs.writeFileSync(html, page);
const b = await open(`file://${html}`, { width: 850, height: 1200, dpr: 2 });
try {
  await new Promise((r) => setTimeout(r, 1500));
  const box = await b.evaluate(`(() => { const r = document.querySelector('.sheet').getBoundingClientRect(); return [Math.ceil(r.width), Math.ceil(r.height)]; })()`);
  const { data } = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: box[0], height: box[1], scale: 1 } });
  fs.writeFileSync(path.join(HERE, 'zoom-proposal.png'), Buffer.from(data, 'base64'));
  console.log(`zoom-sheet: zoom-proposal.png ${box[0]}x${box[1]} css px at 2x`);
} finally { await b.close(); }
console.log('zoom-sheet: across, km:', Object.keys(CENTERS).map((z) => `z${z} ${acrossKm(Number(z)).toFixed(1)}`).join(', '));
