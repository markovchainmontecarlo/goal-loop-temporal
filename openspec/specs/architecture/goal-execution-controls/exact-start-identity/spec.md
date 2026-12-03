# Exact start identity

## Purpose

Current architecture contract for exact start identity in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Exact start identity
The system SHALL start authored execution with conflict policy FAIL and reuse policy REJECT_DUPLICATE. It SHALL retain the native first run identifier rather than silently starting a replacement for the same Workflow identifier.

#### Scenario: Workflow identifier already exists
- **WHEN** start encounters an existing Workflow identifier
- **THEN** it refuses the duplicate start and recovery must inspect native history.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Execution identity and controls](../../../../../src/goal-execution.ts)
- [CLI](../../../../../src/cli.ts)
- [Native control checks](../../../../../test/cli.test.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
