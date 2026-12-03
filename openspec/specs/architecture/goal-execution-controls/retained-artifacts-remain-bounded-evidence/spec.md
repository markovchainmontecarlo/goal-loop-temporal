# Retained artifacts remain bounded evidence

## Purpose

Current architecture contract for retained artifacts remain bounded evidence in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Retained artifacts remain bounded evidence
Message inspection SHALL read delivery records only when the artifact listing admits them as regular files, SHALL tolerate malformed delivery rows by omitting them and SHALL NOT treat message inclusion or injection as proof that the requested correction was applied.

#### Scenario: Delivery path is a symlink
- **WHEN** a delivery record is not admitted as a regular retained artifact
- **THEN** message inspection does not follow it to claim delivery evidence.

## Evidence

These links identify inspected code and test definitions; no native control or provider execution was performed for this specification.

- [Exact execution implementation](../../../../../packages/pipeline/src/goal-execution.ts): startAuthored, recoverAuthored, resolveGoalChain, watchGoalExecution, followRunHistory, goalControl, submitGoalUpdate, readGoalUpdate and inspectGoalMessages own these requirements.
- [Goal Update handlers](../../../../../packages/pipeline/src/goal-workflow.ts): messageGoal, decideGoal and reassessGoal handlers enforce accepted identities and pending-request rules.
- [Routing definitions](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): native watch tests cover decision/terminal observation, restart after detach, missing Worker queries, messages and rollover.
- [Host definitions](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): message-forwarding and inspection tests distinguish injected, uncertain, next-turn and unavailable delivery facts.
