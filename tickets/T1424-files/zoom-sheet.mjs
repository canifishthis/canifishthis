#!/usr/bin/env node
// T1424 part 2 — the two picture sheets of zoom-proposal.md, from the pictures zoom-shots.mjs took.
//
//   node tickets/T1424-files/zoom-sheet.mjs <shotsDir>      writes zoom-proposal.png and zoom-proposal-2.png beside this file
//
// Each cell is a phone screen (390 css px wide), cut to the map between the day chip and the fish switch. "Real app" is
// the picture as the app drew it; "MOCKUP" is the same camera with the app's own spot layer given other marks.
// The widths in the column heads are computed here (Web Mercator, 512 px tiles, at the camera's latitude).
import fs from 'node:fs'; import path from 'node:path';
import { open } from '../../app/tools/regs-web/cdp.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const SHOTS = path.resolve(process.argv[2] || 'zoom-shots-out');
const marks = JSON.parse(fs.readFileSync(path.join(SHOTS, 'marks.json'), 'utf8'));
const W = marks.viewport.width, CENTERS = marks.centers;
/** The map's width on the ground, km, at zoom z and its camera's latitude: what a 390 px phone shows across. */
export const acrossKm = (z) => (40075016.686 * Math.cos((CENTERS[z][1] * Math.PI) / 180) / (512 * 2 ** z)) * W / 1000;
const km = (z) => { const k = acrossKm(z); return k >= 20 ? Math.round(k / 10) * 10 : Math.round(k); };

const COLS = [[6, 'Far out: the province'], [9, 'The valley'], [12, 'Close']];
// each row: the letter, its title, its three parts, and the picture at each zoom (real-*, or a mockup)
const TODAY = { id: 'Today', title: 'Today', parts: ['Pins at every zoom.', 'Far out, spots that are close join into one box with a number.', 'Your selected spot has a ring.'], cells: { 6: 'real', 9: 'real', 12: 'real' } };
const A = { id: 'A', rec: true, title: 'Pins from zoom 9', parts: ['Pins show from zoom 9.', 'Further out: no pins.', 'Your selected spot stays, at every zoom.'], cells: { 6: 'sel', 9: 'real', 12: 'real' } };
const B = { id: 'B', title: 'Pins from zoom 9, a number further out', parts: ['Pins show from zoom 9.', 'Further out: one box for each area, with the number of spots.', 'The box with your selected spot has a ring.'], cells: { 6: 'area', 9: 'real', 12: 'real' } };
const C = { id: 'C', title: 'Pins from zoom 10', parts: ['Pins show from zoom 10.', 'Further out: no pins.', 'Your selected spot stays, at every zoom.'], cells: { 6: 'sel', 9: 'sel', 12: 'real' } };
const D = { id: 'D', title: 'Pins from zoom 9, no exception', parts: ['Pins show from zoom 9.', 'Further out: no pins.', 'Your selected spot hides too.'], cells: { 6: 'none', 9: 'real', 12: 'real' } };

const TOP = 115, CUT = 585;   // css px: from under the day chip to above the fish switch
const ink = '#15181C', card = '#FFFFFF', line = '#E5E6E1', accent = '#5F26E0';   // themes/light.json color.ui.*
const cell = (z, kind) => {
  const real = kind === 'real';
  const f = path.join(SHOTS, `${kind}-z${z}.png`);
  if (!fs.existsSync(f)) throw new Error(`zoom-sheet: no ${f}: run zoom-shots.mjs first`);
  return `<div class="cell"><div class="pic" style="background-image:url('file://${f}');background-position:0 -${TOP}px"></div>
    <div class="tag ${real ? 'real' : 'mock'}">${real ? 'Real app' : 'MOCKUP'}</div></div>`;
};
const row = (o) => `<div class="row${o.rec ? ' rec' : ''}"><div class="label"><div class="opt">${o.id === 'Today' ? 'Today' : `${o.id}${o.rec ? ' <span class="r">(Recommended)</span>' : ''}`}</div>
  ${o.id === 'Today' ? '' : `<div class="t">${o.title}</div>`}<ul>${o.parts.map((p) => `<li>${p}</li>`).join('')}</ul></div>
  ${COLS.map(([z]) => cell(z, o.cells[z])).join('')}</div>`;
const page = (rows, n) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  body { margin: 0; background: #F4F4F1; color: ${ink}; font: 18px/1.35 -apple-system, "Helvetica Neue", Arial, sans-serif; }
  .sheet { padding: 22px; width: max-content; }
  h1 { font-size: 26px; margin: 0 0 4px; } .sub { font-size: 17px; margin: 0 0 16px; max-width: 1500px; }
  .heads, .row { display: grid; grid-template-columns: 300px repeat(3, ${W}px); gap: 14px; }
  .heads div { font-weight: 700; font-size: 19px; padding: 4px 0 8px; }
  .row { margin-bottom: 18px; padding: 12px; background: ${card}; border: 2px solid ${ink}; box-shadow: 4px 4px 0 ${ink}; }
  .row.rec { border-color: ${accent}; box-shadow: 4px 4px 0 ${accent}; }
  .opt { font-size: 30px; font-weight: 800; } .r { font-size: 20px; color: ${accent}; }
  .t { font-size: 20px; font-weight: 700; margin: 4px 0 6px; } ul { margin: 6px 0 0; padding-left: 20px; } li { margin-bottom: 6px; }
  .cell { position: relative; width: ${W}px; height: ${CUT}px; border: 1px solid ${line}; overflow: hidden; }
  .pic { width: ${W}px; height: ${CUT}px; background-size: ${W}px auto; background-repeat: no-repeat; }
  .tag { position: absolute; left: 0; bottom: 0; padding: 4px 10px; font-size: 16px; font-weight: 800; letter-spacing: .5px; }
  .tag.real { background: ${card}; color: ${ink}; border: 2px solid ${ink}; }
  .tag.mock { background: ${accent}; color: ${card}; border: 2px solid ${accent}; }
</style></head><body><div class="sheet">
  <h1>T1424: from which zoom should your spot pins show? (${n} of 2)</h1>
  <p class="sub">Web app (MapLibre), phone 390 px, light. Your phone (Mapbox) follows your pick. 15 saved spots; the selected spot is
  "Bridge pool" on the Vedder River (opened with "Show on map"). <b>MOCKUP</b> = the app's own pin pictures, placed by hand to show the option.
  Search, the Spots list and "Show on map" always zoom in to the spot, so a hidden pin is never lost.</p>
  <div class="heads"><div></div>${COLS.map(([z, h]) => `<div>${h}<br>zoom ${z}, about ${km(z)} km across</div>`).join('')}</div>
  ${rows.map(row).join('')}</div></body></html>`;

for (const [name, rows, n] of [['zoom-proposal', [TODAY, A, B], 1], ['zoom-proposal-2', [TODAY, C, D], 2]]) {
  const html = path.join(SHOTS, `${name}.html`);
  fs.writeFileSync(html, page(rows, n));
  const b = await open(`file://${html}`, { width: 1600, height: 1000, dpr: 1 });
  try {
    await new Promise((r) => setTimeout(r, 1500));
    const box = await b.evaluate(`(() => { const r = document.querySelector('.sheet').getBoundingClientRect(); return [Math.ceil(r.width), Math.ceil(r.height)]; })()`);
    const { data } = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: box[0], height: box[1], scale: 1 } });
    fs.writeFileSync(path.join(HERE, `${name}.png`), Buffer.from(data, 'base64'));
    console.log(`zoom-sheet: ${name}.png ${box[0]}x${box[1]}`);
  } finally { await b.close(); }
}
console.log('zoom-sheet: across, km:', [6, 8, 9, 10, 12].map((z) => `z${z} ${acrossKm(z).toFixed(1)}`).join(', '));
