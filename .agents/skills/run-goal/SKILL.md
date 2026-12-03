---
name: run-goal
description: Prepare a first-person GOAL.md with observable achievement evidence and a HANDOFF.md, then run Goal Loop in this repository (Goal Loop on Temporal) through its CLI when the caller authorizes it, and retrieve the run's status, result and evidence. Use for running a goal or the credential-free example with this repository.
---

# Run a goal with Goal Loop on Temporal

This skill belongs to this repository and uses only its commands and templates. Paths are relative to the
repository root. The [README](../../../README.md) explains the loop. [Setup](../../../docs/SETUP.md) owns the
operating commands and configuration; use it for the commands in this procedure.

## 1. Check prerequisites

Node.js 22 or later, `python3`, Git and the Temporal CLI (`temporal`) on `PATH`; then once:

```sh
npm ci && npm run build
```

## 2. Credential-free example

To show how the loop works without credentials, run the example (no authorization needed beyond the request to
try it):

```sh
npm run walkthrough -- --out <run-dir>
```

It prints the result (`achieved` after 1 work round and 2 assessments) and every turn's evidence directory.
`--script exhausted --rounds 1` shows a run that ends `exhausted`. Continue with step 7 to show the evidence.

## 3. Prepare the workspace and target for a real goal

- **Target**: the Git checkout the worker will change. It must be outside this repository.
- **Workspace**: a separate directory for `GOAL.md`, `HANDOFF.md` and the run's `evidence/`.
- **Run directory**: a new directory for the run's configuration and execution reference.

## 4. Write GOAL.md and HANDOFF.md

Copy [`templates/GOAL.md`](../../../templates/GOAL.md) to `<workspace>/GOAL.md` and fill it in with the caller:

- **Intent** in the caller's first person ("I want …"), with why it matters. Keep their wording.
- **In scope**, **Requirements** and **Out of scope** as the caller states them. Do not add requirements.
- **Achievement evidence**: something the assessor can run or inspect in the target, such as a command that
  must exit 0. Replace vague evidence with an observable one and confirm the replacement with the caller.

`init` binds GOAL.md's exact bytes, and the run restores them if they are edited during the run; a changed goal
needs a new run directory.

Copy [`templates/HANDOFF.md`](../../../templates/HANDOFF.md) to `<workspace>/HANDOFF.md` with starting
context. By default the assessor keeps the plan in HANDOFF.md and both roles save notes with `write_handoff`.
If the caller wants the plan in a designated planning location instead, add `--planning <dir>
--planning-instructions <file>` to `init` ([Setup](../../../docs/SETUP.md#configuration)).

Before launch, identify the verification commands, observations and access the Goal requires. For browser
work, identify the declared worker preview or admitted observation capability and its prerequisites.
Record missing access in the handoff; configuration alone does not prove readiness. Reuse valid evidence
and do not introduce a provider rehearsal merely to prepare a run.

## 5. Configure the run

```sh
npm run goal -- init <run-dir> --workspace <workspace> --target <checkout> --rounds <n>
```

Choose the work rounds with the caller (default 5). The default backend is `claude:opus:medium` on the
caller's signed-in Claude account. Add the Setup guide's Configuration options for what the caller asks for: other
or several `--backend` values (Codex needs `--runtime-home`), designated planning, `--preview` or
`--capabilities`.

## 6. Launch, only when the caller authorizes it

A live run spends the caller's account usage and lets the worker change the target. Launch only when the
caller has authorized execution, in their request or after you show them GOAL.md, HANDOFF.md and the commands.
Without authorization, stop here and give them the commands.

```sh
temporal server start-dev                 # unless the caller has a Temporal server (TEMPORAL_ADDRESS)
npm run worker -- <run-dir>               # keep running until the goal ends
npm run goal -- start <run-dir>
```

Run the server and the worker as processes that outlive your own commands. If `start` reports that the start
failed or is uncertain, run `npm run goal -- recover <run-dir> --workflow-id <id>` with the printed id; never
start again.

While it runs:

```sh
npm run goal -- status <run-dir>                       # progress
npm run goal -- message <run-dir> <message-id> <text>  # a caller instruction for the running goal
npm run goal -- cancel <run-dir>                       # only when the caller asks to stop
```

## 7. Retrieve the result and evidence

```sh
npm run goal -- result <run-dir>                   # waits; state, workRoundsUsed, assessments, evidence list
npm run goal -- inspect <run-dir>                  # native status and accepted messages
cat <workspace>/HANDOFF.md                         # plan and notes the roles saved
git -C <checkout> log --oneline                    # one commit per work round that changed files
cat <evidence-dir>/report-submission.json          # a turn's accepted report
```

For the walkthrough, `<run-dir>/result.json` holds the result. `request.json` in each evidence directory is the
exact turn context, including the principles; `provider.jsonl` is the ACP stream; `observations.jsonl` lists
the host commands the turn ran. A non-empty `unsettled` list names effects no assessment could settle. Stop the
worker (Ctrl-C or SIGTERM) after the goal ends.
