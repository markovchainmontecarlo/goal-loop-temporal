# Goal Loop on Temporal

Goal Loop pursues a fixed goal through an assessor–worker loop running as one Temporal Workflow.
The assessor verifies the outcome and directs remaining work; the worker carries it out through
Claude or Codex ACP sessions. Work rounds are bounded, and evidence survives interrupted turns.

Start with [Setup and operation](docs/SETUP.md), or use the local
[Run Goal skill](.agents/skills/run-goal/SKILL.md) to prepare and launch an assignment.
For a credential-free demonstration, run `npm ci` followed by `npm run walkthrough`.

## How it works

```
assess ─▶ work ─▶ assess ─▶ work ─▶ assess ─▶ … ─▶ achieved | exhausted
```

- A run has a **workspace** and usually a separate **target**. The workspace holds `GOAL.md` (fixed: the run is
  bound to its SHA-256 and restores it if edited), `HANDOFF.md` (working notes and, by default, the plan) and
  `evidence/`. The target is the Git checkout the worker changes; each work round ends in a commit labelled with
  its outcome. A run without a target works through a capability module instead (see [Setup](docs/SETUP.md#configuration)).
- The run assesses first and after every work round. Work rounds default to 5 (`bounds.workRounds`); a work
  round is never retried.
- **Assessor**: checks the current state itself, delegates a focused check to a fresh in-session subagent on
  every ordinary assessment, saves the plan, and decides `achieved` or `continue`. Its session continues across
  assessments by default.
- **Worker**: a fresh session per work round that works toward the whole goal and reports its evidence.
- Both roles use the selected provider's native tools plus host tools: `command` (Claude's Bash is aliased to
  it, so every command is a recorded effect the host settles), `write_handoff` and `submit_report`, and the
  configured preview and capability tools. The host validates each report and returns problems to the model as
  tool errors to correct in the same turn.
- `achieved` needs evidence observed in that assessment and no unsettled effects. An interrupted turn or an
  uncertain command becomes an uncertain effect that the next assessment must observe and settle.
- Messages sent while the goal runs (`messageGoal` Update) refine the work and reach a live session; the
  `goalWorkflowStatus` Query reports progress; long runs continue as new with archived state.


## Responsibilities

Temporal owns durable Workflow history, Activities, timers, Updates, Queries, cancellation and
Continue-As-New. The host owns provider sessions, tools, process settlement, locks, working documents,
local Git retention and evidence. Agents own engineering decisions and verification against the Goal.
A successful report submission proves storage and validation, not that the requested outcome is correct.

## Where changes belong

| What | Where |
|---|---|
| Worker and assessor prompts | [`src/goal-workflow-prompts.mjs`](src/goal-workflow-prompts.mjs) (`workPrompt`, `assessmentPrompt`, shared `goalPrinciples` and `workPrinciples`, `turnPrompt` assembles each turn) |
| Report instructions appended to every prompt | [`src/agent-report.mjs`](src/agent-report.mjs) |
| Engineering principles given to both roles | [`docs/engineering-principles.md`](docs/engineering-principles.md) |
| The loop | [`src/goal-workflow.ts`](src/goal-workflow.ts) |
| Input, report schemas and checks | [`src/goal-workflow-contract.ts`](src/goal-workflow-contract.ts) |
| Host admission, provider selection, turn evidence, commits, locks | [`src/goal-workflow-host.ts`](src/goal-workflow-host.ts) |
| Turn provider: host, preview, workspace and capability tools; report submission | [`src/goal-workflow-provider.mjs`](src/goal-workflow-provider.mjs), [`src/preview-browser.mjs`](src/preview-browser.mjs), [`src/host-capabilities.mjs`](src/host-capabilities.mjs) |
| Claude and Codex ACP sessions | [`src/agent-acp.mjs`](src/agent-acp.mjs), [`scripts/patch-codex-acp.mjs`](scripts/patch-codex-acp.mjs) |
| Worker, CLI, credential-free walkthrough | [`src/worker.ts`](src/worker.ts), [`src/cli.ts`](src/cli.ts), [`src/walkthrough.ts`](src/walkthrough.ts) |
| Credential-free model | [`src/scripted-model.mjs`](src/scripted-model.mjs) |
| Example goal | [`examples/slugify/`](examples/slugify/) (`workspace/`, `target/`, `scripts/`) |
| Templates | [`templates/GOAL.md`](templates/GOAL.md), [`templates/HANDOFF.md`](templates/HANDOFF.md) |
| Specifications | [`openspec/specs/`](openspec/specs/) |
| Regression checks | [`test/`](test/), [`scripts/check-specs.mjs`](scripts/check-specs.mjs) |


The build generates a patched copy of the pinned Codex ACP adapter. The patch owns authentication labeling, launcher-owned transport and explicitly selected repository-read behavior. It verifies the upstream bundle hash before applying changes; update the patch and its checks together when upgrading the adapter.

## Contracts and contributions

[AGENTS.md](AGENTS.md) routes contributors to the [local specifications](openspec/specs/) and
[engineering principles](docs/engineering-principles.md). Specifications describe this workflow's
supported behavior; tests identify the contracts they exercise. Runtime prompts and principles are
model input, so edits to them are behavior changes.

## Evidence and limits

At revision `0309d38`, a fresh clone recorded **56 passing tests**, credential-free CLI execution,
exact recovery and cancellation checks, and a live Codex run that reached `achieved` after one work
round and three assessments. A live Claude run with designated planning also reached `achieved`
on a working tree before `4d380c7`; its exact committed source revision was not recorded.
These results apply to those candidates, not automatically to later revisions.

The local suite distinguishes scripted model choices through real adapters, native Temporal routing,
host admission and CLI controls. Scripted checks establish the exercised routing and evidence behavior;
they do not establish a model's judgment quality. See [verification commands](docs/SETUP.md#verify-changes).

- This workflow runs one assessor–worker loop. Admission refuses preparation-review, development,
  alternating and fresh-predecessor-import arrangements.
- A cold adapter start can exceed the fixed 15-second initial authentication-observation bound.
  The attempt then fails before a prompt and the Workflow applies its existing retry policy.
- The built-in preview is a worker operation. Assessor verification uses its available observations
  and any explicitly configured capability tools.
- Runtime snapshots retain local source; a commit, passing test or completion claim alone does not
  prove achievement or remote delivery. Push and PR delivery must be part of the authorized Goal.
