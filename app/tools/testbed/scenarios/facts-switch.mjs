// (T1629) A CARD'S TAB SWITCHES THAT TOUCH THE FACTS WINDOW, MEASURED AND RECORDED (owner 2026-12-17: "switching tabs in the card between
// options like facts and map causes a big very fast flash where map loads in then jumps ... the map you can see recolors too").
// Per water (a lake, a stream): search, "Open" (the card opens on Rules), then the tabs in a fixed order, each tapped by `input tap`
// (Maestro's tap takes seconds): Rules > Facts, Facts > Map, Map > Facts, Facts > Rules, the whole run on ONE screen recording.
// Per switch: the app's own `[info]` lines from the tap on (test-bed build: `slot claimed`, `slot measured`, `window ask`, `window fit`,
// `window idle`, and Back's `window back`), in ms from the first of them; then `facts-switch-frames.py` cuts the recording into a
// strip per switch (every frame the screen drew from 0.3 s before the tap to 2.8 s after) and counts the frames that differ.
// A benchmark: the numbers in the step lines, `T1629-<label>.json`, strips `T1629-<label>-<water>-<n>-<from>-<to>.png`.
//
//   node app/tools/testbed/run.mjs facts-switch   (FACTS_WATERS="Harrison Lake|Lake · .*;Fraser River|Stream · Regions 2, 3, 5.*", FACTS_LABEL, FACTS_ROUNDS=2, FACTS_LOOK=A|B|C for a proposal build)
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { coldStart } from './common.mjs';
import { look } from '../lib/screen.mjs';

const WATERS = (process.env.FACTS_WATERS ?? 'Harrison Lake|Lake · .*;Fraser River|Stream · Regions 2, 3, 5.*').split(';').map((w) => { const [q, row] = w.split('|'); return { q, row }; });
const LABEL = process.env.FACTS_LABEL ?? 'before';
const ROUNDS = Number(process.env.FACTS_ROUNDS ?? 2);
const ORDER = [['regs', 'info'], ['info', 'map'], ['map', 'info'], ['info', 'regs']];
/** after the rounds: Facts again, then the card closed (Back to the browse map: the reader's camera is put back) */
const LAST = [['regs', 'info'], ['info', 'close']];
const LOOK = (process.env.FACTS_LOOK ?? 'A').toUpperCase();   // a proposal build's cover look (T1629 A|B|C): set by the test bed's flag link once the cover has mounted
const WARM = process.env.FACTS_WARM !== '0';
const WAIT_MS = 6000;
const parse = (js, tag) => js.split('\n').filter((l) => l.includes(`[${tag}] `))
  .map((l) => { try { return JSON.parse(l.slice(l.indexOf(`[${tag}] `) + tag.length + 3)); } catch { return null; } }).filter(Boolean);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const factsSwitch = {
  id: 'facts-switch', inAll: false,
  title: `A card's tab switches onto and off Facts: the window's steps and every frame (T1629, ${LABEL})`,
  async run(ctx) {
    const d = ctx.device;
    const adb = process.env.ADB ?? 'adb';
    const rows = [];
    await ctx.step('cold start, the Map ground, light', async () => {
      d.sh('cmd uimode night no'); await d.net('wifi');
      d.stop(); await d.sleep(1000);
      await coldStart(ctx);
      await ctx.timer(8000, 'a cold start draws its map');
      ctx.flow('layers-map'); await d.sleep(2000);
      return 'ready';
    });
    for (const w of WATERS) {
      await ctx.step(`${w.q}: opened on Rules, then ${ROUNDS} rounds of ${ORDER.map(([a, b]) => `${a}>${b}`).join(', ')}, recorded`, async () => {
        for (let t = 1; ; t++) { try { ctx.flow('search', { Q: w.q }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(2000); } }
        for (let t = 1; ; t++) { try { ctx.flow('open-result', { LINE: w.row }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(3000); } }
        await ctx.timer(4000, 'the water opens on its Rules view and the pane shows');
        let ns = await look(d, { busyOk: true });
        const at = {};
        if (WARM) {
          // one throwaway Facts open: the cover's flags only listen once the cover has mounted; and every measured open is a warm one
          const f = ns.find((x) => x.id === 'water-view-info'), r0 = ns.find((x) => x.id === 'water-view-regs');
          if (!f || !r0) throw new Error('no view tabs for the warm-up');
          d.sh(`input tap ${(f.box.x0 + f.box.x1) >> 1} ${(f.box.y0 + f.box.y1) >> 1}`);
          await d.sleep(7000);
          d.sh(`input tap ${(r0.box.x0 + r0.box.x1) >> 1} ${(r0.box.y0 + r0.box.y1) >> 1}`);
          await d.sleep(3000);
          for (const [name, on] of [['facts-cover-b', LOOK === 'B'], ['facts-cover-c', LOOK === 'C']])
            d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/flag?name=${name}&on=${on ? 1 : 0}' ${d.APP_ID} >/dev/null`);
          await d.sleep(1500);
          ns = await look(d, { busyOk: true });
        }
        for (const v of ['regs', 'info', 'map', 'close']) {
          const n = ns.find((x) => x.id === (v === 'close' ? 'water-close' : `water-view-${v}`));
          if (!n) throw new Error(`no ${v === 'close' ? 'water-close' : `tab water-view-${v}`} on the card`);
          at[v] = [(n.box.x0 + n.box.x1) >> 1, (n.box.y0 + n.box.y1) >> 1];
        }
        const secs = Math.min(175, Math.ceil(((ROUNDS * ORDER.length + LAST.length) * WAIT_MS) / 1000) + 8);
        const dev = '/sdcard/t1629.mp4';
        const rec = spawn(adb, ['-s', d.serial(), 'shell', 'screenrecord', '--bit-rate', '16000000', '--time-limit', String(secs), dev], { stdio: 'ignore' });
        await d.sleep(1500);
        const t0 = Date.now();
        const switches = [];
        for (const [from, to] of [...Array.from({ length: ROUNDS }, () => ORDER).flat(), ...LAST]) {
          d.logcatClear();
          const ms = Date.now() - t0;
          d.sh(`input tap ${at[to][0]} ${at[to][1]}`);
          await d.sleep(WAIT_MS);
          const ev = parse(d.logcatJs(), 'info').filter((e) => /^(slot |window )/.test(e.ev));
          const z = ev[0]?.at;
          const steps = Object.fromEntries(ev.map((e) => [e.ev, Math.round(e.at - z)]));
          switches.push({ from, to, ms, steps });
        }
        await new Promise((res) => { rec.on('exit', res); setTimeout(() => { try { d.sh('kill -2 $(pidof screenrecord)'); } catch { /* done */ } }, 2000); });
        await d.sleep(1500);
        const base = `T1629-${LABEL}-${slug(w.q)}`;
        const mp4 = path.join(ctx.dir, `${base}.mp4`);
        execFileSync(adb, ['-s', d.serial(), 'pull', dev, mp4], { stdio: 'ignore' });
        fs.writeFileSync(path.join(ctx.dir, `${base}.json`), `${JSON.stringify({ water: w.q, at, tabsY: at.info[1], switches }, null, 1)}\n`);
        let cut = '';
        try { cut = execFileSync('python3', ['-I', path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'facts-switch-frames.py'), ctx.dir, base], { timeout: 180_000 }).toString().trim(); }
        catch (e) { cut = `frames not cut: ${String(e.message).slice(0, 200)}`; }
        rows.push({ water: w.q, switches });
        return `${switches.map((s) => `${s.from}>${s.to} ${JSON.stringify(s.steps)}`).join('\n')}\n${cut}`;
      });
    }
    ctx.finding(`facts-switch ${LABEL} rows: ${JSON.stringify(rows)}`);
    fs.writeFileSync(path.join(ctx.dir, `facts-switch-${LABEL}.json`), `${JSON.stringify(rows, null, 1)}\n`);
  },
};
