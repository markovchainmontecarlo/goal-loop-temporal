// npm run goal -- start <goalDir> [--provider scripted|claude] [--script <file>] [--rounds N] [--permission-mode <mode>]
// npm run goal -- result <workflowId>
import { Client, Connection } from '@temporalio/client';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { TASK_QUEUE, type GoalInput, type Provider } from './contract.ts';
import type { goalLoop } from './workflow.ts';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    provider: { type: 'string', default: 'scripted' },
    script: { type: 'string' },
    rounds: { type: 'string', default: '3' },
    'permission-mode': { type: 'string', default: 'bypassPermissions' },
  },
});
const [command, target] = positionals;
const usage = 'usage: npm run goal -- start <goalDir> [--provider scripted|claude] [--script <file>] [--rounds N] [--permission-mode <mode>]\n       npm run goal -- result <workflowId>';
if (!target || (command !== 'start' && command !== 'result')) {
  console.error(usage);
  process.exit(2);
}

const connection = await Connection.connect({ address: process.env.TEMPORAL_ADDRESS ?? 'localhost:7233' });
const client = new Client({ connection });
try {
  if (command === 'start') {
    const goalDir = resolve(target);
    let provider: Provider;
    if (values.provider === 'claude') provider = { kind: 'claude', permissionMode: values['permission-mode'] };
    else if (values.provider === 'scripted' && values.script) provider = { kind: 'scripted', script: resolve(values.script) };
    else throw new Error(`--provider must be scripted (with --script <file>) or claude\n${usage}`);
    const rounds = Number(values.rounds);
    if (!Number.isInteger(rounds) || rounds < 0) throw new Error('--rounds must be a whole number');
    const input: GoalInput = { goalDir, goal: await readFile(resolve(goalDir, 'GOAL.md'), 'utf8'), rounds, provider };
    const workflowId = `goal-${basename(goalDir)}-${randomUUID().slice(0, 8)}`;
    await client.workflow.start<typeof goalLoop>('goalLoop', { taskQueue: TASK_QUEUE, workflowId, args: [input] });
    console.log(workflowId);
  } else {
    const result = await client.workflow.getHandle<typeof goalLoop>(target).result();
    console.log(JSON.stringify(result, null, 2));
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await connection.close();
}
