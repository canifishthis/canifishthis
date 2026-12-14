// (T1575, owner pick A) PROOF, ANDROID: the crossing notice in the shade, in the new words. Two flow alerts on Capilano
// River (the editor's own default: "above" the gauge's reading now; then "below" it) are saved through the UI, so the
// first reading either way sits exactly on the line (past: false). The background check is then run by WorkManager's job
// every few minutes until the gauge's next reading moves one way: that alert crosses, and the notice is read back from the
// shade ("<water>: flow went up|down" and its body). A flat gauge for the whole wait is a finding, not a pass.
// Not in `all`. Read-only on staging. T1575_ROUNDS (default 8) x T1575_WAIT_S (default 300).
//   TESTBED_AVD=n1_pixel_b TESTBED_PORT=5584 HEAVY_LOCK=$HOME/.claude/heavy-job-4.lock scripts/heavy.sh t1575 40 -- bash app/tools/testbed/session.sh --build --max-min 70 -- node app/tools/testbed/run.mjs t1575-proof --no-r2
import { coldStart, openWater, toBackground } from './common.mjs';
import { scrollTo, tap } from '../lib/screen.mjs';
import { APP_ID } from '../lib/device.mjs';
import { runCheck } from './notify-fire.mjs';

const PANE_BAND = { top: 720, bottom: 2300 };
const ROUNDS = Number(process.env.T1575_ROUNDS ?? 8);
const WAIT_S = Number(process.env.T1575_WAIT_S ?? 300);
const WORDS = /: (flow|level) went (up|down)$/;

/** the app's notifications as the system holds them: [title, text] pairs from `dumpsys notification --noredact` */
function ours(d) {
  const out = d.sh('dumpsys notification --noredact');
  const found = [];
  for (const block of out.split(/\n(?=\s*NotificationRecord)/)) {
    if (!block.includes(`pkg=${APP_ID}`)) continue;
    const title = /android\.title=(?:String \()?([^\n]*?)\)?\s*$/m.exec(block)?.[1];
    const text = /android\.text=(?:String \()?([^\n]*?)\)?\s*$/m.exec(block)?.[1];
    if (title && text) found.push([title.trim(), text.trim()]);
  }
  return found;
}

export const t1575Proof = {
  id: 't1575-proof',
  title: 'T1575: the flow crossing notice in the new plain words, read back from the shade',
  async run(ctx) {
    const d = ctx.device;
    await ctx.step('setup: Wi-Fi, a cold start', async () => { await d.net('wifi'); d.link('full', 'none'); await coldStart(ctx); }, { shot: false, stop: true });

    for (const dir of ['above', 'below']) {
      await ctx.step(`Capilano River → Conditions → "Alert me" → ${dir} the reading now → Save`, async () => {
        await openWater(ctx, { q: 'Capilano River', row: '.*Region 2.*', view: 'conditions' });
        await ctx.until(() => ctx.hasId('gauge-card'), { ms: 30_000, what: 'the Conditions view (gauge-card)' });
        tap(d, await scrollTo(d, 'resource-id="alert-me-open"', { ...PANE_BAND, bottom: 1500 }));
        await ctx.until(() => ctx.hasId('alert-form'), { ms: 8000, what: 'the alert editor (alert-form)' });
        if (dir === 'below') tap(d, await scrollTo(d, 'resource-id="alert-form-below"', PANE_BAND));
        const line = d.screenText().find((x) => /^You get one notification/.test(x)) ?? '';
        tap(d, await scrollTo(d, 'resource-id="alert-form-save"', PANE_BAND));
        await ctx.until(() => {
          if (d.screenText().some((x) => /send you notifications/i.test(x))) ctx.flow('tap-text', { TEXT: 'Allow' });
          return !ctx.hasId('alert-form');
        }, { ms: 15_000, what: 'the editor closing after Save' });
        await ctx.until(() => ctx.hasId('alert-me-saved'), { ms: 8000, what: '"Saved." on the gauge card' });
        return line.slice(0, 160);
      });
    }

    let seen = [];
    await ctx.step(`the check run in the background every ${WAIT_S} s (up to ${ROUNDS} times) until a crossing notice is raised`, async () => {
      await toBackground(ctx);
      for (let i = 1; i <= ROUNDS; i++) {
        const r = await runCheck(ctx);
        seen = ours(d).filter(([t]) => WORDS.test(t));
        ctx.finding(`check ${i}/${ROUNDS}: ${r} · crossing notices: ${seen.length}`);
        if (seen.length) return `${seen.length} notice(s) after check ${i}`;
        await d.sleep(WAIT_S * 1000);
      }
      throw new Error(`no crossing in ${ROUNDS} checks: the gauge stayed flat (a finding; run again later)`);
    });

    await ctx.step('the notice as the shade shows it', async () => {
      d.sh('cmd statusbar expand-notifications');
      await ctx.until(() => d.screenText().some((w) => WORDS.test(w)), { ms: 20_000, what: 'a "went up|down" title in the shade' });
      const w = d.screenText();
      const shown = w.filter((x) => WORDS.test(x) || /^Now .* PT\)\./.test(x));
      for (const [t, x] of seen) ctx.finding(`NOTICE (system record): ${t} | ${x}`);
      for (const x of shown) ctx.finding(`SHADE: ${x}`);
      d.sh('cmd statusbar collapse');
      return shown.join(' || ').slice(0, 400) || 'none read from the shade';
    });
  },
};
