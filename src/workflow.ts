// The whole loop: assess, then (work, assess) until the assessor reports achievement with nothing
// unsettled, or the work allowance is used up.
import { ActivityCancellationType, ActivityFailure, isCancellation, proxyActivities, workflowInfo } from '@temporalio/workflow';
import type * as activities from './activities.ts';
import type { AssessReport, GoalInput, GoalResult, InterruptedAttempt, TurnRequest, WorkReport } from './contract.ts';

const DEFAULT_WORK_TIMEOUT_MS = 60 * 60 * 1000;

export async function goalLoop(input: GoalInput): Promise<GoalResult> {
  const workTimeoutMs = input.workTimeoutMs ?? DEFAULT_WORK_TIMEOUT_MS;
  const { assess } = proxyActivities<typeof activities>({
    startToCloseTimeout: '1 hour',
    heartbeatTimeout: '1 minute',
    // Assessment only observes, so Temporal may retry it.
    retry: { initialInterval: '5 seconds', maximumInterval: '1 minute', maximumAttempts: 5 },
  });
  const { work } = proxyActivities<typeof activities>({
    // The Activity stops the provider at workTimeoutMs itself; this is only a backstop.
    startToCloseTimeout: workTimeoutMs + 60_000,
    heartbeatTimeout: '1 minute',
    // A work turn has effects. Temporal never repeats it; the next assessment observes what happened instead.
    retry: { maximumAttempts: 1 },
    cancellationType: ActivityCancellationType.WAIT_CANCELLATION_COMPLETED,
  });

  const { workflowId, runId } = workflowInfo();
  const evidenceRoot = `${input.goalDir}/.goal-loop/${workflowId}`;
  const unsettled: InterruptedAttempt[] = [];
  let turn = 0;
  let round = 0;
  let assessments = 0;
  let previous: AssessReport | undefined;
  let refusal: string | undefined;
  let latestWork: WorkReport | undefined;

  const request = (role: 'assess' | 'work'): TurnRequest => ({
    role,
    goalDir: input.goalDir,
    goal: input.goal,
    provider: input.provider,
    turn,
    round,
    rounds: input.rounds,
    evidenceDir: `${evidenceRoot}/turn-${turn}-${role}`,
    previous,
    refusal,
    latestWork,
    unsettled: [...unsettled],
    workTimeoutMs,
  });
  const finish = (outcome: GoalResult['outcome'], summary: string): GoalResult => ({
    outcome,
    rounds: round,
    assessments,
    summary,
    unsettled,
    evidenceDir: evidenceRoot,
  });

  for (;;) {
    turn++;
    const report = await assess(request('assess'));
    assessments++;
    // Only an observation settles an interrupted attempt.
    for (const effect of report.effects) {
      const i = unsettled.findIndex((a) => a.id === effect.id);
      if (i >= 0 && effect.state === 'settled' && effect.observation.trim()) unsettled.splice(i, 1);
    }
    previous = report;
    refusal = undefined;
    if (report.decision === 'achieved') {
      if (unsettled.length === 0) return finish('achieved', report.summary);
      refusal = `Achievement refused: interrupted attempts remain unsettled (${unsettled.map((a) => a.id).join(', ')}).`;
    }
    if (round >= input.rounds) {
      return finish('exhausted', `${refusal ?? report.summary} Work allowance of ${input.rounds} rounds used.`);
    }

    round++;
    turn++;
    const req = request('work');
    try {
      latestWork = await work(req);
    } catch (err) {
      if (isCancellation(err)) throw err;
      latestWork = undefined;
      unsettled.push({
        id: `${runId}/${err instanceof ActivityFailure ? err.activityId : `turn-${turn}`}/1`,
        workflowId,
        runId,
        activityId: err instanceof ActivityFailure ? (err.activityId ?? '') : '',
        attempt: 1, // the work retry policy allows exactly one attempt
        turn,
        failure: err instanceof ActivityFailure && err.cause ? err.cause.message : String(err),
        evidenceDir: req.evidenceDir,
      });
    }
  }
}
