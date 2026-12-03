# Explicit goal decisions

## Purpose

The Goal workflow never waits for a person to answer a question, restore a goal or approve a change. Choices within admitted discretion become recorded assumptions; limitations requiring changed authority remain unfinished-work findings while permitted execution continues.

## Requirements

### Requirement: No external decision waits
The assessor's decision SHALL be `achieved` or `continue`; worker reports SHALL be `progressed` or `no-progress` with findings and assumptions, and a worker SHALL NOT terminate the parent. The `decideGoal` and `reassessGoal` Updates SHALL be refused immediately and SHALL NOT create pending state or a false accepted acknowledgment.

#### Scenario: Ordinary choice
- **WHEN** a worker meets an in-scope choice the goal does not settle
- **THEN** it chooses, records the assumption and continues.

### Requirement: Assumptions within discretion
Questions within admitted discretion SHALL be recorded as assumptions and supplied to later assessment. A question that requires new authority SHALL remain an unfinished-work finding with relevant observations, not an invented assumption or terminal decision. The assessor SHALL seek alternatives within admitted authority while work rounds or assessment attempts remain.

#### Scenario: Authority limitation
- **WHEN** assessment identifies missing authority for required work
- **THEN** it reports continue with the limitation and any available authorized next work; the limitation does not cause an early terminal outcome.

#### Scenario: Unsupported authority claim
- **WHEN** assessment asserts a limitation without supporting observations
- **THEN** that assertion grants no new authority and cannot end the workflow; the next permitted assessment or work investigates it within existing authority.

#### Scenario: Removed control
- **WHEN** a caller submits `decideGoal` or `reassessGoal`
- **THEN** the Update is refused and the run's progress is unaffected.

### Requirement: Fixed goal restoration
Admission SHALL restore an externally edited `GOAL.md` view from the admitted bytes once per attempt. A proposed replacement goal SHALL never become admitted authority. Restoration failure from storage SHALL be operational evidence, not proof that authority changed; a mismatch of retained goal identity SHALL remain an explicit limitation that prevents effects relying on that identity, not an early terminal outcome.

#### Scenario: Goal edited during a run
- **WHEN** `GOAL.md` differs from the admitted bytes at an attempt
- **THEN** admission restores it and the attempt continues without waiting for anyone.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
