// (owner 2026-12-11, T1533 follow-up) "Very low" WRAPS IN THE CONDITIONS FLOW KEY ON THE PHONE: the Conditions tab, Flow, the key open, at
// 360 dp and text 1 and 1.3. Each key row's words are written with their box (px) to key-wrap-<scale>.json, and the screen is shot
// (kw-<scale>.png), so a word that wraps in a card wide enough for it is measured, not guessed; "Very low" taller than "High" fails. Not in `all`.
//
//   node app/tools/testbed/run.mjs key-wrap
import fs from 'node:fs';
import path from 'node:path';
import { coldStart, closeWaters, toMap } from './common.mjs';
import { look, screenSize, shown, tap } from '../lib/screen.mjs';

const RIVER = { lon: -121.93, lat: 49.083 };
const ROWS = ['Very high', 'High', 'Normal', 'Low', 'Very low', 'Ring: gauge reports level'];

export const keyWrap = {
  id: 'key-wrap', inAll: false, title: 'the Conditions Flow key\'s rows on the phone, measured at text 1 and 1.3',
  async run(ctx) {
    const d = ctx.device;
    const camera = async (c, z) => { d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/camera?lon=${c.lon}&lat=${c.lat}&zoom=${z}' ${d.APP_ID} >/dev/null`); await d.sleep(7000); };
    const cell = async (words) => {
      const H = screenSize(d).H;
      const n = (await look(d)).filter((x) => (x.text === words || x.desc === words) && shown(x) && x.box.y0 > H * 0.4 && x.box.y1 < H * 0.93)
        .sort((a, b) => b.box.y0 - a.box.y0)[0];
      if (!n) throw new Error(`no "${words}" cell`);
      tap(d, n); await d.sleep(3500);
    };
    try {
      for (const scale of ['1', '1.3']) {
        await ctx.step(`text ${scale}: Conditions, Flow, the key open; each row's words and box`, async () => {
          d.sh('cmd uimode night no'); d.sh(`settings put system font_scale ${scale}`); d.sh('wm density 480');
          await d.net('wifi'); d.link('full', 'none');
          await coldStart(ctx, { ms: 300_000 });
          await closeWaters(ctx); await toMap(ctx);
          await camera(RIVER, 11);
          ctx.flow('tab', { TAB: 'Conditions' }); await d.sleep(5000);
          await cell('Flow');
          await cell('Key');
          const nodes = (await look(d)).filter((x) => ROWS.includes(x.text));
          const rows = nodes.map((x) => ({ text: x.text, cls: x.cls, w: x.box.x1 - x.box.x0, h: x.box.y1 - x.box.y0, box: x.box }));
          fs.writeFileSync(path.join(ctx.dir, `key-wrap-${scale}.json`), JSON.stringify(rows, null, 1));
          d.screenshot(path.join(ctx.dir, `kw-${scale}.png`));
          // one-word and two-word rows are one line: "Very low" no taller than "High" (the owner's 2026-12-11 bug)
          const tall = (t) => rows.find((r) => r.text === t)?.h;
          if (!tall('High') || !tall('Very low')) throw new Error('"High" or "Very low" not on screen');
          if (tall('Very low') > tall('High')) throw new Error(`"Very low" wraps: ${tall('Very low')} px tall, "High" ${tall('High')} px`);
          return rows.map((r) => `${r.text} ${r.w}x${r.h}`).join('; ');
        });
      }
    } finally {
      d.sh('settings put system font_scale 1'); d.sh('wm density reset');
      try { await closeWaters(ctx); } catch { /* the walk's own error stands */ }
    }
  },
};
