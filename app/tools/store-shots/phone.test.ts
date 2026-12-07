// T1421: the phone store set keeps the Mapbox logo and the printed credit line in every map picture; a crop that cuts them is refused.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs'; import path from 'node:path';
// @ts-expect-error plain .mjs tool, no types
// @ts-expect-error plain .mjs tool, no types
import { borderDrawn, greyBand } from '../testbed/lib/store-shots.mjs';
// @ts-expect-error plain .mjs tool, no types
import { creditsProblem, cropProblems, cropOf, creditsBand, kindOf, KIND, RAW_SIZE } from './phone.mjs';

describe('phone store shots keep the credits', () => {
  const map = { w: 1206, h: 2622, credits: [0.62, 0.66] };
  it('a crop that holds the credit row passes, one that cuts it is refused', () => {
    expect(creditsProblem('part', [0, 0.7], map)).toBeNull();
    expect(creditsProblem('part', [0, 0.64], map)).toMatch(/cuts the Mapbox logo and credit line/);   // the foot cut through the row
    expect(creditsProblem('part', [0.63, 0.9], map)).toMatch(/cuts the Mapbox logo/);                // the head cut
    expect(creditsProblem('part', [0.62, 0.66], map)).toBeNull();
  });
  it('a screen with no map needs nothing; a missing entry is refused, never taken for "no map"', () => {
    expect(creditsProblem('rules', [0.2, 0.5], { w: 1, h: 1, credits: null })).toBeNull();
    expect(creditsProblem('x', [0, 1], undefined)).toMatch(/no frames.json entry/);
    expect(creditsProblem('x', [0, 1], { w: 1, h: 1 })).toMatch(/no frames.json entry/);
    expect(creditsProblem('x', [0, 1], { w: 1, h: 1, credits: [0.9, 0.8] })).toMatch(/not inside/);
  });
  it('every composed part is judged against its own capture', () => {
    const parts = [{ label: 'a', crop: [0, 0.7] }, { label: 'b', crop: [0.1, 0.5] }];
    expect(cropProblems(parts, [map, { w: 1, h: 1, credits: null }])).toEqual([]);
    expect(cropProblems(parts, [map, map]).length).toBe(1);
  });
  it('the crop is the phone kind\'s own `at`, else the web\'s from..to', () => {
    expect(cropOf({ from: 0, to: 0.4, at: { ios: [0, 0.7], iphone63: [0, 0.5] } }, 'ios')).toEqual([0, 0.7]);
    expect(cropOf({ from: 0.1, to: 0.4 }, 'and')).toEqual([0.1, 0.4]);
  });
  it('the row is the credit line and the logo with a margin, as fractions', () => {
    expect(creditsBand([{ y0: 1600, y1: 1650 }, { y0: 1640, y1: 1700 }], 2622, 10)).toEqual([0.6064, 0.6522]);
    expect(creditsBand([null, undefined], 2622)).toBeNull();
  });
  it('targets map to the kept devices\' sizes: App Store sizes from the iPhone simulator, Play from the Pixel', () => {
    expect(kindOf('phone')).toBe('and'); expect(kindOf('iphone69')).toBe('ios'); expect(kindOf('iphone63')).toBe('ios');
    expect(() => kindOf('ipad13')).toThrow(/no phone kind/);
    expect(RAW_SIZE.ios).toEqual([1206, 2622]); expect(RAW_SIZE.and).toEqual([1080, 2400]);
    const shape = (s: number[]) => s[0] / s[1];
    expect(Math.abs(shape(RAW_SIZE.ios) - 1320 / 2868)).toBeLessThan(0.001);          // the 6.9" frame has the 6.3" screen's shape
    const { targets } = JSON.parse(fs.readFileSync(path.join(__dirname, '../store-shots.json'), 'utf8'));
    for (const t of Object.values(targets) as { raw: string }[]) expect(Object.keys(KIND)).toContain(t.raw);
  });
  it('a credit card covered by a sheet or the keyboard is not counted: its ink border must be in the picture', () => {
    const W = 200, H = 100, px = Buffer.alloc(W * H * 3, 255);
    const img = { w: W, h: H, ch: 3, px };
    const box = { x0: 20, x1: 180, y0: 40, y1: 60 };
    expect(borderDrawn(img, box)).toBe(false);                                   // white sheet over it: no border
    for (let x = 20; x < 180; x++) { const i = (40 * W + x) * 3; px[i] = px[i + 1] = px[i + 2] = 20; }   // the card's top border
    expect(borderDrawn(img, box)).toBe(true);
    expect(borderDrawn(img, { x0: 20, x1: 180, y0: 98, y1: 120 })).toBe(false);  // off the picture
  });
  it('a map picture ending in the grey out-of-coverage slab is refused (the camera must move north)', () => {
    const W = 100, H = 400, px = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 3, grey = y >= 200; px[o] = grey ? 140 : 200; px[o + 1] = grey ? 146 : 215; px[o + 2] = grey ? 139 : 195; }
    const img = { w: W, h: H, ch: 3, px };
    expect(greyBand(img, 50, 399)).toEqual([200, 239]);
    expect(greyBand(img, 50, 190)).toBeNull();                                    // a map with no slab above its credit row passes
  });
});
