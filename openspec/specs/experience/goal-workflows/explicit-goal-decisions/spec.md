# Explicit goal decisions

## Purpose

The Goal workflow never waits for a person to answer a question, restore a goal or approve a change. Choices within admitted discretion become recorded assumptions; limitations requiring changed authority remain unfinished-work findings while permitted execution continues.

## Requirements

### Requirement: No external decision waits
The assessor's decision SHALL be `achieved` or `continue`; worker reports SHALL be `progressed` or `no-progress` with findings and assumptions, and a worker SHALL NOT terminate the parent. The `decideGoal` and `reassessGoal` Updates SHALL be refused immediately and SHALL NOT create pending state or a false accepted acknowledgment.

#### Scenario: Ordinary choice
- **WHEN** a worker meets an in-scope choice the goal does not settle
- **THEN** it chooses, records the assumption and continues.

### Requirement: Assumptions within discretion
Questions within admitted discretion SHALL be recorded as assumptions and supplied to later assessment. A question that requires new authority SHALL remain an unfinished-work finding with relevant observations, not an invented assumption or terminal decision. The assessor SHALL seek alternatives within admitted authority while work rounds or assessment attempts remain.

#### Scenario: Authority limitation
- **WHEN** assessment identifies missing authority for required work
- **THEN** it reports continue with the limitation and any available authorized next work; the limitation does not cause an early terminal outcome.

#### Scenario: Unsupported authority claim
- **WHEN** assessment asserts a limitation without supporting observations
- **THEN** that assertion grants no new authority and cannot end the workflow; the next permitted assessment or work investigates it within existing authority.

#### Scenario: Removed control
- **WHEN** a caller submits `decideGoal` or `reassessGoal`
- **THEN** the Update is refused and the run's progress is unaffected.

### Requirement: Fixed goal restoration
Admission SHALL restore an externally edited `GOAL.md` view from the admitted bytes once per attempt. A proposed replacement goal SHALL never become admitted authority. Restoration failure from storage SHALL be operational evidence, not proof that authority changed; a mismatch of retained goal identity SHALL remain an explicit limitation that prevents effects relying on that identity, not an early terminal outcome.

#### Scenario: Goal edited during a run
- **WHEN** `GOAL.md` differs from the admitted bytes at an attempt
- **THEN** admission restores it and the attempt continues without waiting for anyone.

## Evidence

These are inspected implementation and test definitions, not results from executing them during baseline authoring.

- [Goal contracts](../../../../../packages/pipeline/src/goal-workflow-contract.ts): goalDocumentProblem, goalWorkflowInputSchema and report/decision/message schemas define admission, authority and bounds.
- [Goal Workflow](../../../../../packages/pipeline/src/goal-workflow.ts): goalWorkflow, decide, recover and Update handlers implement ordering, messages, uncertainty, recovery and rollover.
- [Goal host](../../../../../packages/pipeline/src/goal-workflow-host.ts): prepareGoalWorkflow, assessmentProblem, workProblem and goalWorkflowTurn implement resource admission, role turns, corroboration and saved-plan admission.
- [Working document owner](../../../../../packages/pipeline/src/goal-documents.mjs): planPath and writeWorkingDocument implement path protection and atomic saves.
- [Native timeout policy](../../../../../packages/pipeline/src/native-attempt.ts): nativeAttemptOptions supplies a technical attempt ceiling without a logical budget.
- [Host tests](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): definitions cover confirmation, role tools, current citations, protected saves, cancellation and capability failures.
- [Routing tests](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): definitions cover assessment order, decisions, uncertain effects, omitted bounds, messages, supervised recovery and rollover.
- [Native goal test](../../../../../packages/pipeline/tests/goal-workflow-native.test.mjs): defines persisted restart and worker-loss qualification with test-owned ACP behavior; this is not real-provider proof.

- [Role provider and capability tool admission](../../../../../packages/pipeline/src/goal-workflow-provider.mjs).
- [Maintained work and direct-assessment instructions](../../../../../packages/pipeline/src/goal-workflow-prompts.mjs).
