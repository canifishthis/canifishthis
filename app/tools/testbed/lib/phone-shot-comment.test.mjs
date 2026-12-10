import test from 'node:test';
import assert from 'node:assert/strict';
import { commentBody, MARKER } from './phone-shot-comment.mjs';

const base = { sha: 'abcdef0123', build: 'abcdef0 clean', mode: 'full', result: 'pass', crashes: [], timesMs: { build: 600000, run: 90000, upload: 5000 },
  shots: [{ title: 'Map', url: 'https://x/a.png' }, { title: 'Spot', url: 'https://x/b.png' }, { title: 'Water', url: 'https://x/c.png' }], video: 'https://x/v.mp4', steps: [] };

test('starts with the marker, names the build and the times', () => {
  const b = commentBody(base);
  assert.ok(b.startsWith(MARKER));
  assert.match(b, /abcdef0, full build/);
  assert.match(b, /build 600 s, scenario 90 s, upload 5 s/);
  assert.match(b, /Native crash or ANR in logcat: none/);
  assert.match(b, /\[phone-shot\.mp4\]\(https:\/\/x\/v\.mp4\)/);
  assert.equal((b.match(/<img /g) ?? []).length, 3);
});
test('a crash and a failed step make it a FAIL comment with their lines', () => {
  const b = commentBody({ ...base, result: 'fail', crashes: ['Fatal signal 11 (SIGSEGV)'], steps: [{ title: 'Add spot', result: 'fail', error: 'no pin' }] });
  assert.match(b, /FAIL/);
  assert.match(b, /YES/);
  assert.match(b, /SIGSEGV/);
  assert.match(b, /failed step: Add spot: no pin/);
});
