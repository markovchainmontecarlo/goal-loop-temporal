// Credential-free provider. The worker follows a JSON script; the assessor runs the goal's real check,
// so achievement is decided by that check, not by the script.
import { appendFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { ProviderTurn } from '../activities.ts';
import type { AssessReport, Effect, InterruptedAttempt, WorkReport } from '../contract.ts';
import { run } from '../process.ts';

type Script = {
  check: string[]; // command run in the goal directory; exit 0 means the goal's evidence holds
  work: Array<{
    summary: string;
    write?: Record<string, string>; // path relative to the goal directory -> file content
    then?: 'fail' | 'hang'; // interrupt the turn after writing
  }>;
};

export async function runTurn({ req, signal }: ProviderTurn): Promise<AssessReport | WorkReport> {
  if (req.provider.kind !== 'scripted') throw new Error('scripted provider selected without a script');
  const script: Script = JSON.parse(await readFile(req.provider.script, 'utf8'));
  return req.role === 'work' ? work(script, req.round, req.goalDir, req.evidenceDir, signal) : assess(script, req.unsettled, req.goalDir, req.evidenceDir, signal);
}

async function work(script: Script, round: number, goalDir: string, evidenceDir: string, signal: AbortSignal): Promise<WorkReport> {
  const step = script.work[round - 1];
  if (!step) return { summary: `The script has no step for round ${round}; nothing changed.`, changes: [], verification: [] };
  const changes = Object.keys(step.write ?? {});
  for (const [file, content] of Object.entries(step.write ?? {})) {
    await mkdir(dirname(join(goalDir, file)), { recursive: true });
    await writeFile(join(goalDir, file), content);
  }
  await writeFile(join(evidenceDir, 'work.log'), `round ${round}: ${step.summary}\nwrote: ${changes.join(', ') || '(nothing)'}\n`);
  if (step.then === 'fail') throw new Error(`scripted failure in round ${round} after writing ${changes.join(', ') || 'nothing'}`);
  // A child that never exits; the work Activity's deadline or cancellation must stop it.
  if (step.then === 'hang') await run(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { cwd: goalDir, evidenceDir, name: 'hang', signal });
  await appendFile(join(goalDir, 'HANDOFF.md'), `\n- Round ${round}: ${step.summary}\n`);
  return { summary: step.summary, changes, verification: [] };
}

async function assess(script: Script, unsettled: InterruptedAttempt[], goalDir: string, evidenceDir: string, signal: AbortSignal): Promise<AssessReport> {
  const effects = await Promise.all(unsettled.map(observe));
  const [command, ...args] = script.check;
  const { code } = await run(command, args, { cwd: goalDir, evidenceDir, name: 'check', signal });
  const passed = code === 0;
  return {
    decision: passed ? 'achieved' : 'continue',
    summary: `Check \`${script.check.join(' ')}\` ${passed ? 'passed' : `failed with exit code ${code}`}; output in ${evidenceDir}/check.stdout.`,
    remaining: passed ? [] : ['Make the check pass.'],
    nextWork: passed ? '' : 'Fix the implementation so the check passes.',
    effects,
  };
}

/** Settle an interrupted attempt only after reading its evidence and seeing that no process it started is still running. */
async function observe(attempt: InterruptedAttempt): Promise<Effect> {
  let files: string[];
  try {
    files = await readdir(attempt.evidenceDir);
  } catch (err) {
    return { id: attempt.id, state: 'uncertain', observation: `Cannot read ${attempt.evidenceDir}: ${err}` };
  }
  const notes: string[] = [`Evidence files: ${files.join(', ')}.`];
  let running = false;
  for (const file of files.filter((f) => f.endsWith('.pid'))) {
    const pid = Number(await readFile(join(attempt.evidenceDir, file), 'utf8'));
    const alive = isAlive(pid);
    running ||= alive;
    notes.push(`pid ${pid} (${file}) ${alive ? 'is still running' : 'is not running'}.`);
  }
  for (const file of ['work.log', 'failure.txt'].filter((f) => files.includes(f))) {
    notes.push(`${file}: ${(await readFile(join(attempt.evidenceDir, file), 'utf8')).trim()}`);
  }
  return { id: attempt.id, state: running ? 'uncertain' : 'settled', observation: notes.join(' ') };
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err: any) {
    return err.code === 'EPERM';
  }
}
