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
When input `workWarning` `{afterMs, text}` is present (`afterMs` at least 1000 and below `bounds.turnTimeoutMs`), the host SHALL arm one timer per direct work turn when its provider starts and, at `afterMs`, send `text` once over that turn's live control route; the provider SHALL steer it verbatim into the in-flight prompt. Assessment turns SHALL NOT arm it, and the warning SHALL NOT enter durable messages, the retained request or any prompt.

#### Scenario: Work turn still active at the due time
- **WHEN** a direct work turn's prompt is in flight `afterMs` after its provider started
- **THEN** the turn alone receives the warning text once and its delivery row records the provider's answer.

### Requirement: Work warning outcome record
The host SHALL record one `delivery.jsonl` row per armed turn with `afterMs`, `dueAt`, `sentAt` when sent and outcome `injected`, `unsupported`, `uncertain` (sent, reply lost), `not-active` (no prompt in flight at the due time) or `not-due` (the turn ended first).

#### Scenario: Turn ends first
- **WHEN** the work turn settles before `afterMs`
- **THEN** nothing is sent and the row records `not-due`; no later turn receives the warning.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
