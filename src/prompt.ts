// Render one turn's complete prompt: maintained instructions from prompts/, then the turn's inputs in labelled sections.
import { readFileSync } from 'node:fs';
import { schemas, type TurnRequest } from './contract.ts';

const promptFile = (name: string) => readFileSync(new URL(`../prompts/${name}.md`, import.meta.url), 'utf8').trim();

const section = (title: string, body: unknown) =>
  `## ${title}\n\n${body === undefined || body === '' ? '(none)' : typeof body === 'string' ? body.trim() : '```json\n' + JSON.stringify(body, null, 2) + '\n```'}`;

export function renderPrompt(req: TurnRequest, handoff: string | undefined): string {
  const turn =
    req.role === 'assess'
      ? `Assessment turn ${req.turn}. Work rounds used: ${req.round} of ${req.rounds}.`
      : `Work round ${req.round} of ${req.rounds} (turn ${req.turn}).`;
  return [
    promptFile('rules'),
    promptFile(req.role),
    section('Goal (GOAL.md, fixed for this run)', req.goal),
    section('Handoff (HANDOFF.md, current contents)', handoff ?? '(HANDOFF.md does not exist yet)'),
    section('Turn', `${turn}\nWorking directory: ${req.goalDir}\nEvidence for this turn: ${req.evidenceDir}`),
    section('Previous assessment', req.previous && { ...req.previous, ...(req.refusal ? { refusal: req.refusal } : {}) }),
    section('Latest work report', req.latestWork),
    section('Interrupted attempts', req.unsettled.length ? req.unsettled : undefined),
    section('Report format (JSON Schema)', schemas[req.role]),
  ].join('\n\n') + '\n';
}
