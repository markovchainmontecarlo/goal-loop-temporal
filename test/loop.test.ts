// Provider-free tests: a real local Temporal server, the real Workflow and Activities, and the scripted
// provider working on a temporary copy of the sample.
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { bundleWorkflowCode, DefaultLogger, Runtime, Worker, type WorkflowBundleWithSourceMap } from '@temporalio/worker';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as activities from '../src/activities.ts';
import type { AssessReport, GoalInput, GoalResult, TurnRequest } from '../src/contract.ts';

// Keep Worker logs to warnings so test output stays readable.
Runtime.install({ logger: new DefaultLogger('WARN') });

const sample = fileURLToPath(new URL('../examples/slugify/', import.meta.url));
let env: TestWorkflowEnvironment;
let workflowBundle: WorkflowBundleWithSourceMap;

before(async () => {
  env = await TestWorkflowEnvironment.createLocal({ server: { startupTimeout: '60 seconds' } });
  workflowBundle = await bundleWorkflowCode({
    workflowsPath: fileURLToPath(new URL('../src/workflow.ts', import.meta.url)),
    logger: new DefaultLogger('WARN'),
  });
});
after(() => env?.teardown());

async function copySample(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'goal-loop-'));
  await cp(sample, dir, { recursive: true });
  return dir;
}

const checkPasses = (dir: string) => {
  try {
    execFileSync(process.execPath, ['--test', 'test/*.test.js'], { cwd: dir, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};

/** Run one goal to completion. `script` names a sample script or is a script object; `assess` may wrap the real Activity. */
async function runGoal(script: string | object, rounds: number, opts: { workTimeoutMs?: number; assess?: typeof activities.assess } = {}) {
  const goalDir = await copySample();
  if (typeof script === 'object') {
    await writeFile(join(goalDir, 'scripts', 'custom.json'), JSON.stringify(script));
    script = 'custom.json';
  }
  const taskQueue = `test-${Math.random().toString(36).slice(2)}`;
  const worker = await Worker.create({
    connection: env.nativeConnection,
    taskQueue,
    workflowBundle,
    activities: { work: activities.work, assess: opts.assess ?? activities.assess },
  });
  const input: GoalInput = {
    goalDir,
    goal: await readFile(join(goalDir, 'GOAL.md'), 'utf8'),
    rounds,
    provider: { kind: 'scripted', script: join(goalDir, 'scripts', script) },
    workTimeoutMs: opts.workTimeoutMs,
  };
  const handle = await env.client.workflow.start('goalLoop', { taskQueue, workflowId: taskQueue, args: [input] });
  const result: GoalResult = await worker.runUntil(handle.result());
  const history = (await handle.fetchHistory()).events ?? [];
  return { goalDir, result, history };
}

type Event = NonNullable<Awaited<ReturnType<typeof runGoal>>['history']>[number];
const decode = (e: Event): TurnRequest =>
  JSON.parse(Buffer.from(e.activityTaskScheduledEventAttributes!.input!.payloads![0].data!).toString());
const scheduled = (history: Event[]) =>
  history
    .filter((e) => e.activityTaskScheduledEventAttributes)
    .map((e) => ({ id: Number(e.eventId), type: e.activityTaskScheduledEventAttributes!.activityType!.name!, activityId: e.activityTaskScheduledEventAttributes!.activityId!, req: decode(e) }));
const startedAttempts = (history: Event[]) => history.filter((e) => e.activityTaskStartedEventAttributes).map((e) => e.activityTaskStartedEventAttributes!.attempt);

test('achieved and exhausted outcomes are decided by the independent check', async () => {
  const achieved = await runGoal('achieved.json', 3);
  assert.equal(achieved.result.outcome, 'achieved');
  assert.equal(achieved.result.rounds, 1);
  assert.equal(achieved.result.assessments, 2);
  assert.ok(checkPasses(achieved.goalDir));
  assert.deepEqual(await readdir(achieved.result.evidenceDir), ['turn-1-assess', 'turn-2-work', 'turn-3-assess']);
  assert.match(await readFile(join(achieved.result.evidenceDir, 'turn-3-assess', 'prompt.md'), 'utf8'), /- Round 1: Implemented slugify/);

  const exhausted = await runGoal('exhausted.json', 2);
  assert.equal(exhausted.result.outcome, 'exhausted');
  assert.equal(exhausted.result.rounds, 2);
  assert.equal(exhausted.result.assessments, 3);
  assert.ok(!checkPasses(exhausted.goalDir));
});

test('rounds 0 runs a single assessment and no work', async () => {
  const { result, history } = await runGoal('achieved.json', 0);
  assert.equal(result.outcome, 'exhausted');
  assert.equal(result.assessments, 1);
  assert.deepEqual(scheduled(history).map((s) => s.type), ['assess']);
});

/** Shared assertions for an interrupted first work turn followed by assessment and repair. */
async function assertInterruption(script: string | object, workTimeoutMs?: number) {
  const pidsAtAssessment: Array<{ pid: number; alive: boolean }> = [];
  const assess = async (req: TurnRequest) => {
    // Observe, at the moment the next assessment starts, whether anything the interrupted turn started still runs.
    for (const a of req.unsettled) {
      for (const f of (await readdir(a.evidenceDir)).filter((f) => f.endsWith('.pid'))) {
        const pid = Number(await readFile(join(a.evidenceDir, f), 'utf8'));
        let alive = true;
        try { process.kill(pid, 0); } catch { alive = false; }
        pidsAtAssessment.push({ pid, alive });
      }
    }
    return activities.assess(req);
  };
  const { result, history } = await runGoal(script, 2, { workTimeoutMs, assess });
  const acts = scheduled(history);
  assert.deepEqual(acts.map((a) => a.type), ['assess', 'work', 'assess', 'work', 'assess']);
  // Temporal did not retry the interrupted turn: every Activity started exactly once, at attempt 1.
  assert.ok(startedAttempts(history).every((n) => n === 1));
  const failedWork = acts[1];
  const failed = history.filter((e) => e.activityTaskFailedEventAttributes);
  assert.equal(failed.length, 1);
  assert.equal(Number(failed[0].activityTaskFailedEventAttributes!.scheduledEventId), failedWork.id);
  // The assessment between the failed turn and the next work turn received the attempt's identity and evidence.
  const [attempt] = acts[2].req.unsettled;
  assert.equal(attempt.activityId, failedWork.activityId);
  assert.equal(attempt.runId, history[0].workflowExecutionStartedEventAttributes!.originalExecutionRunId);
  assert.equal(attempt.attempt, 1);
  assert.equal(attempt.evidenceDir, failedWork.req.evidenceDir);
  assert.ok((await readdir(attempt.evidenceDir)).includes('work.log'), 'partial evidence retained');
  assert.match(await readFile(join(acts[2].req.evidenceDir, 'prompt.md'), 'utf8'), new RegExp(attempt.activityId));
  assert.ok(acts[2].id > failedWork.id && acts[3].id > acts[2].id);
  // That assessment settled it by observation, so the second work turn ran without it and the goal was achieved.
  const settled = JSON.parse(await readFile(join(acts[2].req.evidenceDir, 'report.json'), 'utf8')) as AssessReport;
  assert.equal(settled.effects[0].state, 'settled');
  assert.deepEqual(acts[3].req.unsettled, []);
  assert.equal(result.outcome, 'achieved');
  return { attempt, pidsAtAssessment };
}

test('a hanging work turn is stopped at its deadline, not retried, and observed before work repeats', async () => {
  const { attempt, pidsAtAssessment } = await assertInterruption('interrupted.json', 3000);
  assert.match(attempt.failure, /exceeded 3000 ms/);
  assert.equal(pidsAtAssessment.length, 1);
  assert.equal(pidsAtAssessment[0].alive, false, 'provider child stopped before the next assessment');
});

test('a failing work turn is not retried and is observed before work repeats', async () => {
  const script = JSON.parse(await readFile(join(sample, 'scripts', 'interrupted.json'), 'utf8'));
  script.work[0].then = 'fail';
  const { attempt } = await assertInterruption(script);
  assert.match(attempt.failure, /scripted failure in round 1/);
});

test('an unsettled interrupted attempt prevents achievement until an assessment settles it', async () => {
  // The assessor claims achievement but leaves the attempt uncertain: the run must not end achieved.
  const uncertain = async (req: TurnRequest): Promise<AssessReport> => {
    const real = await activities.assess(req);
    return { ...real, decision: req.unsettled.length ? 'achieved' : real.decision, effects: req.unsettled.map((a) => ({ id: a.id, state: 'uncertain', observation: 'could not tell' })) };
  };
  const refused = await runGoal('interrupted.json', 1, { workTimeoutMs: 3000, assess: uncertain });
  assert.equal(refused.result.outcome, 'exhausted');
  assert.equal(refused.result.unsettled.length, 1);
  assert.match(refused.result.summary, /Achievement refused/);

  // The same claim with the attempt settled by observation is accepted.
  const settling = async (req: TurnRequest): Promise<AssessReport> => {
    const real = await activities.assess(req);
    return { ...real, decision: req.unsettled.length ? 'achieved' : real.decision, effects: req.unsettled.map((a) => ({ id: a.id, state: 'settled', observation: 'read evidence; nothing running' })) };
  };
  const accepted = await runGoal('interrupted.json', 1, { workTimeoutMs: 3000, assess: settling });
  assert.equal(accepted.result.outcome, 'achieved');
  assert.deepEqual(accepted.result.unsettled, []);
});
