# Goal Loop on Temporal

A small, runnable extraction of OpenSpec Temporal's **Plain Goal Direct**: a fixed goal, an assessor and a
worker running as Claude or Codex ACP sessions, and a bounded work and assessment loop as one
[Temporal](https://temporal.io) Workflow. The prompts, engineering principles, Workflow, ACP session handling and
host tools are the original modules, copied verbatim or trimmed only of code that other arrangements use.
[docs/AUDIT.md](docs/AUDIT.md) compares this repository with the original and records the evidence.

To prepare GOAL.md and HANDOFF.md and run a goal with an agent's help, use the repo-local skill
[`.agents/skills/run-goal/SKILL.md`](.agents/skills/run-goal/SKILL.md). It runs the commands below.

## Quickstart

```sh
npm ci && npm run build
npm run goal -- init <run-dir> --workspace <workspace> --target <checkout>   # write the run configuration
temporal server start-dev                                                  # terminal 1
npm run worker -- <run-dir>                                                # terminal 2
npm run goal -- start <run-dir>                                            # start the goal
npm run goal -- status <run-dir>                                           # progress
npm run goal -- result <run-dir>                                           # wait for and print the outcome
npm run goal -- cancel <run-dir>                                           # stop the goal
```

`<workspace>` holds `GOAL.md` and `HANDOFF.md` (start from the [templates](templates/)); `<checkout>` is the Git
repository the worker changes, outside this one. Every command takes the run directory: `init` writes its
configuration and `start` saves the exact Workflow execution there (`execution.json`), so the other commands
need no Workflow ID. A live run uses your signed-in Claude account by default and spends its usage.

## How Plain Goal Direct works

```
assess ─▶ work ─▶ assess ─▶ work ─▶ assess ─▶ … ─▶ achieved | exhausted
```

- A run has a **workspace** and usually a separate **target**. The workspace holds `GOAL.md` (fixed: the run is
  bound to its SHA-256 and restores it if edited), `HANDOFF.md` (working notes and, by default, the plan) and
  `evidence/`. The target is the Git checkout the worker changes; each work round ends in a commit labelled with
  its outcome. A run without a target works through a capability module instead (see Configuration).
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

## Prerequisites

- Node.js 22 or later
- Python 3 (`python3`; the host holds its locks through `src/native-lock.py`)
- The [Temporal CLI](https://docs.temporal.io/cli) on `PATH` (`temporal`)
- Git
- For live runs: [Claude Code](https://docs.claude.com/en/docs/claude-code) signed in, or Codex signed in
  (`~/.codex/auth.json`) for a Codex backend
- For a preview: a Playwright Chromium (`npx playwright-core install chromium`)

No OpenSpec installation or setup is needed to run a goal.

## Walkthrough without credentials

```sh
npm run walkthrough
```

This one foreground command builds the example, copies `examples/slugify` into a disposable workspace and Git
target, writes the run configuration with `goal init`, starts its own Temporal dev server, runs the Worker and
the Goal, prints the result and evidence locations, and shuts the server down. It runs the real Claude ACP
adapter, MCP bridge, host command, report validation and Workflow; only the model is scripted
([`examples/slugify/scripts/achieved.json`](examples/slugify/scripts/achieved.json)). It needs no credentials
and makes no network requests to a model.

Expected result: `"state": "achieved"`, `"workRoundsUsed": 1`, `"assessments": 2`, and the target log shows
`Goal direct work round 1: complete`. The two assessments share one session: the second resumes the first.

| Option | Meaning |
|---|---|
| `--out <dir>` | Run directory (default: a new temporary directory) |
| `--script exhausted` | The scripted worker makes no change; with `--rounds 1` the run ends `exhausted` |
| `--script <file.json>` | Your own script (`{"assess": [[step…]…], "work": [[step…]…]}`; a step is `{"tool","input"}` or `{"text"}`) |
| `--rounds <n>` | Work rounds (default 5; `0` assesses only) |

The same scripted model drives the CLI without credentials: start the worker with
`npm run worker -- <run-dir> --script achieved` (or `exhausted`, or a script file) and use the commands below.

## Run a goal

1. Write `<workspace>/GOAL.md` and `<workspace>/HANDOFF.md` from the [templates](templates/). `GOAL.md` needs
   Intent, In scope, Out of scope and observable Achievement evidence. `init` binds its SHA-256; a changed goal
   needs a new run directory.
2. `npm run goal -- init <run-dir> --workspace <workspace> --target <checkout> [options]` (see Configuration).
3. Start a Temporal server (`temporal server start-dev`, or set `TEMPORAL_ADDRESS` and `TEMPORAL_NAMESPACE` for
   your own) and the worker: `npm run worker -- <run-dir>`. Keep it running until the goal ends.
4. `npm run goal -- start <run-dir> [--workflow-id <id>]`, then use the controls.

### Controls

Run each as `npm run goal -- <command> …`, for example `npm run goal -- message <run-dir> m1 "Keep the change inside src/"`.

| Command | What it does |
|---|---|
| `start <run-dir> [--workflow-id <id>]` | Checks the configuration and the bound GOAL.md offline, starts the Workflow and saves its exact reference in `execution.json`. A second start for the same run directory is refused. |
| `status <run-dir>` | `goalWorkflowStatus` Query: phase, work rounds used, assessments, latest assessment, failures. |
| `result <run-dir>` | Waits for the outcome (`achieved` or `exhausted`, rounds, final assessment, evidence directories), following Continue-As-New. |
| `cancel <run-dir>` | Requests native cancellation; the running turn and its host commands are settled. |
| `message <run-dir> <message-id> <text>` | `messageGoal` Update: a durable instruction that reaches every later turn and the live session. Resubmit the same id and text if the acknowledgment was lost; changed text under an id is refused. |
| `watch <run-dir>` | Waits until the execution closes and prints its native status; Ctrl-C detaches without affecting the run. |
| `inspect <run-dir>` | Native description, continuation chain, status and accepted messages with their live-injection outcome. |
| `recover <run-dir> --workflow-id <id>` | After an uncertain start, observes the exact original run (same configuration and input) and saves its reference; it never starts a second run. |
| `select-provider <run-dir> [--timeout-ms <ms>]` | Before `start`, probes the run's backends in `init` order by metadata only (no prompt or inference) and saves the first available one in `input.json`. |

`temporal workflow show -w <workflowId>` shows the native history.

### Inspect the evidence

Each turn's evidence directory (listed in the result) holds:

| File | Content |
|---|---|
| `request.json` | The turn's context, including the goal, handoff, previous reports, effects, messages and principles |
| `provider.jsonl` | The ACP session stream: configuration, session continuity, tool calls, report submissions |
| `observations.jsonl` | Host tool ledger: intent, result and observation for every command |
| `report-submission.json` | The accepted report |
| `commits.jsonl` | Work rounds: the target commits at the round's boundaries |
| `process-N.stdout`, `process-N.stderr` | Complete output of each host command |
| `worker-observations/` | Preview launch facts and the worker's screenshots |

`<workspace>/HANDOFF.md` shows the notes the roles saved; `git -C <checkout> log` shows the commits.

## Configuration

`init` writes the run directory's native configuration: `host.json` (resource, ordered ACP backends and
profiles, evidence root), `goal-host.json` (workspace, target, planning, preview, capabilities) and
`input.json` (selected backend, bounds, bound GOAL.md hash). Its options cover every supported setting:

| Option | Setting |
|---|---|
| `--workspace <dir>` | Workspace with `GOAL.md` and `HANDOFF.md` (required). |
| `--target <dir>` | Git checkout the worker changes. Required unless a capability module is given. |
| `--backend <agent:model:effort>` | An ACP backend for the built-in `claude` or `codex` profile, such as `claude:opus:medium` (default) or `codex:gpt-5.5:high`. Repeat to admit several in preference order; the first is selected until `select-provider` chooses. Both profiles use existing account authentication. |
| `--runtime-home <dir>` | The existing Codex home (for example `~/.codex`) a `codex` backend uses. |
| `--rounds <n>` | Work rounds (default 5; `0` assesses only). |
| `--planning <dir> --planning-instructions <file>` | A designated planning location outside the workspace and target. The assessor writes the plan there with its native file tools, following the instruction files (repeatable), and the host requires a nonempty saved plan before each worker handoff. `--planning-artifact <path>` (repeatable) names the admitted files under the location. Requires a target. Without it, the plan is kept in HANDOFF.md, the ordinary setup. |
| `--preview <file.json>` | A built-in preview, `{"command":{"executable":"npm","args":["run","dev"]},"origin":"http://127.0.0.1:{port}/"}` (optional `"database"`). The worker's `open_preview` tool starts the command in the target with `PORT` set, waits for the origin, launches a host Chromium server and returns its endpoint and the Playwright client path; both are settled at turn end. Requires a target. |
| `--capabilities <module> [--capability-settings <file.json>]` | A domain capability module, pinned by SHA-256 at `init`. Its default export receives `{role, workspace, settings, run, …}` and returns `{observe, act?, close?}` tools (`description`, zod `input`, `run`); observe tools are offered to both roles and act tools to the worker. Without a target the roles also get `list_workspace`, `search_workspace` and `read_workspace`, and commands run in the workspace. `defineGoalCapabilities` in `src/goal-workflow-host.ts` types the factory. |

Settings without an `init` option are native fields in the written files: `input.json` `sessions`
(`{"assess":"continuing"|"fresh","work":"fresh"|"continuing"}`) and `bounds` (`workRounds`, `turnTimeoutMs`),
`goal-host.json` `handoff` (another workspace-relative handoff file), and `host.json` `acpProfiles`
(`configOptions`, Claude `sessionMeta`, `codexConfig`, `authentication.expectedKind: "api_key"`, which requires
fresh sessions). Edit them before `start`; admission checks every field.

## Where things are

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
| Specifications | [`openspec/`](openspec/SOURCE.md) |
| Tests and audit | [`test/`](test/), [`audit/`](audit/), [`docs/AUDIT.md`](docs/AUDIT.md) |

## Contributing

The behavior this repository must preserve is specified by the living OpenSpec specifications extracted from
OpenSpec Temporal, unchanged, in [`openspec/specs/`](openspec/specs/). [`openspec/SOURCE.md`](openspec/SOURCE.md)
indexes them with their pinned originals and hashes. The contracts for the main areas:

- The loop and its roles: [direct worker execution](openspec/specs/architecture/goal-workflows/direct-worker-execution/spec.md),
  [assessment owns achievement](openspec/specs/architecture/goal-workflows/assessment-owns-achievement/spec.md),
  [fresh role sessions and capabilities](openspec/specs/architecture/goal-workflows/fresh-role-sessions-and-capabilities/spec.md)
  (targetless runs, capability modules, designated planning),
  [plan write before work handoff](openspec/specs/architecture/goal-workflows/plan-write-before-work-handoff/spec.md),
  [shared instruction and evidence boundary](openspec/specs/architecture/goal-workflows/shared-instruction-and-evidence-boundary/spec.md).
- Preview: [role and ownership boundaries](openspec/specs/architecture/development-execution/role-and-ownership-boundaries/spec.md).
- Providers: [explicit adapter provisioning](openspec/specs/architecture/agent-access/explicit-adapter-provisioning/spec.md),
  [ACP negotiation](openspec/specs/architecture/agent-access/acp-negotiation/spec.md),
  [provider selection](openspec/specs/experience/agent-access/provider-selection/spec.md),
  [available backend routes](openspec/specs/product/agent-authoring/available-backend-routes/spec.md).
- Admission and the CLI: [standard goal admission](openspec/specs/product/package-and-cli/standard-goal-admission/spec.md),
  [exact start and recovery](openspec/specs/experience/package-and-cli/exact-start-and-recovery/spec.md),
  [uncertain start recovery](openspec/specs/architecture/goal-execution-controls/uncertain-start-recovery/spec.md),
  [explicit logical limits and cancellation](openspec/specs/experience/goal-workflows/explicit-logical-limits-and-cancellation/spec.md).

Tests name the requirement and scenario they verify. Keep the prompts and principles byte-identical to the
original.

```sh
npm run typecheck
npm test            # spec check, routing (real Workflow), host admission, controlled ACP routes, CLI controls, walkthrough; no credentials
npm run check-specs # index, hashes, structure and links of openspec/; set GOAL_REFERENCE_REPOSITORY to also compare with the pinned commit
```

The audit scripts compare this repository with OpenSpec Temporal at the audited commit. They need a checkout of
that repository and are not part of `npm test`:

```sh
GOAL_REFERENCE_REPOSITORY=../openspec-temporal npm run parity      # prompts, tools, ACP session controls
GOAL_REFERENCE_REPOSITORY=../openspec-temporal npm run behavior    # the tests against both implementations
```

## Limits

- Plain Goal Direct only: Planned Goal Direct (preparation review), Goal Development, alternation and
  predecessor import are refused at admission.
- A cold adapter start can exceed the runtime's fixed 15-second bound on the first authentication observation;
  the turn then fails before any prompt and the Workflow tries again.
