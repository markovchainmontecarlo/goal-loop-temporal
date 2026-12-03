# Run Goal entry

## Purpose

Prepare and operate this fixed-goal assessor–worker loop through its local CLI.

## Requirements

### Requirement: Supported workflow
The skill SHALL prepare this workflow only. It SHALL preserve confirmed intent and report unsupported
arrangements without selecting a substitute or adding preparation-review stages.

#### Scenario: Prepare a goal
- **WHEN** a caller asks to run an assignment
- **THEN** the skill prepares a first-person Goal, starting handoff, target or capability binding and run configuration.

### Requirement: Exact launch and recovery
The skill SHALL use this repository's supported commands, preserve the bound Goal and exact native
execution identity, and recover an uncertain start before any repetition.

#### Scenario: Start acknowledgment lost
- **WHEN** a start may have succeeded without a saved acknowledgment
- **THEN** the caller observes the original workflow ID through recover rather than starting another run.

### Requirement: Authorized execution
A live launch SHALL require caller authorization. Preparation, source inspection and configuration
alone SHALL NOT imply permission to spend provider usage or change a target.

#### Scenario: Preparation only
- **WHEN** execution has not been authorized
- **THEN** the skill returns the prepared Goal, handoff and operating commands without launching.

### Requirement: Verification readiness
Preparation SHALL identify required verification operations and their configured paths, reusing valid
evidence. Missing tools or access SHALL be named as concrete limitations; installed dependencies or a
worker's screenshots SHALL NOT alone prove independent assessment or usable browser verification.
Ordinary preparation SHALL NOT introduce an unnecessary provider rehearsal or extra workflow.

#### Scenario: Declared local preview
- **WHEN** the Goal requires browser verification
- **THEN** preparation identifies the built-in worker preview or explicitly admitted observation path,
  its prerequisites and evidence location, without claiming it has been exercised from configuration alone.

### Requirement: No mandatory monitor
Launch acknowledgment SHALL be distinguished from achievement. Launch SHALL NOT require a separate
monitoring service or an assistant remaining in a sleep/check loop.

#### Scenario: Launch acknowledged
- **WHEN** the run starts without an ongoing supervision request
- **THEN** the caller receives its execution reference and supported status, message and cancellation controls.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
- [Run Goal procedure](../../../../../.agents/skills/run-goal/SKILL.md)
- [Setup](../../../../../docs/SETUP.md)
