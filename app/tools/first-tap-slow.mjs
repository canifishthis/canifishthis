// T1266: how long a FIRST tap takes to open its water card on a throttled line (Chrome over CDP; no npm deps).
//   node app/tools/first-tap-slow.mjs --url http://127.0.0.1:8801/ [--profile slow4g|wifi] [--max-s 6] [--block '*salmon-*']
// Serve an export first (tickets/T1266: expo export with EXPO_PUBLIC_DATA_BASE=<tile server>, web-shell.mjs, a static
// server). The harness closes any notice sheet over the map (a tap on it is the sheet's, not the map's), waits 3 s, taps
// an unnamed stream ONCE, and polls for the water card (`water-frame`); it prints the s from the tap to the card and the
// files the tap fetched. With --max-s it exits 1 when the card is later than that (a pin for a run on a throttled line).
import { open } from './regs-web/cdp.mjs';
import { project, TARGETS } from './map-tap.mjs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg('--url', 'http://127.0.0.1:8801/'), PROFILE = arg('--profile', 'slow4g'), MAX = Number(arg('--max-s', '0')), BLOCK = arg('--block', '');
const SEEN = `try{localStorage.setItem('canifishthis.firstRun.v1','disclaimer-1');localStorage.setItem('canifishthis.walkthrough.v1','walkthrough-7');localStorage.setItem('canifishthis.inseasonSeen.v1','["*"]');}catch(e){}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await open(URL_, { width: 390, height: 844, dpr: 2, network: true, init: SEEN, setup: async (send) => {
  await send('Network.enable', {});
  if (BLOCK) await send('Network.setBlockedURLs', { urls: BLOCK.split(',') });
  if (PROFILE === 'slow4g') {
    await send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 0.75e6 / 8 });
    await send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
} });
const ev = (e) => b.evaluate(e).catch(() => null);
const press = (l) => ev(`(()=>{const e=[...document.querySelectorAll('[aria-label]')].find(e=>e.getAttribute('aria-label')===${JSON.stringify(l)}&&e.getBoundingClientRect().width>0);if(e){e.click();return 1}return 0})()`);
for (let i = 0; i < 600 && !(await ev(`!!document.querySelector('[data-testid="map-day"]')`)); i++) await sleep(200);
const at = async () => project((e) => b.evaluate(e), TARGETS.unnamed);
const onCanvas = async () => { const p = await at(); return ev(`document.elementFromPoint(${p.x},${p.y})===document.querySelector('canvas.maplibregl-canvas')`); };
for (let i = 0; i < 120; i++) { for (const l of ['I understand', 'Done', 'Skip']) await press(l); await sleep(500); if (i > 2 && await onCanvas()) break; }
await sleep(Number(arg('--wait-ms', '3000')));
const p = await at(), n0 = b.requests.length, t0 = Date.now();
for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
let card = null;
while (Date.now() - t0 < 60000) { if (await ev(`!!document.querySelector('[data-testid="water-frame"]')`)) { card = (Date.now() - t0) / 1000; break; } await sleep(100); }
console.log(`first tap -> water card: ${card === null ? 'never (60 s)' : card.toFixed(1) + ' s'}  [${PROFILE}${BLOCK ? ', blocked ' + BLOCK : ''}]`);
for (const r of b.requests.slice(n0)) if (!/pmtiles|crash|fonts/.test(r.url))
  console.log(`  +${((r.at - t0) / 1000).toFixed(1)} -> ${r.doneAt ? '+' + ((r.doneAt - t0) / 1000).toFixed(1) : 'open'} ${r.bytes ?? ''} ${r.url.replace(/^https?:\/\/[^/]+/, '').slice(0, 70)}`);
await b.close();
process.exit(MAX && (card === null || card > MAX) ? 1 : 0);
