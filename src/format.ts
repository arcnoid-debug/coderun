import type { RunResult, Step } from './runner.ts';

const MESSAGE_BUDGET = 1700;

type Block = { title: string; body: string };

function duration(ms: number): string {
  return ms < 1000 ? `${ms.toFixed(1)} ms` : `${(ms / 1000).toFixed(2)} s`;
}

function status(step: Step): string {
  if (step.timedOut) return '⏱️ timed out';
  if (step.exitCode === 0) return '✅';
  return step.exitCode === null ? '❌ killed' : `❌ exit ${step.exitCode}`;
}

function summary(name: string, step: Step): string {
  return `**${name}** ${status(step)} \`${duration(step.ms)}\``;
}

function outputs(name: string, step: Step): Block[] {
  return [
    { title: `${name} output`, body: step.stdout },
    { title: `${name} errors`, body: step.stderr },
  ].filter((block) => block.body.length > 0);
}

function fence({ title, body }: Block, limit: number): string {
  const safe = body.replace(/``(?=`)/g, '``\u200b');
  const cut = safe.length > limit ? `${safe.slice(0, limit)}\n… truncated` : safe;
  return `**${title}**\n\`\`\`\n${cut}\n\`\`\``;
}

export function formatResult(language: string, code: string, result: RunResult): string {
  const steps = Object.entries({ Compile: result.compile, Run: result.run }).filter(
    (entry): entry is [string, Step] => entry[1] !== undefined,
  );
  const blocks = [
    { title: 'Code', body: code },
    ...steps.flatMap(([name, step]) => outputs(name, step)),
  ];
  const limit = Math.floor(MESSAGE_BUDGET / blocks.length);
  return [
    `**Language** ${language}`,
    ...blocks.map((block) => fence(block, limit)),
    steps.map(([name, step]) => summary(name, step)).join(' · '),
  ].join('\n');
}
