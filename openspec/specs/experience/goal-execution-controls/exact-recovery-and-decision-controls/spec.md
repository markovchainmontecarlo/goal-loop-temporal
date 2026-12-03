# Exact recovery and decision controls

## Purpose

Current experience contract for exact recovery and decision controls in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Removed recovery and decision controls
Goal workflows SHALL NOT wait for recovery or decision controls. `decideGoal` and `reassessGoal`, the client helpers and the `decide-goal` and `reassess-goal` CLI operations SHALL return an immediate typed refusal and SHALL NOT create pending workflow state or a false accepted acknowledgment. A message acknowledgment SHALL mean acceptance only, not verified recovery, goal achievement or uncertain-effect settlement.

#### Scenario: Legacy reassessment request
- **WHEN** a caller submits reassessGoal
- **THEN** it is refused and the run continues through its admitted work rounds and assessments unaffected.

## Evidence

These links identify inspected code and test definitions; no native control or provider execution was performed for this specification.

- [Exact execution implementation](../../../../../packages/pipeline/src/goal-execution.ts): startAuthored, recoverAuthored, resolveGoalChain, watchGoalExecution, followRunHistory, goalControl, submitGoalUpdate, readGoalUpdate and inspectGoalMessages own these requirements.
- [Goal Update handlers](../../../../../packages/pipeline/src/goal-workflow.ts): messageGoal, decideGoal and reassessGoal handlers enforce accepted identities and pending-request rules.
- [Routing definitions](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): native watch tests cover decision/terminal observation, restart after detach, missing Worker queries, messages and rollover.
- [Host definitions](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): message-forwarding and inspection tests distinguish injected, uncertain, next-turn and unavailable delivery facts.
