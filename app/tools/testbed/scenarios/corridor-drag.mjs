// (T1579, T1580) THE SATELLITE-SAVE RINGS DRAGGED ON A BIG STREAM, and whether Download is on. The water's Map tab, the save
// window open on the whole river; then DRAG_ROUNDS slow real drags (`input swipe`, DRAG_MS each) of the end ring toward the start
// ring and back. Per drag: the pan probe's `[pan]` lines over the drag (the JS thread's worst lag, its ticks >100 ms late, the
// map's renders and source writes), where the ring ended against where the finger ended, and Download's state (enabled or not:
// uiautomator's `enabled`) 0.3 s, 1.5 s and 4 s after the finger lifts, with the size line then. Download must be on whenever
// the section fits (T1580); the numbers are the drag's before/after (T1579). Pictures: out/<run>/T1579-*.png (never in git).
//   node app/tools/testbed/run.mjs corridor-drag      (CORRIDOR_Q="Bridge Creek", CORRIDOR_MIN_KM=100, DRAG_ROUNDS=3, DRAG_MS=2500,
//                                                      DRAG_LABEL=a name for the run files)
import fs from 'node:fs';
import path from 'node:path';
import { coldStart, closeWaters, toMap } from './common.mjs';
import { SAVE_SIZE_LINE } from '../lib/app-words.mjs';
import { dumpXml, ScreenUnread } from '../lib/dump.mjs';

const Q = process.env.CORRIDOR_Q ?? 'Bridge Creek';
const ROW = process.env.CORRIDOR_ROW ?? 'Bridge Creek';
const MIN_KM = Number(process.env.CORRIDOR_MIN_KM ?? 100);
const ROUNDS = Number(process.env.DRAG_ROUNDS ?? 3);
const MS = Number(process.env.DRAG_MS ?? 2500);
const LABEL = process.env.DRAG_LABEL ?? 'drag';

/** The screen's nodes with uiautomator's `enabled` (the shared parser leaves it out). */
function nodes(d) {
  let xml;
  try { xml = dumpXml(d); } catch (e) { if (e instanceof ScreenUnread) return []; throw e; }
  const out = [];
  for (const m of xml.matchAll(/<node\b[^>]*>/g)) {
    const g = (k) => new RegExp(`\\b${k}="([^"]*)"`).exec(m[0])?.[1] ?? '';
    const b = /\bbounds="\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]"/.exec(m[0]);
    if (!b) continue;
    out.push({ id: g('resource-id'), text: g('text') || g('content-desc'), enabled: g('enabled') === 'true',
               cx: (+b[1] + +b[3]) >> 1, cy: (+b[2] + +b[4]) >> 1 });
  }
  return out;
}
const pans = (js) => js.split('\n').filter((l) => l.includes('[pan] '))
  .map((l) => { try { return JSON.parse(l.slice(l.indexOf('[pan] ') + 6)); } catch { return null; } }).filter(Boolean);

export const corridorDrag = {
  id: 'corridor-drag',
  inAll: false,
  title: `T1579/T1580: the save rings dragged on ${Q} (${ROUNDS} drags of ${MS} ms); Download after each (${LABEL})`,
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1579-${LABEL}-${n}.png`));
    const rows = [];

    await ctx.step(`${Q}: its Map tab, the save window on the whole river (at least ${MIN_KM} km)`, async () => {
      d.sh('cmd uimode night no'); await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx);
      await ctx.timer(6000, 'a cold start draws its map');
      // the first row named so whose whole river is long enough (BC has several Bridge Creeks)
      for (let i = 0; i < 3; i++) {
        await closeWaters(ctx);
        await toMap(ctx);
        ctx.flow('search', { Q });
        await d.sleep(2500);
        const hits = nodes(d).filter((n) => n.text === ROW && n.id !== 'search-input' && n.cy > 400);   // a result row, never the search box
        if (!hits[i]) throw new Error(`no row ${i + 1} named "${ROW}" (rows: ${hits.length})`);
        d.sh(`input tap ${hits[i].cx} ${hits[i].cy}`); await d.sleep(3000);
        ctx.flow('tap-text', { TEXT: 'Open ([^s]|s[^p]|sp[^o]|spo[^t]|spot[^ ]).*' });
        await ctx.until(() => ctx.hasId('water-view-regs'), { ms: 20_000, what: 'the water screen (water-view-regs)' });
        ctx.flow('tap-id', { ID: 'water-view-map' });
        await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save button (satellite-home-rail)' });
        ctx.flow('tap-id', { ID: 'satellite-home-rail' });
        ctx.flow('tap-id', { ID: 'satellite-block-main' });
        const whole = await ctx.until(() => nodes(d).map((n) => n.text).find((w) => /^(Whole river|This part): 0 km to \d+ km$/.test(w)),
                                      { ms: 60_000, what: 'the window\'s whole-river line' });
        const km = Number(/to (\d+) km/.exec(whole)[1]);
        if (km >= MIN_KM) {
          await ctx.until(() => nodes(d).some((n) => SAVE_SIZE_LINE.test(n.text)), { ms: 60_000, what: 'the size line' });
          await d.sleep(6000);
          shot('window');
          return `row ${i + 1}: ${whole}`;
        }
        ctx.flow('tap-id', { ID: 'corridor-save-cancel' });
      }
      throw new Error(`no "${ROW}" of at least ${MIN_KM} km in the first three rows`);
    }, { stop: true });

    for (let r = 1; r <= ROUNDS; r++) {
      await ctx.step(`drag ${r}/${ROUNDS}: the ${r % 2 ? 'end' : 'start'} ring dragged ${MS} ms; the lag; Download after`, async () => {
        const ns = nodes(d);
        const s = ns.find((n) => /^Start of the part/.test(n.text)), e = ns.find((n) => /^End of the part/.test(n.text));
        if (!s || !e) throw new Error('the two rings are not on screen');
        const [from, to] = r % 2 ? [e, s] : [s, e];
        const f = r % 2 ? 0.6 : 0.4;   // the end ring most of the way in, then the start ring part of the way
        const tx = Math.round(from.cx + (to.cx - from.cx) * f), ty = Math.round(from.cy + (to.cy - from.cy) * f);
        d.logcatClear();
        const t0 = Date.now();
        d.sh(`input swipe ${from.cx} ${from.cy} ${tx} ${ty} ${MS}`);
        const lift = Date.now();
        const after = [];
        for (const at of [300, 1500, 4000]) {
          const wait = at - (Date.now() - lift);
          if (wait > 0) await d.sleep(wait);
          const n = nodes(d);
          const dl = n.find((x) => x.id === 'corridor-save-download');
          after.push({ at, seenAt: Date.now() - lift, download: dl ? dl.enabled : null, size: n.find((x) => SAVE_SIZE_LINE.test(x.text))?.text ?? null,
                       range: n.find((x) => /^From [\d.]+ km to [\d.]+ km$/.test(x.text))?.text ?? null });
        }
        shot(`after-${r}`);
        const p = pans(d.logcatJs()).filter((x) => x.t >= t0 - 1000 && x.t <= lift + 1500);
        const lag = { lagMax: Math.max(0, ...p.map((x) => x.lagMax)), late: p.reduce((n, x) => n + x.late, 0),
                      renders: p.reduce((n, x) => n + x.renders, 0), src: p.reduce((o, x) => { for (const [k, v] of Object.entries(x.src ?? {})) o[k] = (o[k] ?? 0) + v; return o; }, {}),
                      seconds: p.length };
        const n2 = nodes(d);
        const ring = n2.find((n) => (r % 2 ? /^End of the part/ : /^Start of the part/).test(n.text));
        const row = { drag: r, ms: lift - t0, lag, finger: [tx, ty], ring: ring ? [ring.cx, ring.cy] : null,
                      off: ring ? Math.round(Math.hypot(ring.cx - tx, ring.cy - ty)) : null, after };
        rows.push(row);
        return JSON.stringify(row);
      });
    }
    ctx.finding(`corridor-drag ${LABEL} rows: ${JSON.stringify(rows)}`);
    fs.writeFileSync(path.join(ctx.dir, `corridor-drag-${LABEL}.json`), `${JSON.stringify(rows, null, 1)}\n`);
    ctx.flow('tap-id', { ID: 'corridor-save-cancel' });
  },
};
