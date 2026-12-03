# Detachment is local

## Purpose

Current experience contract for detachment is local in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Detachment is local
Aborting a goal watch SHALL detach that observer without canceling the goal. A later watch with the saved exact chain reference SHALL reconstruct observation from native history rather than requiring a separate cursor registry.

#### Scenario: Observer stops watching
- **WHEN** the caller aborts its watch signal
- **THEN** watching reports detached while the native execution continues.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Execution identity and controls](../../../../../src/goal-execution.ts)
- [CLI](../../../../../src/cli.ts)
- [Native control checks](../../../../../test/cli.test.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
