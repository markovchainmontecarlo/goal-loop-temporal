# Exact recovery and decision controls

## Purpose

Current experience contract for exact recovery and decision controls in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Unsupported recovery and decision controls
Goal workflows SHALL NOT wait for recovery or decision controls. The `decideGoal` and `reassessGoal` Updates SHALL return an immediate typed refusal and SHALL NOT create pending workflow state or a false accepted acknowledgment. A message acknowledgment SHALL mean acceptance only, not verified recovery, goal achievement or uncertain-effect settlement.

#### Scenario: Unsupported reassessment request
- **WHEN** a caller submits reassessGoal
- **THEN** it is refused and the run continues through its admitted work rounds and assessments unaffected.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Execution identity and controls](../../../../../src/goal-execution.ts)
- [CLI](../../../../../src/cli.ts)
- [Native control checks](../../../../../test/cli.test.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
