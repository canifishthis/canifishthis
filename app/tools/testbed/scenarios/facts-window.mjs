// (T1506) THE FACTS MAP AS A WINDOW ONTO THE BROWSE MAP, opened as the owner opens it: Facts tab, Depth, the lake framed by a search
// preview, search closed, a TAP on the lake on the map (no search "Open"). Per cycle: cold start, that open (cold), the card closed,
// the same open again (warm). The app's `[info]` lines say when each step happened (`window idle` while the browse map is kept under the card, `map idle` when the card makes its own map). With FACTS_SHOTS=1 (one cycle): the card's meminfo (TOTAL PSS), screenshots light and dark, mid view-swipe, after Back.
// (T1506 step 4) With FACTS_FRAMES=1 the first cold open is recorded (`screenrecord` writes a frame only when the screen changes) from
// before the tap until it settles, and cut into the screens shown (`pane-frames.py open`): <label>-open.mp4, -open-s<n>.png, the
// side-by-side -open-strip.png and -open-screens.json. The no-shift proof is read there: once the Facts page shows, nothing below its
// map moves when the map arrives (the slot is held from the first frame, T1535).
//
//   node app/tools/testbed/run.mjs facts-window   (FACTS_LAKE="Cultus Lake", FACTS_ROW="Lake · .*", FACTS_CYCLES=2, FACTS_LABEL=a name for the run files, FACTS_FRAMES=1)
import fs from 'node:fs';
import path from 'node:path';
import { coldStart } from './common.mjs';
import { look, shown, tap } from '../lib/screen.mjs';
import { changed, readPng } from '../lib/png.mjs';
import { execFileSync } from 'node:child_process';
import { record } from './pane.mjs';

const FRAMES_PY = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'pane-frames.py');

const LAKE = process.env.FACTS_LAKE ?? 'Cultus Lake';
const ROW = process.env.FACTS_ROW ?? 'Lake · .*';
const CYCLES = Number(process.env.FACTS_CYCLES ?? 2);
const LABEL = process.env.FACTS_LABEL ?? "window";
const NIGHT = process.env.FACTS_NIGHT === '1';
const AT = process.env.FACTS_TAP ?? '50%,42%';
const parse = (js, tag) => js.split('\n').filter((l) => l.includes(`[${tag}] `))
  .map((l) => { try { return JSON.parse(l.slice(l.indexOf(`[${tag}] `) + tag.length + 3)); } catch { return null; } }).filter(Boolean);

function summary(d) {
  const t = d.sh(`dumpsys meminfo ${d.APP_ID}`);
  const mb = (label) => { const m = new RegExp(`${label}:\\s+(\\d+)`).exec(t.slice(t.indexOf('App Summary'))); return m ? Math.round(Number(m[1]) / 102.4) / 10 : null; };
  return { total: mb('TOTAL PSS'), java: mb('Java Heap'), native: mb('Native Heap'), graphics: mb('Graphics') };
}

export const factsWindow = {
  id: 'facts-window', inAll: false,
  title: `A lake's Facts card opened by a map tap in Depth mode (${LAKE}), ${CYCLES} cycles (T1506, ${LABEL})`,
  async run(ctx) {
    const d = ctx.device;
    const shot = (name) => { const f = path.join(ctx.dir, `${LABEL}-${name}.png`); d.screenshot(f); return f; };
    async function toDepth() {
      for (let t = 1; ; t++) { try { ctx.flow('tab', { TAB: 'Facts' }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(4000); } }
      await ctx.until(() => ctx.hasId('info-show'), { ms: 20_000, what: 'the Facts picker (info-show)' });
      const depth = (await look(d)).find((n) => n.text === 'Depth' && shown(n) && n.box.y0 > 1200);
      if (!depth) throw new Error('no Depth cell on the picker');
      tap(d, depth);
      await d.sleep(4000);
    }
    /** the lake framed by a search preview, search closed, the map tapped: the card opens on its Facts view */
    async function open(what, shots, frames = false) {
      d.logcatClear();
      for (let t = 1; ; t++) { try { ctx.flow('search', { Q: LAKE }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(2000); } }
      for (let t = 1; ; t++) { try { ctx.flow('tap-text', { TEXT: ROW }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(3000); } }
      await d.sleep(2500);
      d.sh('input keyevent 4');                       // Back closes the search sheet: the map stays framed on the lake
      await d.sleep(3500);
      if (shots) shot('map-before-tap');
      d.logcatClear();
      // (T1506 step 4) the open recorded from 1.5 s before the tap; 14 s covers the cold window idle (~4 s) with room
      const rec = frames ? record(d, path.join(ctx.dir, `${LABEL}-open.mp4`), 14) : null;
      if (rec) await d.sleep(1500);
      const tapAt = rec ? Date.now() - rec.t0 : 0;
      ctx.flow('tap-point', { POINT: AT });
      const end = Date.now() + 25_000;
      let seenAt = 0;
      while (Date.now() < end) {
        const ev = parse(d.logcatJs(), 'info');
        if (ev.some((e) => e.ev === 'render') && !seenAt) seenAt = Date.now();
        if (ev.some((e) => e.ev === 'window idle' || e.ev === 'map idle') || (seenAt && Date.now() - seenAt > 12_000)) break;
        await d.sleep(400);
      }
      await ctx.timer(3000, 'the card and its map settle before the log is read');
      if (rec) {
        const mp4 = await rec.stop();
        ctx.finding(`${LABEL} the open, frame by frame: ${execFileSync('python3', ['-I', FRAMES_PY, 'open', mp4, String(tapAt / 1000)]).toString().trim()}`);
      }
      const js = d.logcatJs();
      const ev = parse(js, 'info');
      const z = ev.find((e) => e.ev === 'render')?.at;
      const rel = (n) => { const e = ev.find((x) => x.ev === n); return e && z !== undefined ? Math.round(e.at - z) : null; };
      const shownAt = parse(js, 'shown')[0]?.wall;
      return { what, opened: z !== undefined, pinned: rel('pinned'), mapMounted: rel('map mounted'), mapIdle: rel('map idle'), windowAsk: rel('window ask'),
               windowFit: rel('window fit'), windowIdle: rel('window idle'), paneShown: shownAt && z !== undefined ? Math.round(shownAt - z) : null };
    }
    const rows = [];
    for (let i = 1; i <= CYCLES; i++) {
      await ctx.step(`cycle ${i}/${CYCLES} (${LABEL}): cold start, Facts, Depth, the lake tapped (cold), closed, tapped again (warm)`, async () => {
        await d.net('wifi');
        d.sh(`cmd uimode night ${NIGHT ? 'yes' : 'no'}`);   // FACTS_NIGHT=1: night is set BEFORE the app starts, so the whole run is dark
        d.stop();
        await d.sleep(1000);
        await coldStart(ctx);
        await ctx.timer(8000, 'a cold start draws its map');
        await toDepth();
        const first = i === 1 && process.env.FACTS_SHOTS === '1';
        const cold = await open('cold', first, i === 1 && process.env.FACTS_FRAMES === '1');
        if (first) {
          shot('card-light');
          const mem = summary(d);
          ctx.finding(`${LABEL} meminfo with the card open: ${JSON.stringify(mem)}`);
          if (NIGHT) shot('card-dark-launch');
          else { d.sh('cmd uimode night yes'); await d.sleep(4000); shot('card-dark'); d.sh('cmd uimode night no'); await d.sleep(3000); }
          // the view swipe: a slow drag across the page (started without waiting for it), caught half way
          const swipe = d.adbSpawn(['shell', 'input', 'swipe', '900', '1500', '200', '1500', '4000']);
          await d.sleep(1800); shot('swipe-mid'); await new Promise((r) => { swipe.on('close', r); setTimeout(r, 6000); }); await d.sleep(2000);
          ctx.flow('tap-id', { ID: 'water-view-info' });   // back to the Facts view for the close below
          await d.sleep(2500);
        }
        ctx.flow('tap-id', { ID: 'water-close' });
        await d.sleep(1500);
        if (first) {
          shot('after-back-1s'); await d.sleep(3000); const after = shot('after-back-4s');
          // Back restores the reader's camera and it STAYS (no re-fit to the old box, no snap): the map before the tap and 4 s after Back are the same picture
          const a = readPng(path.join(ctx.dir, `${LABEL}-map-before-tap.png`)), b = readPng(after);
          const diff = changed(a, b, { x: 0, y: Math.round(a.h * 0.3), w: a.w, h: Math.round(a.h * 0.4) });
          ctx.finding(`${LABEL} the map after Back against before the tap: ${Math.round(diff * 100)}% of the middle changed`);
          if (diff > 0.12) throw new Error(`Back did not restore the reader's camera: ${Math.round(diff * 100)}% of the map's middle differs (${after})`);
        }
        await ctx.timer(3000, 'the page closes');
        const warm = await open('warm', false);
        ctx.flow('tap-id', { ID: 'water-close' });
        rows.push({ cycle: i, cold, warm });
        return JSON.stringify({ cold, warm });
      });
    }
    ctx.finding(`facts-window ${LABEL} rows: ${JSON.stringify(rows)}`);
    if (NIGHT) d.sh('cmd uimode night no');
    fs.writeFileSync(path.join(ctx.dir, `facts-window-${LABEL}.json`), `${JSON.stringify(rows, null, 1)}\n`);
  },
};
