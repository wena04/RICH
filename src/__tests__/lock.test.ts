import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseLockSettings, shouldLock } from '../features/security/lock';

describe('App lock', () => {
  const on = { enabled: true, afterSeconds: 60 };
  it('locks on launch only when it is on and the phone can verify the person', () => {
    assert.equal(shouldLock(on, true, null), true);
    assert.equal(shouldLock(on, false, null), false); // no passcode any more: never lock them out
    assert.equal(shouldLock({ ...on, enabled: false }, true, null), false);
  });

  it('locks after the chosen time away, and not for a system prompt (no time away)', () => {
    assert.equal(shouldLock(on, true, 59_000), false);
    assert.equal(shouldLock(on, true, 60_000), true);
    assert.equal(shouldLock({ ...on, afterSeconds: 0 }, true, 1), true);
    assert.equal(shouldLock({ ...on, afterSeconds: 0 }, true, 0), false);
  });

  it('reads the stored settings, ignoring unknown values', () => {
    assert.deepEqual(parseLockSettings('1', '300'), { enabled: true, afterSeconds: 300 });
    assert.deepEqual(parseLockSettings(null, '42'), { enabled: false, afterSeconds: 0 });
  });
});
