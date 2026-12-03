# Same-execution recovery

## Purpose

Operational failures inside a Goal run are recovered by the run itself in its next attempt, not by an external recovery Update.

## Requirements

### Requirement: Autonomous next-attempt recovery
Assessment failure, work failure, admission or restoration failure, capability initialization failure and archive failure SHALL be retained as serializable attempt-failure evidence and supplied to the next attempt. Progress SHALL NOT depend on an external recovery Update. Recovery SHALL NOT clear owed work evidence, the last valid assessment or unsettled effects, and SHALL NOT repeat a possibly effectful action before observation.

#### Scenario: Capability factory fails
- **WHEN** a configured capability module fails to initialize for a reason other than a pin mismatch
- **THEN** the failure is recorded as a capability-status observation and the turn continues with the remaining admitted tools; that observation cannot support achievement or settle an unrelated effect.

#### Scenario: Capability pin differs
- **WHEN** the capability module no longer matches its pinned SHA-256
- **THEN** the turn reports an authority conflict, distinct from factory or service failure.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
