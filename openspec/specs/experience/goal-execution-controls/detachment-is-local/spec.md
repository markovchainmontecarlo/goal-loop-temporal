# Detachment is local

## Purpose

Current experience contract for detachment is local in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Detachment is local
Aborting a goal watch SHALL detach that observer without canceling the goal. A later watch with the saved exact chain reference SHALL reconstruct observation from native history rather than requiring a separate cursor registry.

#### Scenario: Observer stops watching
- **WHEN** the caller aborts its watch signal
- **THEN** watching reports detached while the native execution continues.

## Evidence

These links identify inspected code and test definitions; no native control or provider execution was performed for this specification.

- [Exact execution implementation](../../../../../packages/pipeline/src/goal-execution.ts): startAuthored, recoverAuthored, resolveGoalChain, watchGoalExecution, followRunHistory, goalControl, submitGoalUpdate, readGoalUpdate and inspectGoalMessages own these requirements.
- [Goal Update handlers](../../../../../packages/pipeline/src/goal-workflow.ts): messageGoal, decideGoal and reassessGoal handlers enforce accepted identities and pending-request rules.
- [Routing definitions](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): native watch tests cover decision/terminal observation, restart after detach, missing Worker queries, messages and rollover.
- [Host definitions](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): message-forwarding and inspection tests distinguish injected, uncertain, next-turn and unavailable delivery facts.
