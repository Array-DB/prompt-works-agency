import test from 'node:test';
import assert from 'node:assert/strict';
import { frameWidth, bannerLayout, inputWidth, hotkeyText } from '../src/ui/layout.js';
test('frame, input and shortcut budgets fit narrow and wide terminals', () => {
  for (let cols = 30; cols <= 240; cols++) {
    const w = frameWidth(cols);
    assert.ok(w <= cols - 2);
    assert.ok(inputWidth(w) + 6 <= w);
    assert.ok(hotkeyText(w).length + 1 <= w);
    const layout = bannerLayout(w, 36);
    if (layout === 'compact') assert.ok(w >= 38);
    if (layout === 'wide') assert.ok(w >= 88);
  }
});
test('shrinking and expanding selects appropriate layouts without a minimum-width overflow', () => {
  assert.deepEqual([100, 78, 45, 32, 30, 78, 100].map(c => bannerLayout(frameWidth(c), 36)), ['wide','compact','compact','tiny','tiny','compact','wide']);
  assert.equal(frameWidth(24), 22);
});
