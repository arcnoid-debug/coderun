import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runCode, SandboxBusyError } from '../src/runner.ts';

test('a full queue refuses extra runs', async () => {
  const runs = Array.from({ length: 24 }, () => runCode('bash', 'true', ''));
  const settled = await Promise.allSettled(runs);
  const refused = settled.filter((one) => one.status === 'rejected');
  assert.equal(refused.length, 1);
  assert.ok(refused[0]?.reason instanceof SandboxBusyError);
});
