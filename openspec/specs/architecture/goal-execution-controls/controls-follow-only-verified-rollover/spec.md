# Controls follow only verified rollover

## Purpose

Current architecture contract for controls follow only verified rollover in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Controls follow only verified rollover
A goal control SHALL retry against a verified successor if the run rolls over during the request. If resolution still identifies the same run, the original operation failure SHALL propagate instead of blind retry.

#### Scenario: Update races with Continue-As-New
- **WHEN** a control fails while native history establishes a successor
- **THEN** the control is attempted on that verified successor.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Execution identity and controls](../../../../../src/goal-execution.ts)
- [CLI](../../../../../src/cli.ts)
- [Native control checks](../../../../../test/cli.test.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
