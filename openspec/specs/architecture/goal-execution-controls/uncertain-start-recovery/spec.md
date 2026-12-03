# Uncertain start recovery

## Purpose

Current architecture contract for uncertain start recovery in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Uncertain start recovery
Recovery SHALL compare original history against the exact Workflow type, queue and canonical input. It SHALL refuse absent original history, reset identity or mismatches; goal-chain recovery MAY traverse verified continuation history to recover the original reference.

#### Scenario: Existing input differs
- **WHEN** a discovered execution has different original input
- **THEN** recovery returns refused instead of attaching it as the requested execution.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Execution identity and controls](../../../../../src/goal-execution.ts)
- [CLI](../../../../../src/cli.ts)
- [Native control checks](../../../../../test/cli.test.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
