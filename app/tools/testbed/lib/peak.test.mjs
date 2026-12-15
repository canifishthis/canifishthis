import assert from 'node:assert/strict';
import { test } from 'node:test';
import { overallPeak, parsePeak, sampleOf, samplerScript } from './peak.mjs';

const S = (t, data, cache, cc, ext, app, rel, bg) => `S ${t} ${data} ${cache} ${cc} ${ext} ${app} ${rel} ${bg}`;

test('a sample is Android\'s split: cache out of the data folder, external into user data', () => {
  assert.deepEqual(sampleOf(S(10, 1000, 30, 20, 100, 80, 700, 100)),
    { t: 10, app: 80, user: 1050, cache: 50, ext: 100, release: 700, bg: 100, total: 1180 });
  assert.throws(() => sampleOf('S 1 2 3'), /not a sample line/);
});

test('phases split at the marks; the peak names its phase and how long after the mark', () => {
  const ph = parsePeak(['M 5 steady', S(6, 100, 0, 0, 0, 10, 90, 0), 'M 10 download', S(11, 300, 0, 0, 50, 10, 200, 50),
                        S(12, 500, 0, 0, 0, 10, 480, 0), S(13, 400, 0, 0, 0, 10, 380, 0), 'M 20 staged', S(21, 380, 0, 0, 0, 10, 380, 0)].join('\n'));
  assert.deepEqual(ph.map((p) => p.label), ['steady', 'download', 'staged']);
  assert.equal(ph[1].last.total, 410);
  const top = overallPeak(ph);
  assert.equal(top.label, 'download'); assert.equal(top.sample.total, 510); assert.equal(top.after, 2);
});

test('the sampler reads the three folders of one app and writes to the one log', () => {
  const s = samplerScript('a.b');
  for (const w of ['/data/data/a.b/cache', '/sdcard/Android/data/a.b/files/bg-download', '/data/data/a.b/files/release', '>> /data/local/tmp/peak.log'])
    assert.ok(s.includes(w), w);
});
