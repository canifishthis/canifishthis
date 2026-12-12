#!/usr/bin/env node
// (0.12.1 lane A: T1485, T1486, T1487, T1499, the B.C. SYNOPSIS badge) pictures of the real web app at 360 and 1280 wide, headless Chrome.
// The app is the running Expo web server (APP_URL, default http://localhost:39218).
//   node tools/small-0121-a-shots.mjs <outDir> <prefix>      e.g. before / after
import fs from 'node:fs'; import path from 'node:path';
import { open } from './regs-web/cdp.mjs';

const APP = process.env.APP_URL || 'http://localhost:39218';
const [outDir, prefix = 'shot'] = process.argv.slice(2);
if (!outDir) { console.error('usage: small-0121-a-shots.mjs <outDir> <prefix>'); process.exit(2); }
fs.mkdirSync(outDir, { recursive: true });
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f, re) => re.exec(fs.readFileSync(path.join(ROOT, f), 'utf8'))?.[1];
const SEEN = (tour) => `try { localStorage.setItem('canifishthis.firstRun.v1', ${JSON.stringify(read('packages/core/src/menu/legal.ts', /FIRST_RUN_VERSION = "([^"]+)"/))});
  ${tour ? '' : `localStorage.setItem('canifishthis.walkthrough.v1', ${JSON.stringify(read('packages/core/src/help.ts', /WALKTHROUGH_VERSION = "([^"]+)"/))});`}
  localStorage.setItem('canifishthis.inseasonSeen.v1', '["*"]'); } catch {}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZES = { '360': { width: 360, height: 780 }, '1280': { width: 1280, height: 800 } };
const click = async (b, find) => {
  const at = await b.evaluate(`(() => { const e = ${find}; if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  if (!at) throw new Error(`nothing to click: ${find}`);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
};
const lab = (sel, s) => `[...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => (e.getAttribute('aria-label') || e.textContent).trim().startsWith(${JSON.stringify(s)}))`;
const tid = (id) => `document.querySelector('[data-testid=${JSON.stringify(id)}]')`;
const shoot = async (b, name) => { const s = await b.send('Page.captureScreenshot', { format: 'png' }); const f = path.join(outDir, `${prefix}-${name}.png`); fs.writeFileSync(f, Buffer.from(s.data, 'base64')); console.log(f); };
const until = async (b, expr, ms = 60000) => { for (let t = 0; t < ms; t += 250) { if (await b.evaluate(expr).catch(() => false)) return; await sleep(250); } throw new Error(`timed out: ${expr}`); };
const WHAT = (process.env.WHAT || 'more,tour,layers').split(',');

let failed = 0;
for (const [sn, size] of Object.entries(SIZES)) for (const what of WHAT) {
  const b = await open(APP + '/', { ...size, init: SEEN(what === 'tour') });
  try {
    await until(b, `!!document.querySelector('[role=tablist]')`, 120000);
    await sleep(3000);
    if (await b.evaluate(`!!${tid('inseason-notice')}`)) { await click(b, lab('[role=button]', 'Done')); await sleep(1200); }
    if (what === 'more') {
      await click(b, lab('[role=tab]', 'More')); await until(b, `!!${tid('more-sync-label')}`); await sleep(1500);
      await b.evaluate(`${tid('more-sync-label')}.scrollIntoView({ block: 'center' })`); await sleep(500);
    } else if (what === 'tour') {
      await until(b, `!!${tid('guide-count')}`); await sleep(800);
    } else if (what === 'layers') {
      await click(b, lab('[role=button]', 'Choose layers')); await sleep(2500);
    }
    await shoot(b, `${what}-${sn}`);
    if (what === 'more') {
      const r = await b.evaluate(`(() => { const e = ${tid('more-sync-label')}.getBoundingClientRect(); return [Math.round(e.left), Math.round(e.right), innerWidth]; })()`);
      console.log('  more-sync-label box left/right/window', r.join(' '));
    }
  } catch (e) { failed++; console.error(sn, what, e.message); }
  finally { await b.close(); }
}
process.exit(failed ? 1 : 0);
