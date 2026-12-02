---
name: run-goal
description: Prepare a first-person GOAL.md with observable achievement evidence and a HANDOFF.md, then run the plain goal loop in this repository (Goal Loop on Temporal) through its own commands when the caller authorizes it, and retrieve the run's result and evidence. Use for running a goal with this example.
---

# Run a goal with Goal Loop on Temporal

This skill belongs to this repository and uses only its commands and templates. Paths below are relative to the
repository root. The [README](../../../README.md) explains the loop; its [Commands](../../../README.md#commands)
section is the reference for every command used here.

## 1. Prepare the goal directory

Pick the directory the run will work in (the *goal directory*). For a new request it holds the files to change
and the check that proves the result. To try the shipped sample, copy it: `mkdir -p work && cp -R examples/slugify work/<name>`.

## 2. Write GOAL.md

Copy [`templates/GOAL.md`](../../../templates/GOAL.md) to `<goalDir>/GOAL.md` and fill it in with the caller:

- **Intent** in the caller's first person ("I want …"), with why it matters. Keep their wording.
- **In scope**, **Requirements** and **Out of scope** as the caller states them. Do not add requirements.
- **Achievement evidence**: something an assessor can run or inspect and observe, such as a command that must
  exit 0 (`node --test test/*.test.js` passes). Replace vague evidence ("works well") with an observable one,
  and confirm the replacement with the caller.

GOAL.md is fixed once the run starts: `start` reads it once and the run never rereads it.

## 3. Write HANDOFF.md

Copy [`templates/HANDOFF.md`](../../../templates/HANDOFF.md) to `<goalDir>/HANDOFF.md`. Replace the first line
with starting context: where the code is, what exists, what the first worker should know. Put first steps
under `## Plan`. Workers update this file every turn.

## 4. Choose the provider

- **scripted** (no credentials): needs a script. Use one of the sample's scripts (`scripts/achieved.json`,
  `scripts/exhausted.json`, `scripts/interrupted.json`) for the slugify sample, or write one for the request in
  the [script format](../../../README.md#script-format). Its `check` must be the GOAL.md achievement evidence.
- **claude** (live): requires Claude Code installed and signed in. See the README's
  [live provider](../../../README.md#live-provider-claude-code) section for `--permission-mode`.

Choose `--rounds` with the caller (default 3).

## 5. Launch, only when the caller authorizes it

Show the caller the GOAL.md, the HANDOFF.md and the command you will run, and launch only after they authorize
execution. If the caller has not authorized it, stop here and give them the commands.

The Temporal server and worker must be running (`temporal server start-dev` and `npm run worker`, after
`npm ci`). Then, from the repository root:

```sh
id=$(npm run --silent goal -- start <goalDir> --script <script.json>)
npm run --silent goal -- result "$id"
```

For the live provider replace `--script <script.json>` with `--provider claude`. Keep the Workflow ID (`$id`).

## 6. Retrieve the result and evidence

`result` waits for the run and prints `outcome` (`achieved` or `exhausted`), `rounds`, `assessments`,
`summary`, `unsettled` (interrupted attempts nobody settled) and `evidenceDir`. Show the caller:

- the result JSON;
- `ls <evidenceDir>`: one `turn-<n>-<role>/` directory per turn;
- the last assessment's `report.json` and `prompt.md`, and for the scripted provider its `check.stdout`;
- any `failure.txt` in a work turn, which marks an interrupted attempt.

`temporal workflow show -w "$id"` shows the run's native Temporal history.
