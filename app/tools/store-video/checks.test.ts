// (T709) The store video's pure checks. (T1567) A vitest file in the logic tier, so every PR runs them: pnpm exec vitest run tools/store-video
import { test } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SCENES, CAPTION_BAND, SPEC, clipOffset, settleAfter, planTimeline, captionSvg, captionSpan, conditionsProblems, specProblems, cohoSheet, endCardFish, cohoFilter } from './checks.mjs';

test('every scene carries its numbers (a lost field reads as NaN and breaks the cut)', () => {
  for (const s of SCENES) for (const k of ['capY', 'lead', 'hold', 'minHold']) assert.ok(Number.isFinite(s[k]), `${s.id}.${k}`);
});

test('the touch is the first frame after a still gap near the host tap', () => {
  assert.equal(clipOffset([0, 1.56, 1.58, 1.6], 1.6).toFixed(2), '0.04');
  // a frame that keeps coming (no still gap) is not taken as the touch: the scene is not cut by guesswork
  assert.throws(() => clipOffset([0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4, 1.6], 1.6), /no still-then-touch frame/);
});

test('the end state is where the screen comes to rest after the last touch', () => {
  assert.equal(settleAfter([0, 1.6, 1.7, 1.8, 2.9], 1.65), 1.8);
  assert.equal(settleAfter([0, 1.6, 1.7], 1.65), 1.7);   // the clip's last frame
});

const scene = (id, over = {}) => ({ ...SCENES.find((s) => s.id === id), tapV: 1.6, doneV: 2.5, avail: 5, ...over });
test('holds shrink together to fit 30 s, and a scene slower than its slot fails', () => {
  const plan = planTimeline(SCENES.map((s) => scene(s.id, { doneV: 4 })));
  assert.ok(plan.total <= 29.5 && plan.total >= 25, String(plan.total));
  for (const p of plan.scenes) assert.ok(p.hold >= SCENES.find((s) => s.id === p.id).minHold - 1e-9);
  assert.throws(() => planTimeline(SCENES.map((s) => scene(s.id, { doneV: 9 }))), /nothing is sped up/);
  assert.ok(planTimeline(SCENES.map((s) => scene(s.id, { doneV: 1.8, avail: 8 }))).total >= 25);   // short: holds grow within the recording
  assert.throws(() => planTimeline(SCENES.map((s) => scene(s.id, { doneV: 1.8, avail: 2.2 }))), /under the 25 s/);
});

test('every caption sits inside the band the stores leave clear', () => {
  for (const s of SCENES) {
    const { box } = captionSvg(s.caption, s.capY);
    assert.ok(box.y >= 1920 * CAPTION_BAND[0] && box.y + box.h <= 1920 * CAPTION_BAND[1], s.id);
    assert.ok(box.x >= 0 && box.x + box.w <= 864, s.id);
  }
  assert.throws(() => captionSvg('Too low', 0.95), /safe band/);
});

test('the spec check names each broken spec', () => {
  const ok = { streams: [{ codec_type: 'video', codec_name: 'h264', profile: 'High', level: 40, width: 864, height: 1920, pix_fmt: 'yuv420p', r_frame_rate: '30/1', avg_frame_rate: '30/1' },
    { codec_type: 'audio', codec_name: 'aac', channels: 2, sample_rate: '48000' }], format: { duration: '29.0' } };
  assert.deepEqual(specProblems(ok, { bytes: 4e7, poster: { w: 864, h: 1920 } }), []);
  const bad = structuredClone(ok); bad.streams[0].level = 41; bad.format.duration = '31'; bad.streams.pop();
  const p = specProblems(bad, { bytes: 6e8, poster: null }).join(' | ');
  for (const re of [/level 41/, /duration 31/, /audio missing/, /file size/, /poster PNG missing/]) assert.match(p, re);
});

// (T1567, owner 2026-12-14 "it should end with our swimming boot fish") the end card's coho is the app's own sheet, read at each run
test('the end card reads the boot coho from the app, and fails naming the file when its shape changes', () => {
  const coho = cohoSheet();
  assert.ok(fs.existsSync(coho.file), coho.file);
  assert.ok(coho.frames <= coho.columns * coho.rows && Number.isInteger(coho.fps), JSON.stringify(coho));
  assert.throws(() => cohoSheet('export const COHO = { frames: 80 };'), /coho.generated.ts changed shape/);
  const fish = endCardFish(coho);
  assert.ok(fish.x >= 0 && fish.x + fish.w <= SPEC.w && fish.y >= SPEC.h * CAPTION_BAND[0] && fish.y + fish.h <= SPEC.h * 0.6, JSON.stringify(fish));
  assert.match(cohoFilter(coho, fish), new RegExp(`mod\\(n\\\\,${coho.frames}\\)`));
});

test('(T1567) a caption over the gauge name fails the conditions check', () => {
  const H = 2400, [, bottom] = captionSpan('conditions');
  const box = (y0, y1) => ({ x0: 0, x1: 1080, y0, y1 });
  const screen = (titleY) => [
    { id: 'water-view-conditions', text: 'Vedder River', box: box(400, 450) },
    { id: 'gauge-card', box: box(titleY - 20, 2300) },
    { id: 'gauge-title', text: 'Chilliwack River at Vedder Crossing', box: box(titleY, titleY + 60) },
    { text: '53.7 m³/s', box: box(titleY + 100, titleY + 160) },
    { text: 'half of years', box: box(2250, 2280) },
    { text: 'middle level', box: box(2250, 2280) },
    { id: 'chart-legend', box: box(2240, 2330) },
  ];
  const under = (ps) => ps.filter((p) => /under the caption/.test(p));
  assert.deepEqual(under(conditionsProblems(screen(Math.ceil(bottom * H) + 10), { water: 'Vedder River', screenH: H })), []);
  assert.equal(under(conditionsProblems(screen(Math.floor(bottom * H) - 40), { water: 'Vedder River', screenH: H })).length, 1);
});
