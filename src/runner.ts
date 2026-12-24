import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { promisify } from 'node:util';
import { type LanguageId, languages } from './languages.ts';

export interface Step {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  ms: number;
}

export interface RunResult {
  compile?: Step;
  run?: Step;
}

const IMAGE = 'coderun-sandbox';
const CONCURRENCY = 3;
const MAX_WAITING = 20;
const OVERHEAD_MS = 20_000;
const MAX_REPLY_BYTES = 2 * 1024 * 1024;
const LIMITS = { compileMs: 30_000, runMs: 10_000, outputBytes: 64 * 1024 };

const SANDBOX_FLAGS = [
  '--rm',
  '-i',
  '--init',
  '--pull=never',
  '--network=none',
  '--log-driver=none',
  '--memory=1g',
  '--memory-swap=1g',
  '--cpus=2',
  '--pids-limit=256',
  '--cap-drop=ALL',
  '--cap-add=SETUID',
  '--cap-add=SETGID',
  '--cap-add=KILL',
  '--security-opt=no-new-privileges',
  '--read-only',
  '--tmpfs=/work:exec,mode=1777,size=256m',
  '--tmpfs=/tmp:exec,mode=1777,size=256m',
  '--user=0:0',
];

export class SandboxBusyError extends Error {
  constructor() {
    super('Sandbox queue is full');
  }
}

let active = 0;
const waiting: (() => void)[] = [];

async function acquire(): Promise<void> {
  if (active < CONCURRENCY) active++;
  else if (waiting.length >= MAX_WAITING) throw new SandboxBusyError();
  else await new Promise<void>((resolve) => waiting.push(resolve));
}

function release(): void {
  const next = waiting.shift();
  if (next) next();
  else active--;
}

function removeContainer(name: string): void {
  spawn('docker', ['rm', '-f', name], { stdio: 'ignore' }).on('error', () => {});
}

async function collect(stream: Readable): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > MAX_REPLY_BYTES) throw new Error('Sandbox produced too much output');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString();
}

function failureMessage(code: number | null, stderr: string): string {
  if (code === 137) return 'Sandbox container was killed, most likely out of memory';
  return `Sandbox failed (docker exit code ${code}): ${stderr.trim()}`;
}

async function runContainer(job: string): Promise<string> {
  const name = `coderun-${randomUUID()}`;
  const child = spawn('docker', ['run', ...SANDBOX_FLAGS, `--name=${name}`, IMAGE]);
  const closed = new Promise<number | null>((resolve, reject) => {
    child.on('error', (error) => reject(new Error(`Could not start docker: ${error.message}`)));
    child.on('close', resolve);
  });
  const abort = () => {
    removeContainer(name);
    child.kill('SIGKILL');
  };
  let expired = false;
  const timer = setTimeout(
    () => {
      expired = true;
      abort();
    },
    LIMITS.compileMs + LIMITS.runMs + OVERHEAD_MS,
  );

  child.stdin.on('error', () => {});
  child.stdin.end(job);

  try {
    const [stdout, stderr, code] = await Promise.all([
      collect(child.stdout),
      collect(child.stderr),
      closed,
    ]);
    if (expired) throw new Error('Sandbox did not finish in time and was removed');
    if (code !== 0) throw new Error(failureMessage(code, stderr));
    return stdout;
  } catch (error) {
    abort();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function assertSandboxReady(): Promise<void> {
  try {
    await promisify(execFile)('docker', ['image', 'inspect', IMAGE]);
  } catch (error) {
    throw new Error(`Docker or the ${IMAGE} image is unavailable`, { cause: error });
  }
}

export async function runCode(
  language: LanguageId,
  code: string,
  input: string,
): Promise<RunResult> {
  const job = JSON.stringify({ language: languages[language], code, input, limits: LIMITS });
  await acquire();
  try {
    return JSON.parse(await runContainer(job)) as RunResult;
  } finally {
    release();
  }
}
