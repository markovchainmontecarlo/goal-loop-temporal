# Plan write before work handoff

## Purpose

Current architecture contract for plan write before work handoff in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Plan write before work handoff
The host SHALL require a saved nonempty designated plan before work: the admitted planning artifacts when a planning location is configured, otherwise the working notes. A missing plan SHALL be rejected through report submission while the assessor can still write it. The assessor SHALL evaluate the designated plan and save changes. Unchanged useful context SHALL NOT require a same-turn save. Structural admission SHALL NOT claim semantic sufficiency or independent review.

#### Scenario: Continue without a plan save
- **WHEN** assessment requests work and no nonempty saved designated plan exists
- **THEN** report submission rejects it, and a turn that never saves the plan is incomplete instead of launching work.

#### Scenario: Supplied initial plan
- **WHEN** the workspace already contains useful handoff context identifying a usable plan
- **THEN** the assessor evaluates and can reuse it unchanged without another save, separate planning or loss of completed history.

#### Scenario: Initial plan absent
- **WHEN** preparation supplied no substantive plan
- **THEN** initial assessment saves useful handoff context and establishes the designated plan before work is dispatched.

#### Scenario: Plan needs revision
- **WHEN** assessment changes the next work or other plan content
- **THEN** it saves those changes before dispatch; proposed text in a report is not a substitute for saved canonical planning and handoff context.

### Requirement: Planned worker keeps the plan current
A planned worker SHALL treat the reviewed plan as its starting approach and MAY depart from and update it, recording what changed and why. GOAL.md SHALL stay fixed.

#### Scenario: Discovery changes the approach
- **WHEN** a planned worker finds that the reviewed approach does not fit current evidence
- **THEN** it updates the plan with the change and reason and continues within the fixed goal.

## Evidence

These are inspected implementation and test definitions, not results from executing them during baseline authoring.

- [Goal contracts](../../../../../packages/pipeline/src/goal-workflow-contract.ts): goalDocumentProblem, goalWorkflowInputSchema and report/decision/message schemas define admission, authority and bounds.
- [Goal Workflow](../../../../../packages/pipeline/src/goal-workflow.ts): goalWorkflow, runGoalLoop and Update handlers implement ordering, messages, uncertainty, recovery and rollover.
- [Goal host](../../../../../packages/pipeline/src/goal-workflow-host.ts): prepareGoalWorkflow, assessmentProblem, workProblem and goalWorkflowTurn implement resource admission, role turns, corroboration and saved-handoff admission.
- [Working document owner](../../../../../packages/pipeline/src/goal-documents.mjs): handoffPath and writeWorkingDocument implement path protection and atomic saves.
- [Native timeout policy](../../../../../packages/pipeline/src/native-attempt.ts): nativeAttemptOptions supplies a technical attempt ceiling without a logical budget.
- [Host tests](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): definitions cover confirmation, role tools, current citations, protected saves, cancellation and capability failures.
- [Routing tests](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): definitions cover assessment order, decisions, uncertain effects, omitted bounds, messages, failure recovery and rollover.
- [Native goal test](../../../../../packages/pipeline/tests/goal-workflow-native.test.mjs): defines persisted restart and worker-loss qualification with test-owned ACP behavior; this is not real-provider proof.

- [Role provider and capability tool admission](../../../../../packages/pipeline/src/goal-workflow-provider.mjs).
- [Maintained work and direct-assessment instructions](../../../../../packages/pipeline/src/goal-workflow-prompts.mjs).
