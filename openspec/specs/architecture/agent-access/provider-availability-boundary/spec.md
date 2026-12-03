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
Authored turns whose `repository-read` restriction is enforced SHALL use native Activity retry with a provider-limit failure and next-retry delay. Full-access authored turns SHALL be single-attempt and return provider limits and uncertainty to the caller's recovery instead of a native replay. Single-attempt Goal/development operations SHALL compose native timers before their next safe operation.

#### Scenario: Read-only native retry
- **WHEN** a repository-read authored agentTurn fails with a recognized provider limit
- **THEN** native retry retains the same logical call, attempt history and total scheduling bound while using the supported reset delay or 15-minute fallback.

#### Scenario: Full-access authored turn limited
- **WHEN** a full-access authored turn reports a provider limit after dispatch
- **THEN** the turn returns incomplete with its provider-limit metadata and evidence, without automatic Activity retry.

#### Scenario: Effectful operation interrupted
- **WHEN** a Goal or development operation reports a limit after possible effects
- **THEN** its process settles, the native timer waits, and its existing owner observes retained state before continuation rather than using automatic Activity retry.

### Requirement: No separate recovery owner
No separate inference probe, deadline engine, polling service or provider registry SHALL own recovery. Actual business effects SHALL remain governed by their route's uncertainty and settlement contracts.

#### Scenario: Provider limit during effectful work
- **WHEN** a provider limit interrupts a Goal or development operation
- **THEN** the route's existing uncertainty and settlement owners govern its effects, with no added recovery service.

### Requirement: Waiting grants no recovery fact
A timer firing SHALL permit the existing route's next safe provider operation, not establish readiness or settle effects. A repeated recognized limit SHALL wait again. Only a successful actual provider operation SHALL establish observed inference recovery, without proving task completion or goal achievement.

#### Scenario: Usage still exhausted
- **WHEN** the next safe operation after a timer receives another recognized limit
- **THEN** waiting continues with the new evidence and no added logical work allowance.

### Requirement: Workflow-local provider waiting preserves independent work
Within one development execution, provider-dependent stages sharing its selected governed provider SHALL await an already active usage wait before new dispatch. The same Workflow SHALL retain the wait and stage bindings; no cross-execution account coordinator or duplicated native task state SHALL be introduced.

#### Scenario: Sibling task becomes ready
- **WHEN** another task becomes ready while the selected provider has a pending usage wait
- **THEN** its provider stage waits without forfeiting its task traversal, while independent non-provider work remains eligible.

### Requirement: Existing deadlines and native identity remain authoritative
Authored retry caps and total schedule-to-close bounds SHALL remain native and controlling. Goal turn timeouts and development Activity ceilings SHALL remain per-attempt bounds, not total usage-wait deadlines. Cancellation, persisted execution history and compatible-bundle recovery SHALL retain their existing authority.

#### Scenario: Explicit authored cap ends retry
- **WHEN** caller-supplied retry or total scheduling bounds end provider-limit retry
- **THEN** the runner returns incomplete provider-limit evidence without resetting those bounds.

#### Scenario: Persisted restart while waiting
- **WHEN** a waiting execution loses its Worker and the persisted Temporal service is restarted
- **THEN** compatible recovery retains pending retry/timer, stage evidence and counters without repeating acknowledged business work.

## Evidence

Source and test definitions identify the implementation boundary; links do not assert a particular execution result.

The pinned SDK timeout decoder omits the decoded cause while retaining native timeout history. Failed-Activity heartbeat details carry normalized limit evidence through that timeout using the configured payload converter; recovery does not decode raw failure payloads or emulate deadlines.

- [Provider evidence](../../../../../packages/pipeline/src/provider-limit.mjs).
- [Native timer composition](../../../../../packages/pipeline/src/provider-wait.ts).
- [Authored host](../../../../../packages/pipeline/src/authoring-host.ts).
- [Authored runner](../../../../../packages/pipeline/src/authoring.ts).
- [Development orchestration](../../../../../packages/pipeline/src/workflows.ts).
- [Candidate continuation](../../../../../packages/pipeline/src/activities.ts).
