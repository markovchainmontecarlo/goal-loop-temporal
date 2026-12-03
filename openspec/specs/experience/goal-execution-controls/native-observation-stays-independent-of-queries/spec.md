# Native observation stays independent of queries

## Purpose

Current experience contract for native observation stays independent of queries in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Native observation stays independent of queries
Goal watching SHALL derive terminal, decision, recovery and Workflow Task failure conditions from exact native history and status. History long-polling SHALL remain available while a query waits behind a Workflow Task. Failure observations SHALL refresh native state before diagnosing a potentially superseded task failure.

#### Scenario: Worker is unavailable during query
- **WHEN** a status query cannot finish because no Worker answers it
- **THEN** native history remains observable and caller detachment remains effective.

## Evidence

These links identify inspected code and test definitions; no native control or provider execution was performed for this specification.

- [Exact execution implementation](../../../../../packages/pipeline/src/goal-execution.ts): startAuthored, recoverAuthored, resolveGoalChain, watchGoalExecution, followRunHistory, goalControl, submitGoalUpdate, readGoalUpdate and inspectGoalMessages own these requirements.
- [Goal Update handlers](../../../../../packages/pipeline/src/goal-workflow.ts): messageGoal, decideGoal and reassessGoal handlers enforce accepted identities and pending-request rules.
- [Routing definitions](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): native watch tests cover decision/terminal observation, restart after detach, missing Worker queries, messages and rollover.
- [Host definitions](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): message-forwarding and inspection tests distinguish injected, uncertain, next-turn and unavailable delivery facts.
