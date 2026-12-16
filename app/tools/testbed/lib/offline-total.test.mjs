import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pageRows, pageTotalMb, within } from './offline-total.mjs';

describe('the Offline maps total read from the screen', () => {
  it('the total from the spoken line or from its two words; no total is an error', () => {
    assert.equal(pageTotalMb(['Offline maps', 'Storage used: 610.0 MB']), 610);
    assert.equal(pageTotalMb(['Storage used', '588.3 MB']), 588.3);
    assert.equal(pageTotalMb(['Storage used', '1,266.4 MB']), 1266.4);   // a thousand has a comma
    assert.equal(pageTotalMb(['Storage used: 1,266.4 MB']), 1266.4);
    assert.throws(() => pageTotalMb(['Offline maps']), /no "Storage used" total/);
  });
  it('the rows are their spoken names and sizes', () => {
    assert.deepEqual(pageRows(['Map cache: 58.0 MB. Pictures of places you looked at.', 'Storage used: 610.0 MB', 'Run timing: 5.8 MB. Kept for offline use.', 'Satellite: 1,034.5 MB. Left.']),
      [{ name: 'Map cache', mb: 58 }, { name: 'Run timing', mb: 5.8 }, { name: 'Satellite', mb: 1034.5 }]);
  });
  it('within 1 MB passes and says the gap; over it is an error with both numbers', () => {
    assert.ok(Math.abs(within(610, 610.6) - 0.6) < 1e-9);
    assert.throws(() => within(610, 612), /page says 610.0 MB, the phone's folders hold 612.0 MB: 2.0 MB apart/);
  });
});
