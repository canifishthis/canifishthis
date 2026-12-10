// (T1131) CHROME_FLAGS: extra headless-Chrome flags (software GL on the store-shots runner); nothing by default
import { mkdtempSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs tool, no types
import { extraFlags, open } from './cdp.mjs';

describe('extraFlags', () => {
  it('is empty without CHROME_FLAGS', () => expect(extraFlags({})).toEqual([]));
  it('splits on spaces and keeps only flags', () =>
    expect(extraFlags({ CHROME_FLAGS: ' --use-gl=angle  --use-angle=swiftshader junk ' })).toEqual(['--use-gl=angle', '--use-angle=swiftshader']));
});

describe('open: the launch deadline (T1493)', () => {
  it('names the launch stage and kills a Chrome that never says "DevTools listening"', async () => {
    const fake = join(mkdtempSync(join(tmpdir(), 'cdp-test-')), 'chrome');
    writeFileSync(fake, '#!/bin/sh\nexec sleep 30\n');
    chmodSync(fake, 0o755);
    const t0 = Date.now();
    await expect(open('about:blank', { chrome: fake, launchMs: 300 })).rejects.toThrow(/launch: .*did not print "DevTools listening" within 300 ms/);
    expect(Date.now() - t0).toBeLessThan(5000);
  });
});
