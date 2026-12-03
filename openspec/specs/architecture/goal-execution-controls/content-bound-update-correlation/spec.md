# Content-bound Update correlation

## Purpose

Current architecture contract for content-bound update correlation in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Content-bound Update correlation
Message submissions SHALL use stable Update identifiers bound to their content. Lost acknowledgments SHALL be recovered by reading the same Update identifier across the verified chain. Explicit Workflow Update refusals SHALL reach the caller rather than being interpreted as accepted work.

#### Scenario: Message identity is reused with different content
- **WHEN** a caller changes an already accepted message's text
- **THEN** the content-bound submission reaches validation and is refused instead of reusing a misleading acknowledgment.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Execution identity and controls](../../../../../src/goal-execution.ts)
- [CLI](../../../../../src/cli.ts)
- [Native control checks](../../../../../test/cli.test.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
