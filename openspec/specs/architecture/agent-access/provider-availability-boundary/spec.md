# Provider availability boundary

## Purpose

Keep provider-limit interpretation at the admitted host boundary and recovery in existing native Temporal retry or timer composition, without another execution or account-state owner.

## Requirements

### Requirement: Provider boundaries preserve limit evidence
The host SHALL normalize supported rate-limit and usage-exhaustion evidence before generic error flattening or report parsing. It SHALL preserve reason, applicable reset hint and attempt evidence across fresh/warm sessions and subprocesses. Pinned typed failure metadata SHALL be correlated to the active session/turn; warnings, context/budget limits and arbitrary model prose SHALL NOT become usage exhaustion.

#### Scenario: Provider-owned synthetic exhaustion
- **WHEN** the pinned Claude adapter identifies a synthetic subscription-limit banner and emits negotiated typed failure metadata
- **THEN** the host classifies exhausted usage without requiring a successful prior response or treating model-authored prose as provider evidence.

#### Scenario: Codex typed rate limit
- **WHEN** the pinned Codex adapter emits negotiated rate-limit metadata without a reset hint
- **THEN** classification survives the candidate subprocess and uses the 15-minute fallback rather than an invented reset.

#### Scenario: Warning before successful completion
- **WHEN** a provider warning accompanies a successful turn
- **THEN** the completed result remains complete and no usage wait is introduced.

#### Scenario: AIR declaration preserves host consumers
- **WHEN** a built-in adapter receives the pinned AIR sessionFailure declaration
- **THEN** the host SHALL account for AIR tool presentation while preserving tool-call correlation, MCP permission restrictions and native Goal evidence semantics.

### Requirement: Native recovery ownership follows effect semantics
Goal turns SHALL be single-attempt and return provider limits and uncertainty to the Workflow. The Workflow SHALL compose native timers before its next safe operation rather than replay possibly effectful work.

#### Scenario: Full-access Goal turn limited
- **WHEN** a full-access Goal turn reports a provider limit after dispatch
- **THEN** the turn returns incomplete with its provider-limit metadata and evidence, without automatic Activity retry.

#### Scenario: Effectful operation interrupted
- **WHEN** a Goal operation reports a limit after possible effects
- **THEN** its process settles, the native timer waits, and its existing owner observes retained state before continuation rather than using automatic Activity retry.

### Requirement: No separate recovery owner
No separate inference probe, deadline engine, polling service or provider registry SHALL own recovery. Actual business effects SHALL remain governed by their route's uncertainty and settlement contracts.

#### Scenario: Provider limit during effectful work
- **WHEN** a provider limit interrupts a Goal operation
- **THEN** the route's existing uncertainty and settlement owners govern its effects, with no added recovery service.

### Requirement: Waiting grants no recovery fact
A timer firing SHALL permit the existing route's next safe provider operation, not establish readiness or settle effects. A repeated recognized limit SHALL wait again. Only a successful actual provider operation SHALL establish observed inference recovery, without proving task completion or goal achievement.

#### Scenario: Usage still exhausted
- **WHEN** the next safe operation after a timer receives another recognized limit
- **THEN** waiting continues with the new evidence and no added logical work allowance.

### Requirement: Existing deadlines and native identity remain authoritative
Activity scheduling bounds SHALL remain native and controlling. Goal turn timeouts SHALL remain per-attempt bounds, not total usage-wait deadlines. Cancellation, persisted execution history and compatible-bundle recovery SHALL retain their existing authority.

#### Scenario: Persisted restart while waiting
- **WHEN** a waiting execution loses its Worker and the persisted Temporal service is restarted
- **THEN** compatible recovery retains pending retry/timer, stage evidence and counters without repeating acknowledged business work.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [ACP and native settings](../../../../../src/agent-acp.mjs)
- [Goal admission](../../../../../src/goal-workflow-host.ts)
- [Controlled ACP checks](../../../../../test/acp.test.mjs)
- [Host and provider selection checks](../../../../../test/host.test.mjs)
