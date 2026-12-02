---
name: run-goal
description: Prepare a first-person GOAL.md with observable achievement evidence and a HANDOFF.md, then run Plain Goal Direct in this repository (Goal Loop on Temporal) through its single foreground command when the caller authorizes it, and retrieve the run's result and evidence. Use for running a goal or the credential-free example with this repository.
---

# Run a goal with Goal Loop on Temporal

This skill belongs to this repository and uses only its commands and templates. Paths are relative to the
repository root. The [README](../../../README.md) explains Plain Goal Direct and is the reference for every
command used here.

## 1. Check prerequisites

Node.js 22 or later, `python3`, Git and the Temporal CLI (`temporal`) on `PATH`; then `npm ci` once. The run
command starts and stops its own Temporal dev server, so no server or worker needs to be running.

## 2. Credential-free example

To show how the loop works without credentials, run the example (no authorization needed beyond the request to
try it):

```sh
npm run walkthrough -- --out <run-dir>
```

It prints the result (`achieved` after 1 work round and 2 assessments) and every turn's evidence directory.
Continue with step 6. `--script exhausted --rounds 1` shows a run that ends `exhausted`.

## 3. Prepare the workspace and target for a real goal

- **Target**: the Git checkout the worker will change. It must be outside this repository.
- **Workspace**: a separate directory for `GOAL.md`, `HANDOFF.md` and the run's `evidence/`.

## 4. Write GOAL.md and HANDOFF.md

Copy [`templates/GOAL.md`](../../../templates/GOAL.md) to `<workspace>/GOAL.md` and fill it in with the caller:

- **Intent** in the caller's first person ("I want …"), with why it matters. Keep their wording.
- **In scope**, **Requirements** and **Out of scope** as the caller states them. Do not add requirements.
- **Achievement evidence**: something the assessor can run or inspect in the target, such as a command that
  must exit 0. Replace vague evidence with an observable one and confirm the replacement with the caller.

The run binds GOAL.md's exact bytes at start and restores them if they are edited during the run; a changed
goal needs a new run.

Copy [`templates/HANDOFF.md`](../../../templates/HANDOFF.md) to `<workspace>/HANDOFF.md` with starting
context. The assessor keeps the plan there (Plain Goal Direct has no separate planning location) and both roles
save notes with `write_handoff`.

## 5. Launch, only when the caller authorizes it

A live run spends the caller's Claude account usage and lets the worker change the target. Launch only when the
caller has authorized execution, in their request or after you show them GOAL.md, HANDOFF.md and the command.
Without authorization, stop here and give them the command.

Requires Claude Code signed in to the caller's account. Choose the work rounds with the caller (default 5).

```sh
npm run walkthrough -- --live --workspace <workspace> --target <checkout> --rounds <n> --out <run-dir>
```

The command stays in the foreground until the Goal finishes. To send a message while it runs, use the
interactive commands in the README ([Interactive](../../../README.md#interactive-separate-server-worker-and-client)).

## 6. Retrieve the result and evidence

The command prints `state` (`achieved` or `exhausted`), `workRoundsUsed`, `assessments`, `reason` and
`unsettled`, then each turn's evidence directory, and writes `<run-dir>/result.json`. Show the caller:

```sh
cat <run-dir>/result.json                          # result, final assessment, evidence list
cat <workspace>/HANDOFF.md                         # plan and notes the roles saved
git -C <target> log --oneline                      # one commit per work round that changed files
cat <evidence-dir>/report-submission.json          # a turn's accepted report
grep -c '"type":"intent"' <evidence-dir>/observations.jsonl   # host commands the turn ran
```

`request.json` in each evidence directory is the exact turn context, including the principles;
`provider.jsonl` is the ACP stream. A non-empty `unsettled` list names effects no assessment could settle.
