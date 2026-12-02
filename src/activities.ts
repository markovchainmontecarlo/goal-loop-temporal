// The two turn Activities. Each renders its prompt, runs the selected provider in the goal directory
// and retains the turn's evidence under <goalDir>/.goal-loop/<workflowId>/turn-<n>-<role>/.
import { Context } from '@temporalio/activity';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkReport, type AssessReport, type TurnRequest, type WorkReport } from './contract.ts';
import { renderPrompt } from './prompt.ts';
import * as claude from './providers/claude.ts';
import * as scripted from './providers/scripted.ts';

/** What a provider receives for one turn. It must stop its children when `signal` aborts. */
export type ProviderTurn = { req: TurnRequest; prompt: string; signal: AbortSignal };

export async function assess(req: TurnRequest): Promise<AssessReport> {
  return checkReport('assess', await turn(req, Context.current().cancellationSignal));
}

export async function work(req: TurnRequest): Promise<WorkReport> {
  // The turn deadline is enforced here, not by a Temporal timeout, so the provider has stopped and its
  // evidence is flushed before the Workflow learns the turn failed and schedules the next assessment.
  const deadline = AbortSignal.timeout(req.workTimeoutMs ?? 60 * 60 * 1000);
  const signal = AbortSignal.any([Context.current().cancellationSignal, deadline]);
  try {
    return checkReport('work', await turn(req, signal));
  } catch (err) {
    const reason = deadline.aborted ? `work turn exceeded ${req.workTimeoutMs} ms; provider stopped` : String(err);
    await writeFile(join(req.evidenceDir, 'failure.txt'), reason + '\n');
    throw deadline.aborted ? new Error(reason) : err;
  }
}

async function turn(req: TurnRequest, signal: AbortSignal): Promise<unknown> {
  const ctx = Context.current();
  const { workflowExecution, activityId, attempt } = ctx.info;
  await mkdir(req.evidenceDir, { recursive: true });
  await writeFile(
    join(req.evidenceDir, 'attempt.json'),
    JSON.stringify({ ...workflowExecution, activityId, attempt, startedAt: new Date().toISOString() }, null, 2) + '\n',
  );
  const handoff = await readFile(join(req.goalDir, 'HANDOFF.md'), 'utf8').catch(() => undefined);
  const prompt = renderPrompt(req, handoff);
  await writeFile(join(req.evidenceDir, 'prompt.md'), prompt);

  const heartbeat = setInterval(() => ctx.heartbeat(), 5000);
  try {
    const provider = req.provider.kind === 'claude' ? claude : scripted;
    const report = await provider.runTurn({ req, prompt, signal });
    await writeFile(join(req.evidenceDir, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    return report;
  } finally {
    clearInterval(heartbeat);
  }
}
