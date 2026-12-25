import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatResult } from '../src/format.ts';

const step = { stdout: '', stderr: '', exitCode: 0, timedOut: false, ms: 12 };

test('stays within the Discord message limit', () => {
  const noisy = { ...step, stdout: 'a'.repeat(9000), stderr: '```'.repeat(3000) };
  const message = formatResult('C', 'x'.repeat(4000), { compile: noisy, run: noisy });
  assert.ok(message.length <= 2000);
});

test('reports compile and run time separately', () => {
  const message = formatResult('C', 'code', { compile: { ...step, ms: 1500 }, run: step });
  assert.match(message, /\*\*Compile\*\* ✅ `1\.50 s` · \*\*Run\*\* ✅ `12\.0 ms`/);
});

test('output cannot close its code block, however many backticks it prints', () => {
  for (let count = 3; count <= 9; count++) {
    const message = formatResult('C', 'code', { run: { ...step, stdout: '`'.repeat(count) } });
    assert.equal(message.match(/```/g)?.length, 4, `${count} backticks`);
  }
});
