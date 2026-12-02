# Goal Loop on Temporal

A small, runnable extraction of OpenSpec Temporal's **Plain Goal Direct**: a fixed goal, an assessor and a
worker running as Claude ACP sessions, and a bounded work and assessment loop as one
[Temporal](https://temporal.io) Workflow. The prompts, Workflow, ACP session handling and host tools are the
original modules, copied verbatim or trimmed only of code that other arrangements use.
[docs/AUDIT.md](docs/AUDIT.md) compares this example with the original and records the evidence.

To prepare and run a goal with an agent's help, use the repo-local skill
[`.agents/skills/run-goal/SKILL.md`](.agents/skills/run-goal/SKILL.md). It uses the commands below.

## How Plain Goal Direct works

```
assess ─▶ work ─▶ assess ─▶ work ─▶ assess ─▶ … ─▶ achieved | exhausted
```

- A run has a **workspace** and a separate **target**. The workspace holds `GOAL.md` (fixed: the run is bound to
  its SHA-256 and restores it if edited), `HANDOFF.md` (working notes and the plan) and `evidence/`. The target
  is the Git checkout the worker changes; each work round ends in a commit labelled with its outcome.
- The run assesses first and after every work round. Work rounds default to 5 (`bounds.workRounds`); a work
  round is never retried.
- **Assessor**: checks the current state itself, delegates a focused check to a fresh in-session subagent on
  every ordinary assessment, saves the plan in HANDOFF.md, and decides `achieved` or `continue`. Its session
  continues across assessments by default.
- **Worker**: a fresh session per work round that works toward the whole goal and reports its evidence.
- Both roles use the selected provider's native tools plus host tools: `command` (Claude's Bash is aliased to
  it, so every command is a recorded effect the host settles), `write_handoff` and `submit_report`. The host
  validates each report and returns problems to the model as tool errors to correct in the same turn.
- `achieved` needs evidence observed in that assessment and no unsettled effects. An interrupted turn or an
  uncertain command becomes an uncertain effect that the next assessment must observe and settle.
- Messages sent while the goal runs (`messageGoal` Update) refine the work and reach a live session; the
  `goalWorkflowStatus` Query reports progress; long runs continue as new with archived state.

## Where things are

| What | Where |
|---|---|
| Worker and assessor prompts | [`src/goal-workflow-prompts.mjs`](src/goal-workflow-prompts.mjs) (`workPrompt`, `assessmentPrompt`, shared `goalPrinciples` and `workPrinciples`, `turnPrompt` assembles each turn) |
| Report instructions appended to every prompt | [`src/agent-report.mjs`](src/agent-report.mjs) |
| Engineering principles given to both roles | [`docs/engineering-principles.md`](docs/engineering-principles.md) |
| The loop | [`src/goal-workflow.ts`](src/goal-workflow.ts) |
| Input, report schemas and checks | [`src/goal-workflow-contract.ts`](src/goal-workflow-contract.ts) |
| Host Activities: admission, turn evidence, commits, locks | [`src/goal-workflow-host.ts`](src/goal-workflow-host.ts) |
| Turn provider: host tools and report submission | [`src/goal-workflow-provider.mjs`](src/goal-workflow-provider.mjs) |
| Claude ACP sessions | [`src/agent-acp.mjs`](src/agent-acp.mjs) |
| Worker, client commands, single-command run | [`src/worker.ts`](src/worker.ts), [`src/cli.ts`](src/cli.ts), [`src/walkthrough.ts`](src/walkthrough.ts) |
| Credential-free model | [`src/scripted-model.mjs`](src/scripted-model.mjs) |
| Example goal | [`examples/slugify/`](examples/slugify/) (`workspace/`, `target/`, `scripts/`) |
| Templates | [`templates/GOAL.md`](templates/GOAL.md), [`templates/HANDOFF.md`](templates/HANDOFF.md) |
| Tests and audit | [`test/`](test/), [`audit/`](audit/), [`docs/AUDIT.md`](docs/AUDIT.md) |

## Prerequisites

- Node.js 22 or later
- Python 3 (`python3`; the host holds its locks through `src/native-lock.py`)
- The [Temporal CLI](https://docs.temporal.io/cli) on `PATH` (`temporal`)
- Git

```sh
npm ci
```

## Walkthrough without credentials

```sh
npm run walkthrough
```

This one foreground command builds the example, copies `examples/slugify` into a disposable workspace and Git
target, starts its own Temporal dev server, runs the Worker and the Goal, prints the result and evidence
locations, and shuts the server down. It runs the real Claude ACP adapter, MCP bridge, host command, report
validation and Workflow; only the model is scripted
([`examples/slugify/scripts/achieved.json`](examples/slugify/scripts/achieved.json)). It needs no
credentials and makes no network requests to a model.

Expected result: `"state": "achieved"`, `"workRoundsUsed": 1`, `"assessments": 2`, and the target log shows
`Goal direct work round 1: complete`. The two assessments share one session: the second resumes the first.

| Option | Meaning |
|---|---|
| `--out <dir>` | Run directory (default: a new temporary directory) |
| `--script exhausted` | The scripted worker makes no change; with `--rounds 1` the run ends `exhausted` |
| `--script <file.json>` | Your own script (`{"assess": [[step…]…], "work": [[step…]…]}`; a step is `{"tool","input"}` or `{"text"}`) |
| `--rounds <n>` | Work rounds (default 5; `0` assesses only) |
| `--workspace <dir> --target <dir>` | Run your own goal instead of the example (see below) |
| `--live` | Use your signed-in Claude account (see below) |
| `--model <id> --effort <level>` | Backend selection (defaults: `claude-sonnet-4-6`/`medium` scripted, `opus`/`medium` live) |

### Inspect the evidence

The run directory holds the native configuration (`host.json`, `goal-host.json`, `input.json`) and
`result.json`. Each turn's evidence directory, printed at the end, holds:

| File | Content |
|---|---|
| `request.json` | The turn's context, including the goal, handoff, previous reports, effects, messages and principles |
| `provider.jsonl` | The ACP session stream: configuration, session continuity, tool calls, report submissions |
| `observations.jsonl` | Host tool ledger: intent, result and observation for every command |
| `report-submission.json` | The accepted report |
| `commits.jsonl` | Work rounds: the target commits at the round's boundaries |
| `process-N.stdout`, `process-N.stderr` | Complete output of each host command |

`workspace/HANDOFF.md` shows the plan and notes the roles saved; `git -C <run>/target log` shows the commits.

## Live run with Claude

Sign in to [Claude Code](https://docs.claude.com/en/docs/claude-code) first, then:

```sh
npm run walkthrough -- --live --rounds 2
```

The live run uses the same profile (`expectedKind: "account"`) and default sessions. Each turn spends model
usage; keep `--rounds` small.

## Run your own goal

Create a workspace with `GOAL.md` and `HANDOFF.md` from the [templates](templates/) and choose the target
checkout (a Git repository outside this one). Then:

```sh
npm run walkthrough -- --live --workspace <workspace> --target <checkout> --out <run-dir>
```

`GOAL.md` needs Intent, In scope, Out of scope and observable Achievement evidence. Use `--script <file>`
instead of `--live` to drive your own goal with a scripted model.

## Interactive: separate server, worker and client

The single command reuses these modules. To run them separately against your own Temporal server, write a run
directory with `host.json`, `goal-host.json` and `input.json` (the walkthrough writes examples), then:

```sh
temporal server start-dev --port 7300             # terminal 1
export TEMPORAL_ADDRESS=localhost:7300
npm run worker -- <run-dir>                       # terminal 2
npm run goal -- start <run-dir>                   # terminal 3: prints the workflowId
npm run goal -- status <workflowId>               # goalWorkflowStatus Query
npm run goal -- message <workflowId> m1 "Keep the change inside src/"   # messageGoal Update
npm run goal -- result <workflowId>
```

`temporal workflow show -w <workflowId>` shows the native history.

## Tests and audit

```sh
npm run typecheck
npm test            # routing (real Workflow), controlled ACP checks and the walkthrough; no credentials
```

The audit scripts compare this example with OpenSpec Temporal at the audited commit. They need a checkout of
that repository and are not part of `npm test`:

```sh
GOAL_REFERENCE_REPOSITORY=../openspec-temporal npm run parity      # prompts, tools, ACP session controls
GOAL_REFERENCE_REPOSITORY=../openspec-temporal npm run behavior    # the tests against both implementations
```

## Limits

- Plain Goal Direct only: no planned preparation, separate planning location, Goal Development, alternation,
  predecessor import, preview or capability modules (refused at admission where an input could request them).
- Claude built-in ACP profile only.
- A cold adapter start can exceed the runtime's fixed 15-second bound on the first authentication observation;
  the turn then fails before any prompt and the Workflow tries again.
