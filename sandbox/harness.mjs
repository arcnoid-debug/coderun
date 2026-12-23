import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { constants } from 'node:os';
import { json } from 'node:stream/consumers';

const DRAIN_MS = 200;
const USER = { uid: 10002, gid: 10002 };

function capture(stream, limit) {
  const chunks = [];
  let size = 0;
  let truncated = false;
  stream.on('data', (chunk) => {
    const kept = chunk.subarray(0, limit - size);
    truncated ||= kept.length < chunk.length;
    size += kept.length;
    if (kept.length) chunks.push(kept);
  });
  return () => Buffer.concat(chunks).toString() + (truncated ? '\n[output truncated]' : '');
}

function killAll() {
  try {
    process.kill(-1, 'SIGKILL');
  } catch {
    return;
  }
}

function killGroup(pid) {
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    return;
  }
}

function oomKills() {
  try {
    return Number(
      /^oom_kill (\d+)/m.exec(readFileSync('/sys/fs/cgroup/memory.events', 'utf8'))?.[1] ?? 0,
    );
  } catch {
    return 0;
  }
}

function toExitCode(code, signal) {
  return code ?? 128 + constants.signals[signal];
}

function execute([command, ...args], input, timeoutMs, outputLimit) {
  return new Promise((resolve) => {
    const oomBefore = oomKills();
    const started = performance.now();
    const child = spawn(command, args, { ...USER, detached: true });
    const stdout = capture(child.stdout, outputLimit);
    const stderr = capture(child.stderr, outputLimit);
    let ms = 0;
    let timedOut = false;
    let exitCode = null;
    let failure = '';

    const timer = setTimeout(() => {
      timedOut = true;
      killGroup(child.pid);
    }, timeoutMs);

    child.on('error', (error) => {
      failure = error.message;
      exitCode = 127;
    });

    child.on('exit', (code, signal) => {
      ms = performance.now() - started;
      exitCode = timedOut ? null : toExitCode(code, signal);
      clearTimeout(timer);
      killAll();
      setTimeout(() => {
        child.stdout.destroy();
        child.stderr.destroy();
      }, DRAIN_MS).unref();
    });

    child.on('close', () => {
      clearTimeout(timer);
      const oom = oomKills() > oomBefore ? '\n[out of memory]' : '';
      resolve({
        stdout: stdout(),
        stderr: stderr() + failure + oom,
        exitCode,
        timedOut,
        ms: Math.round(ms),
      });
    });

    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}

async function runJob({ language, code, input, limits }) {
  writeFileSync(language.file, code);
  const result = {};
  if (language.compile) {
    result.compile = await execute(language.compile, '', limits.compileMs, limits.outputBytes);
    if (result.compile.exitCode !== 0) return result;
  }
  result.run = await execute(language.run, input, limits.runMs, limits.outputBytes);
  return result;
}

process.stdout.write(JSON.stringify(await runJob(await json(process.stdin))));
