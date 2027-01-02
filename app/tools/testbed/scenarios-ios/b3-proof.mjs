// (0.12.0 batch 3 phone proof, iPhone) T1303 B: the key moves at once, the pressed button shows busy until the colours land.
// The screen is RECORDED (simctl recordVideo) while a tab or a Game fish / Salmon button is pressed (Maestro), and frames
// are cut from the video at FPS with ffmpeg (the tap's moment inside the clip is not known: the frames show it). Not in `all`.
//
//   node app/tools/testbed/run-ios.mjs b3-proof
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const FPS = Number(process.env.B3_FPS ?? 6);

export const b3ProofIos = {
  id: 'b3-proof', inAll: false, title: '0.12.0 batch 3, iPhone: key-at-once frames from a screen recording',
  async run(ctx) {
    const d = ctx.device, sleep = d.sleep;
    const { coldStart, toMap } = ctx.ios;
    async function clip(name, press) {
      const file = path.join(ctx.dir, `b3-${name}.mp4`);
      const rec = d.recordVideo(file);
      await sleep(1500);
      press();
      await sleep(7000);
      await rec.stop();
      const dir = path.join(ctx.dir, `b3-${name}-frames`); fs.mkdirSync(dir, { recursive: true });
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-vf', `fps=${FPS},scale=400:-1`, path.join(dir, 'f%03d.png')]);
      return `${name}: ${fs.readdirSync(dir).length} frames in ${dir}`;
    }
    await ctx.step('the map up on Rules', async () => {
      await coldStart(ctx, { ms: 600_000 });
      for (let i = 0; i < 3 && d.hasId('water-close'); i++) { ctx.flow('tap-id', { ID: 'water-close' }); await sleep(2000); }
      await toMap(ctx); await sleep(6000);
    });
    const out = [];
    await ctx.step('frames: Rules -> Conditions -> Rules', async () => {
      out.push(await clip('conditions', () => ctx.flow('tab', { TAB: 'Conditions' })));
      out.push(await clip('rules', () => ctx.flow('tab', { TAB: 'Rules' })));
      return out.join('\n');
    });
    await ctx.step('frames: Game fish -> Salmon -> Game fish', async () => {
      out.push(await clip('salmon', () => ctx.flow('tap-id', { ID: 'regs-paint-salmon' })));
      out.push(await clip('standard', () => ctx.flow('tap-id', { ID: 'regs-paint-standard' })));
      return out.slice(-2).join('\n');
    });
    await ctx.step('Facts: the stream map card and the depth map (a lake), the small Layers buttons', async () => {
      const shot = (n) => d.screenshot(path.join(ctx.dir, `b3-${n}.png`));
      const LAKE = process.env.B3_LAKE ?? 'Cultus Lake';
      for (const [q, id, name] of [['Vedder River', 'stream-pinned-map', 'facts-stream-map'], [LAKE, 'info-depth-map', 'facts-depth-map']]) {
        await toMap(ctx);
        ctx.flow('search', { Q: q }); await sleep(2500);
        ctx.flow('open-result', { LINE: `Show ${q},.*` });
        await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: `the ${q} page` });
        ctx.flow('tap-id', { ID: 'water-view-info' });
        await ctx.until(() => d.hasId('water-info'), { ms: 30_000, what: 'the Info view' });
        ctx.flow('scroll-to-id', { ID: id });
        await ctx.settle({ ms: 6000, frame: true });
        shot(name);
        await ctx.ios.pageBack(ctx); await sleep(1500);
      }
    });
  },
};
