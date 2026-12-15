// (T1577, T1578) ONE WATER'S FACTS MAP, OPENED WITH THE FACTS TAB ON RUNS AND ON DEPTH: the same look both ways (T1570's pick:
// this water drawn, the other waters grey), and how long it takes. Per mode (Runs, then Depth): a cold start, the Facts tab, that
// segment, then for each water: search, its row's "Open", the card's Facts view (the card opens over the kept browse map, whose
// mode is the segment chosen); the app's `[info]` lines (test-bed build: the page's first render, `window ask / fit / idle` while
// the card's map is the window onto the browse map, `map idle` when the card makes its own), and a picture of the card's map.
// The same water's two pictures (Runs, Depth) are compared on the map's box: out/<run>/T1577-<label>-<water>-<mode>.png (never in git).
//   node app/tools/testbed/run.mjs facts-ways   (FACTS_WATERS="Fraser River|Stream · Regions 2, 3, 5.*;Cultus Lake|Lake · .*", FACTS_LABEL)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { coldStart } from './common.mjs';
import { cameraTo } from './perf.mjs';
import { look, shown, tap } from '../lib/screen.mjs';
import { changed, readPng } from '../lib/png.mjs';

// a water is `name|row` (search, its row's Open, the Facts view) or `name|@lon,lat,zoom` (the owner's way: the camera there, a tap on the
// river at the map's middle; the points are the release's own part midpoints, on the line)
const WATERS = (process.env.FACTS_WATERS ?? 'Fraser River tap|@-121.837803,49.226806,13;Bridge Creek tap|@-121.226059,51.660428,14;Fraser River|Stream · Regions 2, 3, 5.*;Cultus Lake|Lake · .*')
  .split(';').map((w) => { const [q, row] = w.split('|'); return row.startsWith('@') ? { q, at: row.slice(1).split(',').map(Number) } : { q, row }; });
const LABEL = process.env.FACTS_LABEL ?? 'ways';
const parse = (js, tag) => js.split('\n').filter((l) => l.includes(`[${tag}] `))
  .map((l) => { try { return JSON.parse(l.slice(l.indexOf(`[${tag}] `) + tag.length + 3)); } catch { return null; } }).filter(Boolean);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const factsWays = {
  id: 'facts-ways', inAll: false,
  title: `A water's Facts map opened from Runs and from Depth: one look, and the time (T1577, T1578, ${LABEL})`,
  async run(ctx) {
    const d = ctx.device;
    const file = (w, m) => path.join(ctx.dir, `T1577-${LABEL}-${slug(w)}-${m}.png`);
    async function segment(name) {
      for (let t = 1; ; t++) { try { ctx.flow('tab', { TAB: 'Facts' }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(4000); } }
      await ctx.until(() => ctx.hasId('info-show'), { ms: 20_000, what: 'the Facts picker (info-show)' });
      const cell = (await look(d)).find((n) => n.text === name && shown(n) && n.box.y0 > 1200);
      if (!cell) throw new Error(`no ${name} cell on the picker`);
      tap(d, cell);
      await d.sleep(4000);
    }
    /** search, Open, the Facts view; waits for the card's map at rest; the app's lines, from the Facts view's tap */
    // (T1577) FACTS_FRAMES=1: the first open is recorded (the screen, 18 s, from 1.5 s before the tap; a Maestro tap takes seconds, so
    // screenshots in turn miss it), then cut into frames, 4 a second: T1577-<label>-<water>-<mode>-f<n>.png, n in quarter seconds
    function record(take, w, mode) {
      if (!take || process.env.FACTS_FRAMES !== '1') return null;
      const adb = process.env.ADB ?? 'adb', dev = '/sdcard/t1577.mp4', t0 = Date.now();
      const r = spawn(adb, ['-s', d.serial(), 'shell', 'screenrecord', '--time-limit', '18', dev], { stdio: 'ignore' });
      return { async done() {
        while (Date.now() - t0 < 19_000) await d.sleep(250);
        await new Promise((res) => { r.on('exit', res); if (r.exitCode !== null) res(); setTimeout(() => { try { d.sh('kill -2 $(pidof screenrecord)'); } catch { /* done */ } }, 1500); });
        await d.sleep(1000);
        const mp4 = path.join(ctx.dir, `T1577-${LABEL}-${slug(w.q)}-${mode}.mp4`);
        execFileSync(adb, ['-s', d.serial(), 'pull', dev, mp4], { stdio: 'ignore' });
        execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', mp4, '-vf', 'fps=4,scale=540:-1', path.join(ctx.dir, `T1577-${LABEL}-${slug(w.q)}-${mode}-f%02d.png`)]);
      } };
    }
    async function open(w, mode, take) {
      let tapped, rec = null;
      if (w.at) {
        cameraTo(ctx, { lon: w.at[0], lat: w.at[1], zoom: w.at[2] });
        await ctx.timer(6000, 'the camera goes there and the map draws');
        if (take) d.screenshot(file(w.q, `${mode}-map`));
        d.logcatClear();
        rec = record(take, w, mode);
        if (rec) await d.sleep(1500);
        tapped = Date.now();
        ctx.flow('tap-point', { POINT: '50%,50%' });   // the river at the camera's point: the card opens on Facts
      } else {
        for (let t = 1; ; t++) { try { ctx.flow('search', { Q: w.q }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(2000); } }
        for (let t = 1; ; t++) { try { ctx.flow('open-result', { LINE: w.row }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(3000); } }
        await ctx.timer(3000, 'the water opens on a view and its pane shows');
        d.logcatClear();
        rec = record(take, w, mode);
        if (rec) await d.sleep(1500);
        tapped = Date.now();
        ctx.flow('tap-id', { ID: 'water-view-info' });
      }
      if (rec) await rec.done();
      const end = Date.now() + 25_000;
      while (Date.now() < end) {
        const ev = parse(d.logcatJs(), 'info');
        if (ev.some((e) => e.ev === 'window idle' || e.ev === 'map idle')) break;
        await d.sleep(300);
      }
      const idleSeen = Date.now() - tapped;
      await ctx.timer(2500, 'the card and its map settle before the log is read and the picture taken');
      const js = d.logcatJs();
      const ev = parse(js, 'info');
      const z = ev.find((e) => e.ev === 'render')?.at;
      const rel = (n) => { const e = ev.find((x) => x.ev === n); return e && z !== undefined ? Math.round(e.at - z) : null; };
      if (take) d.screenshot(file(w.q, mode));
      const opened = ctx.hasId('water-close');
      if (opened) ctx.flow('tap-id', { ID: 'water-close' });
      await d.sleep(2500);
      return { water: w.q, opened, mode, rendered: z !== undefined, pinned: rel('pinned'), windowAsk: rel('window ask'), windowFit: rel('window fit'),
               windowIdle: rel('window idle'), mapMounted: rel('map mounted'), mapIdle: rel('map idle'), idleSeenMs: idleSeen,
               // (T1578) the stamped build's steps: the Facts view's commit and frame, the window slot's claim, layout and measure
               committed: rel('pinned-committed'), drawn: rel('pinned-drawn'), claimed: rel('slot claimed'), layout: rel('slot layout'),
               measured: rel('slot measured'),
               lag: (() => { const o = parse(js, 'open')[0]; return o ? { lagMax: o.lagMax, lagAt: o.lagAt, sqlMaxWhat: o.sqlMaxWhat, sqlMax: o.sqlMax, sql: o.sql, marks: o.marks, spans: o.spans, calls: o.calls, stalls: o.stalls } : null; })(),
               // every stamp, ms from the card's first render, in order (where a first open's time goes)
               steps: z === undefined ? null : ev.map((e) => `${e.ev} ${Math.round(e.at - z)}`).join(' · '),
               work: js.split('\n').filter((l) => l.includes('[work] ')).map((l) => l.slice(l.indexOf('[work] ') + 7).trim()) };
    }
    const rows = [];
    for (const mode of ['Runs', 'Depth']) {
      await ctx.step(`${mode}: cold start, the Facts tab on ${mode}; each water opened twice (first, again)`, async () => {
        d.sh('cmd uimode night no'); await d.net('wifi');
        d.stop(); await d.sleep(1000);
        await coldStart(ctx);
        await ctx.timer(8000, 'a cold start draws its map');
        await segment(mode);
        // (T1577) the Map ground, as the owner's pictures (the kept emulator may hold Satellite from a corridor run)
        if ((process.env.FACTS_GROUND ?? 'map') === 'map') { ctx.flow('layers-map'); await d.sleep(2000); }
        const out = [];
        for (const w of WATERS) {
          out.push({ ...(await open(w, mode, true)), pass: 'first' });
          out.push({ ...(await open(w, mode, false)), pass: 'again' });
        }
        rows.push(...out);
        return JSON.stringify(out);
      });
    }
    await ctx.step('the same water from Runs and from Depth: the card\'s map compared (top half of the screen)', async () => {
      const said = [];
      for (const w of WATERS) {
        if (!fs.existsSync(file(w.q, 'Runs')) || !fs.existsSync(file(w.q, 'Depth'))) { said.push(`${w.q}: no pictures`); continue; }
        const a = readPng(file(w.q, 'Runs')), b = readPng(file(w.q, 'Depth'));
        const diff = changed(a, b, { x: 0, y: Math.round(a.h * 0.08), w: a.w, h: Math.round(a.h * 0.4) });
        said.push(`${w.q}: ${Math.round(diff * 100)}% of the map differs`);
        rows.push({ water: w.q, compare: Math.round(diff * 100) });
      }
      return said.join(' · ');
    });
    ctx.finding(`facts-ways ${LABEL} rows: ${JSON.stringify(rows)}`);
    fs.writeFileSync(path.join(ctx.dir, `facts-ways-${LABEL}.json`), `${JSON.stringify(rows, null, 1)}\n`);
  },
};
