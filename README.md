# Goal Loop on Temporal

Goal Loop on Temporal is a small, runnable example of a goal loop in the spirit of
[Ralph](https://ghuntley.com/ralph/): give an agent a fixed goal and let it work in repeated fresh turns until
the goal is met. Here the loop is a [Temporal](https://temporal.io) Workflow. A fixed `GOAL.md` and a mutable
`HANDOFF.md` guide separate **work** and **assessment** turns. An assessor checks the result itself before the
run can end as achieved, and each run has a finite work allowance.

To prepare a goal and run it with an agent's help, use the repo-local skill
[`.agents/skills/run-goal/SKILL.md`](.agents/skills/run-goal/SKILL.md). It uses the same commands as this README.

## How the loop works

```
assess ─▶ work ─▶ assess ─▶ work ─▶ assess ─▶ … ─▶ achieved | exhausted
```

- The run starts with an assessment and every work round is followed by one.
- **achieved**: an assessor reports `achieved` and no interrupted attempt is unsettled.
- **exhausted**: the work allowance (`--rounds`, default 3) is used up without that.
- `GOAL.md` is read once at `start` and passed in the Workflow input, so it cannot change during a run.
  `HANDOFF.md` is read fresh every turn; workers keep their notes and a lightweight `## Plan` there.
- **Interrupted work is never repeated blindly.** A work turn runs at most once (Temporal retry
  `maximumAttempts: 1`). If it fails, times out or is cancelled, the Activity stops the provider process and keeps
  its partial evidence. The Workflow records the attempt's identity (`runId`, `activityId`, `attempt`, evidence
  directory) and hands it to the next assessment. Only an assessment that observes what happened can settle it.
  While any attempt is unsettled, `achieved` is refused and the run cannot succeed.

## Where things are

| What | Where |
|---|---|
| The loop (one Workflow function) | [`src/workflow.ts`](src/workflow.ts) |
| Role prompts | [`prompts/rules.md`](prompts/rules.md), [`prompts/assess.md`](prompts/assess.md), [`prompts/work.md`](prompts/work.md) |
| Prompt assembly | [`src/prompt.ts`](src/prompt.ts) |
| Turn Activities and evidence | [`src/activities.ts`](src/activities.ts) |
| Report shapes and JSON Schemas | [`src/contract.ts`](src/contract.ts) |
| Providers | [`src/providers/scripted.ts`](src/providers/scripted.ts), [`src/providers/claude.ts`](src/providers/claude.ts) |
| Worker and CLI | [`src/worker.ts`](src/worker.ts), [`src/cli.ts`](src/cli.ts) |
| Goal and handoff templates | [`templates/GOAL.md`](templates/GOAL.md), [`templates/HANDOFF.md`](templates/HANDOFF.md) |
| Sample | [`examples/slugify/`](examples/slugify/) |
| Provider-free tests | [`test/loop.test.ts`](test/loop.test.ts) |

Each run keeps its evidence in `<goalDir>/.goal-loop/<workflowId>/turn-<n>-<role>/`:
`prompt.md` (the exact prompt), `report.json` (the turn's report), `attempt.json` (Workflow, run and Activity
identity), provider output (`*.stdout`, `*.stderr`, `*.pid`) and `failure.txt` for an interrupted work turn.

## Commands

Prerequisites: Node.js 22.18 or later and the [Temporal CLI](https://docs.temporal.io/cli).

```sh
npm ci
temporal server start-dev     # terminal 1: local Temporal server on localhost:7233
npm run worker                # terminal 2: runs the Workflow and Activities
```

In a third terminal, start a goal and wait for its result:

```sh
id=$(npm run --silent goal -- start <goalDir> --script <script.json>)
npm run --silent goal -- result "$id"
```

`start` reads `<goalDir>/GOAL.md`, starts the Workflow and prints its Workflow ID. `result` waits for the run
and prints `{ outcome, rounds, assessments, summary, unsettled, evidenceDir }`.

| Option | Default | Meaning |
|---|---|---|
| `--provider scripted\|claude` | `scripted` | Who performs the turns |
| `--script <file>` | — | Scripted provider's script (required for `scripted`) |
| `--rounds <n>` | `3` | Work allowance; `0` runs a single assessment |
| `--permission-mode <mode>` | `bypassPermissions` | `claude` provider only; passed unchanged to `claude --permission-mode` |

Set `TEMPORAL_ADDRESS` (default `localhost:7233`) for both the worker and the CLI to use another server.
Inspect a run's native history with `temporal workflow show -w "$id"`; cancel it with
`temporal workflow cancel -w "$id"`.

## Walkthrough: the scripted sample

[`examples/slugify`](examples/slugify/) asks for a `slugify(title)` helper. Its `GOAL.md` names the evidence:
`node --test test/*.test.js` passes. `src/slugify.js` starts as a stub, and `test/slugify.test.js` is the
independent check. Runs work on a copy under `work/` (git-ignored), so the sample stays unchanged.

The scripted provider needs no model credentials. Its worker follows a script; its assessor runs the goal's real
check, so the check decides between achieved and exhausted.

```sh
mkdir -p work && cp -R examples/slugify work/achieved && cp -R examples/slugify work/exhausted

achieved=$(npm run --silent goal -- start work/achieved --script work/achieved/scripts/achieved.json)
npm run --silent goal -- result "$achieved"     # "outcome": "achieved", "rounds": 1, "assessments": 2

exhausted=$(npm run --silent goal -- start work/exhausted --script work/exhausted/scripts/exhausted.json --rounds 2)
npm run --silent goal -- result "$exhausted"    # "outcome": "exhausted", "rounds": 2, "assessments": 3
```

Each result names its `evidenceDir`. For the achieved run:

```sh
ls work/achieved/.goal-loop/"$achieved"                              # turn-1-assess turn-2-work turn-3-assess
cat work/achieved/.goal-loop/"$achieved"/turn-3-assess/prompt.md     # goal, handoff, latest work report, schema
cat work/achieved/.goal-loop/"$achieved"/turn-3-assess/check.stdout  # the check's own output
cat work/achieved/.goal-loop/"$achieved"/turn-3-assess/report.json   # the assessment
```

`scripts/interrupted.json` makes the first work turn hang; with a work deadline it is stopped, kept as an
unsettled attempt and observed by the next assessment. The tests run it with a short deadline (the CLI uses a
one-hour deadline per work turn).

### Script format

```json
{
  "check": ["node", "--test", "test/*.test.js"],
  "work": [
    { "summary": "What round 1 did", "write": { "src/file.js": "file content" } },
    { "summary": "Round 2 is interrupted", "write": { "src/file.js": "partial" }, "then": "fail" }
  ]
}
```

- `check`: command run in the goal directory by every assessment; exit code 0 means the evidence holds.
- `work[n]`: what work round `n + 1` does. `write` maps paths (relative to the goal directory) to contents.
  `then: "fail"` throws after writing; `then: "hang"` starts a process that never exits. The worker appends
  `- Round n: <summary>` to `HANDOFF.md`.
- The scripted assessor settles an interrupted attempt only after reading its evidence directory and seeing that
  no process recorded in it (`*.pid`) is still running.

## Tests

```sh
npm test         # provider-free; starts its own local Temporal server
npm run typecheck
```

[`test/loop.test.ts`](test/loop.test.ts) runs the real Workflow and Activities with the scripted provider on
temporary copies of the sample. It checks that achieved and exhausted differ by the check's result; that a
hanging or failing work turn is not retried by Temporal, that its process is gone, and that the next assessment
receives its identity and evidence before any work runs again; and that an unsettled attempt prevents
achievement until an assessment settles it.

## Live provider: Claude Code

```sh
id=$(npm run --silent goal -- start <goalDir> --provider claude)
npm run --silent goal -- result "$id"
```

Each turn runs a fresh `claude -p --output-format json --json-schema <report schema> --permission-mode <mode>`
in the goal directory with the rendered prompt on stdin. Install and sign in to
[Claude Code](https://docs.claude.com/en/docs/claude-code) first.

Both roles need to run commands: the worker runs tests, and the assessor runs the goal's checks itself. In `-p`
mode, tools that need approval are denied, so the default mode is `bypassPermissions`. Pass another native
mode with `--permission-mode` to narrow it, knowing that a narrower mode can stop the assessor from running the
check. The assessor is told not to change project files; that is a prompt instruction, not enforced.

## Limits

- Plain loop only: no planning stage, steering messages or task graphs.
- No Continue-As-New: keep `--rounds` small so the Workflow history stays small.
- Assessment Activities are retried by Temporal (up to 5 attempts) because they only observe; if every attempt
  fails, the Workflow fails with that error in its history.
- Runs do not commit to Git; inspect and commit the goal directory yourself.
