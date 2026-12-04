# Setup and operation

Run commands from the repository root. Live runs use the selected provider account and spend its usage.

## Prerequisites

- Node.js 22 or later
- Python 3 (`python3`; the host holds its locks through `src/native-lock.py`)
- The [Temporal CLI](https://docs.temporal.io/cli) on `PATH` (`temporal`)
- Git
- For live runs: [Claude Code](https://docs.claude.com/en/docs/claude-code) signed in, or Codex signed in
  (`~/.codex/auth.json`) for a Codex backend
- For a preview: a Playwright Chromium (`npx playwright-core install chromium`)

## Install

```sh
npm ci
npm run build
```

## Walkthrough without credentials

```sh
npm run walkthrough
```

This one foreground command builds the example, copies `examples/slugify` into a disposable workspace and Git
target, writes the run configuration with `goal init`, starts its own Temporal dev server, runs the Worker and
the Goal, prints the result and evidence locations, and shuts the server down. It runs the real Claude ACP
adapter, MCP bridge, host command, report validation and Workflow; only the model is scripted
([`examples/slugify/scripts/achieved.json`](../examples/slugify/scripts/achieved.json)). It needs no credentials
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

1. Write `<workspace>/GOAL.md` and `<workspace>/HANDOFF.md` from the [templates](../templates/). `GOAL.md` needs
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
| `message <run-dir> <message-id> <text>` | `messageGoal` Update: a durable instruction that reaches every later turn; a Claude session also receives it live in the in-flight prompt, while Codex receives it in its next turn. Resubmit the same id and text if the acknowledgment was lost; changed text under an id is refused. |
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
| `observations.jsonl` | Host tool ledger: intent, result and observation for every host tool call, including Claude host commands (Codex native commands appear in `provider.jsonl`) |
| `report-submission.json` | The accepted report |
| `commits.jsonl` | Work rounds: one row per round boundary, `committed` when files changed, `unchanged` when nothing did, or `unavailable` with the commit failure |
| `process-N.stdout`, `process-N.stderr` | Complete output of each host command |
| `worker-observations/` | Preview launch facts and the worker's screenshots |

`<workspace>/HANDOFF.md` shows the notes the roles saved; `git -C <checkout> log` shows the commits.

## Configuration

`init` writes the run directory's native configuration: `host.json` (resource, ordered ACP backends and
profiles, evidence root), `goal-host.json` (workspace, target, planning, preview, capabilities) and
`input.json` (selected backend, bounds, bound GOAL.md hash). Its options cover the common settings; additional native fields are described below:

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
(`{"assess":"continuing"|"fresh","work":"fresh"|"continuing"}`) and `bounds` (`workRounds`, `turnTimeoutMs`, and `assessAfterLastWork: false` to end after the last work round without a final assessment),
`goal-host.json` `handoff` (another workspace-relative handoff file), and `host.json` `acpProfiles`
(`configOptions`, Claude `sessionMeta`, `codexConfig`, `authentication.expectedKind: "api_key"`, which requires
fresh sessions). Edit them before `start`; admission checks every field.


## Verify changes

```sh
npm run typecheck
npm test
```

The suite builds the runtime, checks local specification structure and links, and exercises routing,
host admission, controlled ACP sessions, CLI controls and the walkthrough. It requires no live model
credentials. Use the affected checks during implementation and run the suite on the completed change.
