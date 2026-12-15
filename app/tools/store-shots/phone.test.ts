// T1421: the phone store set keeps the Mapbox logo and the printed credit line in every map picture; a crop that cuts them is refused.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs'; import path from 'node:path';
// @ts-expect-error plain .mjs tool, no types
// @ts-expect-error plain .mjs tool, no types
import { wordsDrawn, greyBand } from '../testbed/lib/store-shots.mjs';
// @ts-expect-error plain .mjs tool, no types
import { creditsProblem, cropProblems, cropOf, creditsBand, kindOf, KIND, RAW_SIZE, phoneEntry } from './phone.mjs';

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
  it('credit words covered by a sheet or the keyboard are not counted: the letters and their halo must be in the picture (T1567)', () => {
    const W = 200, H = 100, px = Buffer.alloc(W * H * 3, 255);
    const img = { w: W, h: H, ch: 3, px };
    const box = { x0: 20, x1: 180, y0: 40, y1: 60 };
    expect(wordsDrawn(img, box)).toBe(false);                                    // white sheet over it: no ink
    for (let x = 20; x < 180; x++) if (x % 6 < 3) for (let y = 44; y < 56; y++) { const i = (y * W + x) * 3; px[i] = px[i + 1] = px[i + 2] = 20; }   // letters on the paper halo
    expect(wordsDrawn(img, box)).toBe(true);
    expect(wordsDrawn(img, { x0: 20, x1: 180, y0: 98, y1: 120 })).toBe(false);  // off the picture
  });
  it('a map picture ending in the grey out-of-coverage slab is refused (the camera must move north)', () => {
    const W = 100, H = 400, px = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 3, grey = y >= 200; px[o] = grey ? 140 : 200; px[o + 1] = grey ? 146 : 215; px[o + 2] = grey ? 139 : 195; }
    const img = { w: W, h: H, ch: 3, px };
    expect(greyBand(img, 50, 399)).toEqual([200, 239]);
    expect(greyBand(img, 50, 190)).toBeNull();                                    // a map with no slab above its credit row passes
  });
});

describe('the capture says what a scene is (T1421 review)', () => {
  const zlib = require('node:zlib'), os = require('node:os');
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const png = (w: number, h: number, paint: (x: number, y: number) => number[]) => {
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3, p = paint(x, y); raw[o] = p[0]; raw[o + 1] = p[1]; raw[o + 2] = p[2]; }
    const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  };
  // a light page; with a credit card (ink top border, light fill) at y 1500..1560 when `card`
  const page = (card: boolean) => png(1206, 2622, (x, y) => (card && y === 1500 && x > 20 && x < 1180 ? [20, 20, 20] : [235, 240, 225]));
  const box = { x0: 60, x1: 1140, y0: 1500, y1: 1560 };
  async function run(scene: string, opts: { map: unknown }, node: unknown, card: boolean) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-cap-'));
    process.env.STORE_PHONE_RAW = dir;
    const lib = await import('../testbed/lib/store-shots.mjs?' + Math.random());
    const h = { kind: 'ios', d: { screenshot: (f: string) => fs.writeFileSync(f, page(card)) }, creditsBox: async () => node };
    return { lib, h, dir, go: () => lib.capture(h, scene, opts) };
  }
  it('a map scene with no credits node, or a card not drawn in the picture, fails (W46)', async () => {
    expect((await (await run('01-map', { map: true }, null, false)).go().catch((e: Error) => e.message))).toMatch(/not on the screen/);
    expect((await (await run('01-map', { map: true }, box, false)).go().catch((e: Error) => e.message))).toMatch(/not on the screen/);   // node there, card covered
    expect((await (await run('01-map', { map: true }, box, true)).go()).credits).not.toBeNull();
  });
  it('"auto" is gone; a no-map scene that shows a card is refused; covered and false take none', async () => {
    expect((await (await run('x', { map: 'auto' }, null, false)).go().catch((e: Error) => e.message))).toMatch(/say whether it is a map frame/);
    expect((await (await run('18', { map: false }, box, true)).go().catch((e: Error) => e.message))).toMatch(/not what it says/);
    expect((await (await run('18', { map: false }, null, false)).go()).credits).toBeNull();
    expect((await (await run('06', { map: 'covered' }, box, false)).go()).credits).toBeNull();
  });
  it('a dark map cannot fake the words: no light halo in the row', () => {
    const W = 200, H = 100, px = Buffer.alloc(W * H * 3, 20);
    expect(wordsDrawn({ w: W, h: H, ch: 3, px }, { x0: 20, x1: 180, y0: 40, y1: 60 })).toBe(false);
  });
  it('a failed scene leaves no old picture or entry, and --phone needs the entry', async () => {
    const r = await run('01-map', { map: true }, box, true);
    await r.go();
    const f = path.join(r.dir, 'frames.json');
    expect(JSON.parse(fs.readFileSync(f, 'utf8'))['ios-01-map']).toBeTruthy();
    r.lib.forget(r.h, '01-map');
    expect(fs.existsSync(path.join(r.dir, 'ios-01-map.png'))).toBe(false);
    expect(JSON.parse(fs.readFileSync(f, 'utf8'))['ios-01-map']).toBeUndefined();
    expect(phoneEntry({ 'ios-01-map': { w: 1 } }, 'ios', '01-map')).toBeTruthy();
    expect(phoneEntry({}, 'ios', '01-map')).toBeUndefined();   // a picture with no entry is stale: not framed
  });
});
