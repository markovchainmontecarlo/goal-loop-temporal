# Content-bound Update correlation

## Purpose

Current architecture contract for content-bound update correlation in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Content-bound Update correlation
Message and decision submissions SHALL use stable Update identifiers bound to their content. Lost acknowledgments SHALL be recovered by reading the same Update identifier across the verified chain. Explicit Workflow Update refusals SHALL reach the caller rather than being interpreted as accepted work.

#### Scenario: Message identity is reused with different content
- **WHEN** a caller changes an already accepted message's text
- **THEN** the content-bound submission reaches validation and is refused instead of reusing a misleading acknowledgment.

## Evidence

These links identify inspected code and test definitions; no native control or provider execution was performed for this specification.

- [Exact execution implementation](../../../../../packages/pipeline/src/goal-execution.ts): startAuthored, recoverAuthored, resolveGoalChain, watchGoalExecution, followRunHistory, goalControl, submitGoalUpdate, readGoalUpdate and inspectGoalMessages own these requirements.
- [Goal Update handlers](../../../../../packages/pipeline/src/goal-workflow.ts): messageGoal, decideGoal and reassessGoal handlers enforce accepted identities and pending-request rules.
- [Routing definitions](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): native watch tests cover decision/terminal observation, restart after detach, missing Worker queries, messages and rollover.
- [Host definitions](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): message-forwarding and inspection tests distinguish injected, uncertain, next-turn and unavailable delivery facts.
