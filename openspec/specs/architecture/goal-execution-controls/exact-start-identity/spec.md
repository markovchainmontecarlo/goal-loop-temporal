# Exact start identity

## Purpose

Current architecture contract for exact start identity in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Exact start identity
The system SHALL start authored execution with conflict policy FAIL and reuse policy REJECT_DUPLICATE. It SHALL retain the native first run identifier rather than silently starting a replacement for the same Workflow identifier.

#### Scenario: Workflow identifier already exists
- **WHEN** start encounters an existing Workflow identifier
- **THEN** it refuses the duplicate start and recovery must inspect native history.

## Evidence

These links identify inspected code and test definitions; no native control or provider execution was performed for this specification.

- [Exact execution implementation](../../../../../packages/pipeline/src/goal-execution.ts): startAuthored, recoverAuthored, resolveGoalChain, watchGoalExecution, followRunHistory, goalControl, submitGoalUpdate, readGoalUpdate and inspectGoalMessages own these requirements.
- [Goal Update handlers](../../../../../packages/pipeline/src/goal-workflow.ts): messageGoal, decideGoal and reassessGoal handlers enforce accepted identities and pending-request rules.
- [Routing definitions](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): native watch tests cover decision/terminal observation, restart after detach, missing Worker queries, messages and rollover.
- [Host definitions](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): message-forwarding and inspection tests distinguish injected, uncertain, next-turn and unavailable delivery facts.
