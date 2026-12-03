# Owned turn lifetime

## Purpose

Goal turns share one mutable workspace. Exclusion must follow the actual owned provider and tool lifetime so replacement turns observe the predecessor's final context and effects.

## Requirements

### Requirement: Owned turn lifetime

The host SHALL serialize assessment and work provider processes through the goal workspace lock until owned work and cleanup settle. A replacement SHALL read handoff context after acquiring exclusion. A tool-client timeout or terminal report SHALL NOT alone release a still-running owned handler. Cancellation and owner loss SHALL settle the owned process group. Acknowledgment and uncertain-effect handling SHALL remain owned by native history and assessment.

#### Scenario: Predecessor saves while replacement waits

- **WHEN** a replacement assessment or working turn waits for an interrupted predecessor to release the workspace lock
- **THEN** its fresh prompt and retained request include the predecessor's final saved handoff context rather than the earlier pre-lock snapshot.

#### Scenario: Tool-client timeout leaves owned work running

- **WHEN** a tool client times out but its owned handler or process remains active
- **THEN** the turn retains ownership until that work settles; the timeout alone does not authorize another role or repeated action.

### Requirement: Native command settlement after agent completion

After the agent finishes, the host SHALL stop tool admission and interrupt any outstanding built-in host command through its existing process-group settlement path, then join its handler before releasing ownership. Interruption evidence SHALL reach fresh assessment rather than establish success.

#### Scenario: Agent finishes with an untimed native command

- **WHEN** the agent finishes while a built-in host command remains active without a command or turn deadline
- **THEN** the host stops new tool admission, interrupts and settles the command group, retains the uncertain result and drains the handler before the Activity returns; the next assessment observes its effects before repetition or achievement.

#### Scenario: Cancellation with a pending descendant

- **WHEN** cancellation or loss of the owning Worker interrupts a provider with live owned descendants
- **THEN** the process group settles before replacement work acquires the workspace; any uncertain action is handled through the [existing assessment contract](../uncertain-work-is-observed-before-repetition/spec.md).

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
