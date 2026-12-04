# Plan write before work handoff

## Purpose

Current architecture contract for plan write before work handoff in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Plan write before work handoff
The host SHALL require a saved nonempty designated plan before work: the admitted planning artifacts when a planning location is configured, otherwise the working notes. A missing plan SHALL be rejected through report submission while the assessor can still write it. The assessor SHALL evaluate the designated plan and save changes. Unchanged useful context SHALL NOT require a same-turn save. Structural admission SHALL NOT claim semantic sufficiency or independent review.

#### Scenario: Continue without a plan save
- **WHEN** assessment requests work and no nonempty saved designated plan exists
- **THEN** report submission rejects it, and a turn that never saves the plan is incomplete instead of launching work.

#### Scenario: Recovery handoff with uncertainty
- **WHEN** assessment requests another work phase while an effect remains uncertain
- **THEN** the same saved-plan check applies before dispatch, and unresolved effects remain available to the worker for investigation.

#### Scenario: Supplied initial plan
- **WHEN** the workspace already contains useful handoff context identifying a usable plan
- **THEN** the assessor evaluates and can reuse it unchanged without another save, separate planning or loss of completed history.

#### Scenario: Initial plan absent
- **WHEN** the starting workspace contains no substantive plan
- **THEN** initial assessment saves useful handoff context and establishes the designated plan before work is dispatched.

#### Scenario: Plan needs revision
- **WHEN** assessment changes the next work or other plan content
- **THEN** it saves those changes before dispatch; proposed text in a report is not a substitute for saved canonical planning and handoff context.

### Requirement: Worker keeps the plan current
The worker SHALL treat the designated plan as its starting approach and MAY depart from and update it, recording what changed and why. GOAL.md SHALL stay fixed.

#### Scenario: Discovery changes the approach
- **WHEN** a worker finds that the designated approach does not fit current evidence
- **THEN** it updates the plan with the change and reason and continues within the fixed goal.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
