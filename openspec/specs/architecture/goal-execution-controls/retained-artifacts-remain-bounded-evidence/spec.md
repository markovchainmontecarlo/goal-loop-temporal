# Retained artifacts remain bounded evidence

## Purpose

Current architecture contract for retained artifacts remain bounded evidence in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Retained artifacts remain bounded evidence
Message inspection SHALL read delivery records only when the artifact listing admits them as regular files, SHALL tolerate malformed delivery rows by omitting them and SHALL NOT treat message inclusion or injection as proof that the requested correction was applied.

#### Scenario: Delivery path is a symlink
- **WHEN** a delivery record is not admitted as a regular retained artifact
- **THEN** message inspection does not follow it to claim delivery evidence.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Execution identity and controls](../../../../../src/goal-execution.ts)
- [CLI](../../../../../src/cli.ts)
- [Native control checks](../../../../../test/cli.test.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
