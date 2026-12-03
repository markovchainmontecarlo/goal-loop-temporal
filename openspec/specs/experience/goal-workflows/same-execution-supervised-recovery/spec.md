# Same-execution recovery

## Purpose

Operational failures inside a Goal run are recovered by the run itself in its next attempt, not by an external recovery Update.

## Requirements

### Requirement: Autonomous next-attempt recovery
Assessment failure, work failure, development preparation or child failure, admission or restoration failure, capability initialization failure and archive failure SHALL be retained as serializable attempt-failure evidence and supplied to the next attempt. Progress SHALL NOT depend on a Supervisor receiver or on `reassessGoal`. Recovery SHALL NOT clear owed work evidence, the last valid assessment or unsettled effects, and SHALL NOT repeat a possibly effectful action before observation.

#### Scenario: Capability factory fails
- **WHEN** a configured capability module fails to initialize for a reason other than a pin mismatch
- **THEN** the failure is recorded as a capability-status observation and the turn continues with the remaining admitted tools; that observation cannot support achievement or settle an unrelated effect.

#### Scenario: Capability pin differs
- **WHEN** the capability module no longer matches its pinned SHA-256
- **THEN** the turn reports an authority conflict, distinct from factory or service failure.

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
