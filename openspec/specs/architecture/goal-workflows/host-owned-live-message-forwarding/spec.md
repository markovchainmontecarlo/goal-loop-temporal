# Host-owned live message forwarding

## Purpose

Current architecture contract for host-owned live message forwarding in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Host-owned live message forwarding

For each active turn, the host SHALL observe messages accepted in its current run after the prompt sequence, enqueue each sequence once and forward through an exact-identity authenticated host-only loopback control route. Credentials SHALL NOT be advertised to the agent. The host SHALL retain message identity, sequence and delivery outcome separately from durable acceptance and prompt inclusion; later fresh turns SHALL retain durable messages.

#### Scenario: Duplicate history observation

- **WHEN** the active turn observer encounters the same accepted message sequence more than once
- **THEN** it enqueues that sequence once for that turn, without promising global exactly-once delivery across turns.

#### Scenario: Invalid control announcement

- **WHEN** a control announcement has mismatched turn identity, a nonloopback route or an invalid credential shape
- **THEN** the host refuses to use it to forward message text.

#### Scenario: No ready live control

- **WHEN** a turn ends before its queued message can reach a ready control route
- **THEN** the delivery record reports next-turn and the durable message remains available to later fresh turns.

### Requirement: Turn-scoped work warning
When input `workWarning` `{afterMs, text}` is present (`afterMs` at least 1000 and below `bounds.turnTimeoutMs`), the host SHALL arm one timer per direct work turn when its provider starts and, at `afterMs`, send `text` once over that turn's live control route; the provider SHALL steer it verbatim into the in-flight prompt. Assessment and preparation turns SHALL NOT arm it, and the warning SHALL NOT enter durable messages, the retained request or any prompt.

#### Scenario: Work turn still active at the due time
- **WHEN** a direct work turn's prompt is in flight `afterMs` after its provider started
- **THEN** the turn alone receives the warning text once and its delivery row records the provider's answer.

### Requirement: Work warning outcome record
The host SHALL record one `delivery.jsonl` row per armed turn with `afterMs`, `dueAt`, `sentAt` when sent and outcome `injected`, `unsupported`, `uncertain` (sent, reply lost), `not-active` (no prompt in flight at the due time) or `not-due` (the turn ended first).

#### Scenario: Turn ends first
- **WHEN** the work turn settles before `afterMs`
- **THEN** nothing is sent and the row records `not-due`; no later turn receives the warning.

## Evidence

These are inspected implementation and test definitions, not results from executing them during baseline authoring.

- [Goal contracts](../../../../../packages/pipeline/src/goal-workflow-contract.ts): goalDocumentProblem, goalWorkflowInputSchema and report/decision/message schemas define admission, authority and bounds.
- [Goal Workflow](../../../../../packages/pipeline/src/goal-workflow.ts): goalWorkflow, decide, recover and Update handlers implement ordering, messages, uncertainty, recovery and rollover.
- [Goal host](../../../../../packages/pipeline/src/goal-workflow-host.ts): prepareGoalWorkflow, assessmentProblem, workProblem and goalWorkflowTurn implement resource admission, fresh turns, corroboration and plan-write admission.
- [Working document owner](../../../../../packages/pipeline/src/goal-documents.mjs): planPath and writeWorkingDocument implement path protection and atomic saves.
- [Native timeout policy](../../../../../packages/pipeline/src/native-attempt.ts): nativeAttemptOptions supplies a technical attempt ceiling without a logical budget.
- [Host tests](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): definitions cover confirmation, role tools, current citations, protected saves, cancellation and capability failures.
- [Routing tests](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): definitions cover assessment order, decisions, uncertain effects, omitted bounds, messages, supervised recovery and rollover.
- [Native goal test](../../../../../packages/pipeline/tests/goal-workflow-native.test.mjs): defines persisted restart and worker-loss qualification with test-owned ACP behavior; this is not real-provider proof.

- [Fresh role provider and capability tool admission](../../../../../packages/pipeline/src/goal-workflow-provider.mjs).
- [Maintained work, assessment and independent-review instructions](../../../../../packages/pipeline/src/goal-workflow-prompts.mjs).
