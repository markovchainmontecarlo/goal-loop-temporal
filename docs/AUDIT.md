# Plain Goal Direct fidelity audit

This audit compares OpenSpec Temporal's Plain Goal Direct with this standalone example, lists every material
difference and records how each was resolved and checked.

| | Revision |
|---|---|
| Reference | `openspec-temporal` `19467ebc29c786aca8332635551dfb43abd9e21e`, package `packages/pipeline` (abbreviated `P/`) |
| Standalone baseline | `goal-loop-temporal` `477c5daba7f041e60d62185080a294e9f76af4c8` (abbreviated `B/`) |
| Repaired candidate | this repository (`S/`); the verified commit is recorded under [Repair evidence](#repair-evidence) |

The reference was read only through `git show` and `git archive`. Line numbers refer to those revisions.

## How Plain Goal Direct works in the reference

A Plain Goal Direct run is one `goalWorkflow` execution (`P/src/goal-workflow.ts`) with the Claude built-in ACP
profile, a workspace holding `GOAL.md` and `HANDOFF.md`, and a separate Git target checkout.

1. **Admission.** The input names an ACP backend, the SHA-256 of the confirmed `GOAL.md`, sessions (default
   assessor `continuing`, worker `fresh`) and `bounds.workRounds` (default 5)
   (`P/src/goal-workflow-contract.ts:55-87`). The host admits the exact backend and profile, requires an explicit
   Claude `expectedKind` (`account` or `api_key`; `api_key` forces fresh sessions) and binds the exact GOAL.md
   bytes into `evidence/<run>/goal-0.md` (`P/src/goal-workflow-host.ts:104-130`, `:303-343`).
2. **Loop.** Assess first; each valid `continue` assessment that permits work dispatches one work round; every
   work round is followed by an assessment unless `assessAfterLastWork` is false. Work is never retried: an
   interrupted round is consumed and its identity goes to the next assessment as an uncertain effect.
   `achieved` requires no unsettled effects. Each assessment opportunity has three paced attempts. A `wait`
   decision holds a durable timer; scope concerns withhold work. Messages arrive through the `messageGoal`
   Update; `goalWorkflowStatus` is the Query; long runs roll over with Continue-As-New and an archived state
   (`P/src/goal-workflow.ts:13-30`, `:115-164`, `:311-329`).
3. **Turns.** Each turn is one `goalWorkflowTurn` Activity. It writes `request.json` with the goal, handoff,
   previous reports, effects, messages and the complete engineering principles (`P/src/goal-workflow-host.ts:461`),
   commits the target before and after each work round (`:286-292`, `:476`, `:512`) and runs the provider under the
   workspace and checkout locks: `python3 native-lock.py … node goal-workflow-provider.mjs request.json` (`:480`).
4. **Provider.** `P/src/goal-workflow-provider.mjs` builds the host tools — `command` (Claude's Bash is aliased to
   it), `write_handoff` and `submit_report` — behind an MCP HTTP bridge, renders the prompt with
   `turnPrompt(…) + '\n' + reportInstructions()` (`:133`) and runs one ACP turn through the pinned
   `@agentclientprotocol/claude-agent-acp` adapter (`P/src/agent-acp.mjs`). The session channel is
   sha256({workflow, role}); a continuing assessor resumes its saved session with `session/load`.
5. **Reports.** `submit_report` validates the role schema, corroborates the report against this turn's
   observations, and for a workable `continue` requires a nonempty saved plan, which in plain mode is HANDOFF.md
   (`P/src/goal-workflow-provider.mjs:123`, `P/tools/goal-preparation.mjs:24-28,92-95`). Rejections return to the
   model as tool errors so it can correct the report in the same turn.

## Trace: reference to standalone

| Concern | Reference | Baseline `B/` (477c5da) | Repaired `S/` |
|---|---|---|---|
| Worker and assessor prompts | `P/src/goal-workflow-prompts.mjs` (shared boundaries `:6-27`, `workPrompt` `:29-44`, `assessmentPrompt` `:48-74`, `turnPrompt` `:87-112`) | Rewritten in `B/prompts/rules.md`, `assess.md`, `work.md`, rendered by `B/src/prompt.ts:10-26` | [`src/goal-workflow-prompts.mjs`](../src/goal-workflow-prompts.mjs), byte-identical |
| Report instructions | `P/src/agent-report.mjs:7-17` | JSON Schema appended to the prompt | [`src/agent-report.mjs`](../src/agent-report.mjs), byte-identical |
| Engineering principles | `P/docs/engineering-principles.md` via `P/src/engineering-guidance.mjs` | absent | [`docs/engineering-principles.md`](engineering-principles.md) and [`src/engineering-guidance.mjs`](../src/engineering-guidance.mjs), byte-identical |
| Verification wording in Tools section | `P/src/agent-settings.mjs` (`goalVerificationInstructions`) | absent | [`src/agent-settings.mjs`](../src/agent-settings.mjs), byte-identical |
| Turn flow and Workflow state | `P/src/goal-workflow.ts` | `B/src/workflow.ts:14-99` | [`src/goal-workflow.ts`](../src/goal-workflow.ts), byte-identical |
| Input, reports, structural checks | `P/src/goal-workflow-contract.ts` | `B/src/contract.ts:31-39` | [`src/goal-workflow-contract.ts`](../src/goal-workflow-contract.ts), trimmed (T3) |
| Host Activities, admission, evidence, commits, locks | `P/src/goal-workflow-host.ts` | `B/src/activities.ts` | [`src/goal-workflow-host.ts`](../src/goal-workflow-host.ts), trimmed (T1) |
| Provider, tools, report path | `P/src/goal-workflow-provider.mjs`, `P/src/agent-tool-bridge.mjs`, `P/src/host-process.mjs` | `B/src/providers/claude.ts:6-25` (`claude -p`), `B/src/providers/scripted.ts` | [`src/goal-workflow-provider.mjs`](../src/goal-workflow-provider.mjs) trimmed (T2); bridge and host command byte-identical |
| ACP session, Bash alias, steering, session resume | `P/src/agent-acp.mjs` | absent | [`src/agent-acp.mjs`](../src/agent-acp.mjs), byte-identical |
| Locks and Git commits | `P/src/native-lock.py`, `P/src/checkout-git.mjs`, `P/tools/execution-candidates.mjs`, `P/tools/hosted-delivery.mjs` | absent | same files; lock byte-identical, the rest trimmed (T4) |
| Message and history helpers | `P/src/goal-execution.ts` | absent | [`src/goal-execution.ts`](../src/goal-execution.ts), trimmed (T5) |
| Agent host validation | `P/src/authoring-host.ts` | absent | [`src/authoring-host.ts`](../src/authoring-host.ts), trimmed (T6) |
| Durable working documents | `GOAL.md` bound by hash and restored; `HANDOFF.md` written by `write_handoff` (`P/src/goal-documents.mjs`) | GOAL.md in the Workflow input, HANDOFF.md edited by the worker | same as reference; `goal-documents.mjs` byte-identical |
| Attempt evidence | hashed attempt directories (`P/src/authoring-artifacts.mjs:5`): `request.json`, `provider.jsonl`, `observations.jsonl`, `report-submission.json`, `terminal-result.json`, `provider-result.json`, `commits.jsonl`, `delivery.jsonl`, `process-N.*` | `.goal-loop/<id>/turn-<n>-<role>/` | same as reference |
| Entry points | `goal-workflow-host` exports used by the package CLI and worker | `B/src/worker.ts`, `B/src/cli.ts` | [`src/worker.ts`](../src/worker.ts), [`src/cli.ts`](../src/cli.ts), [`src/walkthrough.ts`](../src/walkthrough.ts) (new, use the host exports unchanged) |

## Findings and dispositions

Each finding is a material difference between `B/` and the reference. All were repaired by extracting the
reference modules rather than rewriting them.

| # | Finding at `B/` | Consequence | Resolution in `S/` | Check |
|---|---|---|---|---|
| F1 | Prompts rewritten; no shared authority boundary, no delegated verification mandate, no File discovery, Tools or report instructions, no engineering principles | The roles received different instructions | Reference prompt, report and principles modules copied verbatim; old prompts and renderer deleted | Parity: byte-identical prompts in six scenarios |
| F2 | Live path was `claude -p` print mode; no ACP, MCP bridge, Bash alias or steering | Different provider, tools and process ownership | Reference ACP module, bridge and host command copied verbatim; print provider deleted | Parity (ACP messages), `test/acp.test.mjs` |
| F3 | No host tools; reports returned as `structured_output` | No `submit_report` validation, rejection and correction | Reference provider (T2) with `command`, `write_handoff`, `submit_report` in the reference order and wording | Parity (tool definitions), `test/acp.test.mjs` |
| F4 | Report schema lacked citations, scope, authority, assumptions, wait and effects; no corroboration | Achievement and effect settlement could not be checked | Reference contract (T3) | `test/acp.test.mjs` (fresh-observation and effect checks) |
| F5 | Both roles fresh | The assessor's continuing session was missing | Default sessions from the reference contract: assessor continuing, worker fresh | Parity (`session/load`), walkthrough test |
| F6 | Assessment retried ×5 by Temporal (`B/src/workflow.ts:15`); default 3 rounds (`B/src/cli.ts:16`); no Update, Query, Continue-As-New, wait timer, scope withholding, `assessAfterLastWork`, GOAL.md hash admission | Different loop | Reference `goal-workflow.ts` verbatim | `test/routing.test.mjs` (39 scenarios) on both implementations |
| F7 | Only failed work became unsettled (`B/src/workflow.ts:84-97`); no action ledger, no uncertain command effects | Uncertain effects could be repeated or ignored | Reference ledger and `uncertainEffects` | `test/acp.test.mjs` (interrupted command), routing tests |
| F8 | One directory held code, GOAL.md and HANDOFF.md; no separate Git target, commits, locks or hashed evidence | Different durable state | Workspace plus Git target, reference host commits and locks | walkthrough test, `test/acp.test.mjs` |
| F9 | `.ts` run directly with TypeScript 7 and `allowImportingTsExtensions` | Copied modules could not stay verbatim | Reference build model: `tsc` 5.9.3 to `dist/`, `src/native-lock.py` copied (`P/package.json:84`) | `npm run build`, `npm run typecheck` |
| F10 | Three terminals and a shared server | Hard to run under foreground-only hosts | `npm run walkthrough` owns an ephemeral Temporal server; the multi-terminal path stays | walkthrough test, clean-checkout run |

### Already matching at `B/`

Assess first and after every work round; single-attempt work with `WAIT_CANCELLATION_COMPLETED`; an unsettled
attempt blocks achievement; `workRounds: 0` assesses only; `achieved` and `exhausted` outcomes; fixed GOAL.md and
mutable HANDOFF.md; heartbeats; a credential-free run on a real Temporal server.

### Trims

The trimmed files keep the prompt text, tool descriptions and schemas, session defaults and every branch Plain
Goal Direct reaches. Only code reachable from other arrangements was removed.

| | File | Removed |
|---|---|---|
| T1 | `src/goal-workflow-host.ts` | Preview, capability modules, planning location, Goal Development, alternating and predecessor support, provider resolution. Admission refuses `predecessor` and `alternating` inputs instead of ignoring them. |
| T2 | `src/goal-workflow-provider.mjs` | Preview tool, capability tools, preparation and review roles, targetless workspace read tools, `write_plan`. The `goalPlanningEligible` term for preparation reviewers is always false in plain mode and was dropped. |
| T3 | `src/goal-workflow-contract.ts` | `acknowledgedDevelopmentDeliveries` (Goal Development); a type import from the package's `activities.js` became `unknown`. |
| T4 | `src/checkout-git.mjs`, `tools/execution-candidates.mjs`, `tools/hosted-delivery.mjs` | Merge and absorb operations; only `commit`, `checkoutRoot`, `writerLock` and `runDeliveryCommand` remain. |
| T5 | `src/goal-execution.ts`, `tools/goal-preparation.mjs` | Development and preparation helpers; `followRunHistory`, `goalMessagesInHistory`, `startAuthored`, `submitGoalMessage` and saved-plan admission remain. |
| T6 | `src/authoring-host.ts`, `src/worker.ts` | Non-goal host options; the worker reads a run directory. |

### Deliberate exclusions

These are reachable only through host options a plain run does not set, so they are excluded and refused or
absent rather than emulated: a separate planning location and `write_plan` (plain mode keeps its plan in
HANDOFF.md, `P/tools/goal-preparation.mjs:92-95`); capability modules; the preview and `open_preview`; the
targetless workspace read tools (a plain run here always has a Git target, `P/examples/build-and-verify/goal-host.json:7-8`);
planned preparation, predecessor import and alternation (refused at admission); Codex and custom ACP profiles.

The reference routing suite has 11 scenarios for those arrangements (planned preparation 4, predecessor 5, the
goal watch CLI 2). They were not ported. The other 39 run unchanged against both implementations.

## Credential-free route

The credential-free walkthrough and checks use the real adapter and the same loop. Two pieces are local:

- [`src/scripted-model.mjs`](../src/scripted-model.mjs) is a loopback Anthropic Messages server that replays the
  model's tool choices from a script. Everything else — adapter, MCP bridge, host command, report validation,
  Temporal — runs as in a live run.
- The run uses the **account** profile so the default continuing assessor works. A disposable `HOME` holds Claude
  user settings that point Claude Code at the loopback server, and a placeholder `CLAUDE_CODE_OAUTH_TOKEN` gives
  the session an account identity (`P/src/agent-acp.mjs` reports such a token as an account identified by its
  fingerprint). The reference's account route removes API-key and base-URL variables from the adapter's
  environment, which is why the redirect lives in the user settings.

A cold adapter start can exceed the runtime's fixed 15-second bound on the first authentication observation. The
turn then ends incomplete before any prompt. The Workflow treats it as an ordinary failed attempt; the audit and
test harness rerun such a scenario at most twice.

## Verification

| Check | What it compares | Command |
|---|---|---|
| Prompt, tool and session parity | Drives six turn scenarios through both implementations with the real adapter: initial assessment, continuing assessment (resumed session), work with user messages, assessment after interrupted work, final assessment with archive, post-rollover assessment. Compares every Anthropic Messages request (prompt, system prompt, tool definitions including the loaded goal tools), every ACP message the runtime sent (`initialize`, `session/new` or `session/load` with MCP servers and Claude `_meta`, `session/set_config_option`, `session/prompt`) and each turn result. Checks the live steering text, 22 verbatim files, and that a one-byte prompt change and the baseline's prompt are detected. | `GOAL_REFERENCE_REPOSITORY=<openspec-temporal> npm run parity` ([`audit/parity.mjs`](../audit/parity.mjs)) |
| Behavior on both implementations | Runs `test/routing.test.mjs` (39 Workflow scenarios) and `test/acp.test.mjs` (4 controlled ACP scenarios) against each implementation and requires identical, passing outcomes | `GOAL_REFERENCE_REPOSITORY=<openspec-temporal> npm run behavior` ([`audit/behavior.mjs`](../audit/behavior.mjs)) |
| Controlled ACP | Real adapter, bridge and host command: session controls, Bash alias, continuing session, prompt with principles, HANDOFF plan admission, report rejection and correction, fresh-observation corroboration, interrupted command → unsettled effects addressed by the next assessment, attempt evidence | `npm test` ([`test/acp.test.mjs`](../test/acp.test.mjs)) |
| Walkthrough | Achieved and exhausted runs through the single command | `npm test` ([`test/walkthrough.test.mjs`](../test/walkthrough.test.mjs)) |

The normalized values in the parity comparison are the Messages `metadata.user_id` (a random device and session
identity), ACP session IDs, and the per-turn loopback bridge port and bearer credential.

## Repair evidence

The verified code candidate is `a1c466b225e941b2b692f25429b31c039ee3bdd1`. The commit that adds this section
changes only this document. The machine-readable results (`parity.json`, `behavior.json`, the walkthrough
results and the live run's workspace and evidence) are kept with the goal's worker observations, outside this
repository. The commands above reproduce them.

| Check | Run on | Result |
|---|---|---|
| `npm ci`, `npm run typecheck`, `npm run build` | fresh clone of `a1c466b` | all exit 0 |
| `npm test` | fresh clone of `a1c466b` | 45/45 pass: routing 39, controlled ACP 4, walkthrough 2 |
| `npm run parity` | `a1c466b` (clean) against reference `19467ebc` | All 6 scenarios identical in Messages requests, ACP client messages and turn results. The continuing and post-rollover scenarios send `session/load` and report `resumed`. 22 verbatim files are identical and the steering text is identical. A one-byte assessor prompt change is detected at both boundaries, and the baseline's prompt is absent. |
| `npm run behavior` | `a1c466b` (clean) against reference `19467ebc` | 43 scenarios pass on both implementations; no differing outcomes; both exit 0 |
| README walkthrough and repo-local skill walkthrough (credential-free) | fresh clone of `a1c466b` | `achieved`: 1 work round, 2 assessments, default sessions |
| Live walkthrough: `npm run walkthrough -- --live --rounds 1` (signed-in Claude account, `opus`, default sessions) | `a1c466b`, disposable slugify workspace and target | `achieved`: 1 work round, 2 assessments, no unsettled effects. Both assessor turns delegated verification through Claude's `Agent` tool (1 call in the first assessment, 2 in the second). The second assessment resumed the first assessment's session: `resumed: true`, same ACP session ID. The worker turn was fresh. The host committed the work round in the target (`Goal direct work round 1: complete`). |
