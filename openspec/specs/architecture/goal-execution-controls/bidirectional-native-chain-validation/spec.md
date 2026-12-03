# Bidirectional native chain validation

## Purpose

Current architecture contract for bidirectional native chain validation in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Bidirectional native chain validation
Goal-chain resolution SHALL follow only Continue-As-New edges and check predecessor, first-execution and original-execution identities on both sides. It SHALL refuse repeated runs, missing history, unrelated executions and resets rather than following Workflow identifier reuse or retries.

#### Scenario: Successor belongs to an unrelated chain
- **WHEN** a continuation edge resolves to a run with inconsistent native start identity
- **THEN** chain resolution refuses the reference.

## Evidence

These links identify inspected code and test definitions; no native control or provider execution was performed for this specification.

- [Exact execution implementation](../../../../../packages/pipeline/src/goal-execution.ts): startAuthored, recoverAuthored, resolveGoalChain, watchGoalExecution, followRunHistory, goalControl, submitGoalUpdate, readGoalUpdate and inspectGoalMessages own these requirements.
- [Goal Update handlers](../../../../../packages/pipeline/src/goal-workflow.ts): messageGoal, decideGoal and reassessGoal handlers enforce accepted identities and pending-request rules.
- [Routing definitions](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): native watch tests cover decision/terminal observation, restart after detach, missing Worker queries, messages and rollover.
- [Host definitions](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): message-forwarding and inspection tests distinguish injected, uncertain, next-turn and unavailable delivery facts.
