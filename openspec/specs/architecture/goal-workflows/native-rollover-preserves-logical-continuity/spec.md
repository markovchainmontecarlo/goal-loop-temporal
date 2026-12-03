# Native rollover preserves logical continuity

## Purpose

Continue-As-New is native logical continuity, not an exit or a new allowance.

## Requirements

### Requirement: Native rollover preserves logical continuity
The Workflow SHALL Continue-As-New only at a completed-attempt boundary with no active Activity or child, and SHALL carry the fixed goal, consumed work rounds, logical assessment count, unsettled attempts at the current opportunity, acknowledged role checkpoints, messages, attempt failures, assessment availability, working-turn identities and uncertainty. A continuation SHALL match the exact native predecessor.

#### Scenario: Rollover before the final assessment
- **WHEN** rollover occurs after a work phase
- **THEN** the successor's next assessment assesses that work without an additional work round or a lost assessor checkpoint.

### Requirement: Bounded archive
Archive production SHALL be one bounded attempt. On failure the diagnostic and the complete state SHALL be carried in the native continuation instead of being cleared, and the archive SHALL NOT be retried repeatedly or gate work-round consumption.

#### Scenario: Rollover archive cannot be retained
- **WHEN** archive creation fails before Continue-As-New
- **THEN** the run continues as new with its full evidence and the archive failure recorded, without resetting or consuming the allowance.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
