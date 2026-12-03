# Bidirectional native chain validation

## Purpose

Current architecture contract for bidirectional native chain validation in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Bidirectional native chain validation
Goal-chain resolution SHALL follow only Continue-As-New edges and check predecessor, first-execution and original-execution identities on both sides. It SHALL refuse repeated runs, missing history, unrelated executions and resets rather than following Workflow identifier reuse or retries.

#### Scenario: Successor belongs to an unrelated chain
- **WHEN** a continuation edge resolves to a run with inconsistent native start identity
- **THEN** chain resolution refuses the reference.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Execution identity and controls](../../../../../src/goal-execution.ts)
- [CLI](../../../../../src/cli.ts)
- [Native control checks](../../../../../test/cli.test.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
