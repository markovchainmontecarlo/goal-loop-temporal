# Exact start and recovery

## Purpose

Current experience contract for exact start and recovery in package-and-cli. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Exact start and recovery
Start SHALL validate the checked project and save a new exact execution reference without overwriting an existing reference. Recovery SHALL search matching native identity and input without starting another execution. Subsequent controls SHALL require exact workflow, run, address and namespace fields.

#### Scenario: Existing execution reference
- **WHEN** start would overwrite an existing execution output file
- **THEN** the CLI refuses and directs the caller to reconnect.

#### Scenario: Matching execution recovered
- **WHEN** recover finds an execution with matching authored identity and accepted input
- **THEN** it can save that reference without issuing a start.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Execution identity and controls](../../../../../src/goal-execution.ts)
- [CLI](../../../../../src/cli.ts)
- [Native control checks](../../../../../test/cli.test.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
