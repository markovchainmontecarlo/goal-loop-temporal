// The shapes that cross the Workflow/Activity boundary, and the report schemas providers must satisfy.

export const TASK_QUEUE = 'goal-loop';

export type Provider =
  | { kind: 'scripted'; script: string }
  | { kind: 'claude'; permissionMode: string };

export type GoalInput = {
  goalDir: string; // absolute path to the directory holding GOAL.md and HANDOFF.md
  goal: string; // GOAL.md text captured at start; fixed for the whole run
  rounds: number; // work allowance; 0 means a single assessment
  provider: Provider;
  workTimeoutMs?: number; // per work turn; defaults in the Workflow
};

/** A work turn that ended without a report. Its effects are unknown until an assessment observes them. */
export type InterruptedAttempt = {
  id: string; // `${runId}/${activityId}/${attempt}`
  workflowId: string;
  runId: string;
  activityId: string;
  attempt: number;
  turn: number;
  failure: string;
  evidenceDir: string;
};

export type Effect = { id: string; state: 'settled' | 'uncertain'; observation: string };

export type AssessReport = {
  decision: 'achieved' | 'continue';
  summary: string;
  remaining: string[];
  nextWork: string;
  effects: Effect[]; // one entry per interrupted attempt shown to the assessor
};

export type WorkReport = { summary: string; changes: string[]; verification: string[] };

export type TurnRequest = {
  role: 'assess' | 'work';
  goalDir: string;
  goal: string;
  provider: Provider;
  turn: number; // counts every turn, both roles
  round: number; // work rounds dispatched so far (including this one, for work)
  rounds: number;
  evidenceDir: string;
  previous?: AssessReport;
  refusal?: string; // why the previous assessment's `achieved` was not accepted
  latestWork?: WorkReport;
  unsettled: InterruptedAttempt[];
  workTimeoutMs?: number;
};

export type GoalResult = {
  outcome: 'achieved' | 'exhausted';
  rounds: number;
  assessments: number;
  summary: string;
  unsettled: InterruptedAttempt[];
  evidenceDir: string;
};

const strings = { type: 'array', items: { type: 'string' } };

export const schemas = {
  assess: {
    type: 'object',
    additionalProperties: false,
    required: ['decision', 'summary', 'remaining', 'nextWork', 'effects'],
    properties: {
      decision: { enum: ['achieved', 'continue'] },
      summary: { type: 'string' },
      remaining: strings,
      nextWork: { type: 'string' },
      effects: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['id', 'state', 'observation'],
          properties: {
            id: { type: 'string' },
            state: { enum: ['settled', 'uncertain'] },
            observation: { type: 'string' },
          },
        },
      },
    },
  },
  work: {
    type: 'object',
    additionalProperties: false,
    required: ['summary', 'changes', 'verification'],
    properties: { summary: { type: 'string' }, changes: strings, verification: strings },
  },
} as const;

const isStrings = (v: unknown) => Array.isArray(v) && v.every((s) => typeof s === 'string');

/** Reject a provider report that does not match its schema, so a malformed report fails the turn visibly. */
export function checkReport(role: 'assess', value: any): AssessReport;
export function checkReport(role: 'work', value: any): WorkReport;
export function checkReport(role: 'assess' | 'work', value: any): AssessReport | WorkReport {
  const ok =
    role === 'assess'
      ? value &&
        (value.decision === 'achieved' || value.decision === 'continue') &&
        typeof value.summary === 'string' &&
        isStrings(value.remaining) &&
        typeof value.nextWork === 'string' &&
        Array.isArray(value.effects) &&
        value.effects.every(
          (e: any) =>
            e && typeof e.id === 'string' && (e.state === 'settled' || e.state === 'uncertain') && typeof e.observation === 'string',
        )
      : value && typeof value.summary === 'string' && isStrings(value.changes) && isStrings(value.verification);
  if (!ok) throw new Error(`${role} report does not match its schema: ${JSON.stringify(value)?.slice(0, 500)}`);
  return value;
}
