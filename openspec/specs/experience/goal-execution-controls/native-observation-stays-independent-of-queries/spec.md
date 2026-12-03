# Native observation stays independent of queries

## Purpose

Current experience contract for native observation stays independent of queries in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Native observation stays independent of queries
Goal watching SHALL derive terminal, decision, recovery and Workflow Task failure conditions from exact native history and status. History long-polling SHALL remain available while a query waits behind a Workflow Task. Failure observations SHALL refresh native state before diagnosing a potentially superseded task failure.

#### Scenario: Worker is unavailable during query
- **WHEN** a status query cannot finish because no Worker answers it
- **THEN** native history remains observable and caller detachment remains effective.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Execution identity and controls](../../../../../src/goal-execution.ts)
- [CLI](../../../../../src/cli.ts)
- [Native control checks](../../../../../test/cli.test.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
