# Native rollover preserves logical continuity

## Purpose

Continue-As-New is native logical continuity, not an exit or a new allowance.

## Requirements

### Requirement: Native rollover preserves logical continuity
The Workflow SHALL Continue-As-New only at a completed-attempt boundary with no active Activity or child, and SHALL carry the fixed goal, consumed work rounds, logical assessment count, unsettled attempts at the current opportunity, acknowledged role checkpoints, messages, attempt failures, assessment availability, task and child identities, and uncertainty. A continuation SHALL match the exact native predecessor.

#### Scenario: Rollover before the final assessment
- **WHEN** rollover occurs after a work phase
- **THEN** the successor's next assessment assesses that work without an additional work round or a lost assessor checkpoint.

### Requirement: Bounded archive
Archive production SHALL be one bounded attempt. On failure the diagnostic and the complete state SHALL be carried in the native continuation instead of being cleared, and the archive SHALL NOT be retried repeatedly or gate work-round consumption.

#### Scenario: Rollover archive cannot be retained
- **WHEN** archive creation fails before Continue-As-New
- **THEN** the run continues as new with its full evidence and the archive failure recorded, without resetting or consuming the allowance.

### Requirement: Fresh-phase import is distinct from rollover
An admitted predecessor reference SHALL NOT authorize a caller-supplied native continuation envelope. Once predecessor state is imported, native rollover SHALL preserve its current evolved state and admission status without reimporting the original result. New phase allowances SHALL NOT reset counters within an existing logical run.

#### Scenario: Rollover after uncertainty settlement
- **WHEN** a fresh phase imports uncertain effects, settles them and continues as new
- **THEN** the successor retains their settled state and consumed allowance rather than restoring stale predecessor uncertainty.

## Evidence

These are inspected implementation and test definitions, not results from executing them during baseline authoring.

- [Goal contracts](../../../../../packages/pipeline/src/goal-workflow-contract.ts): goalDocumentProblem, goalWorkflowInputSchema and report/decision/message schemas define admission, authority and bounds.
- [Goal Workflow](../../../../../packages/pipeline/src/goal-workflow.ts): goalWorkflow, runGoalLoop and message Update handlers implement ordering, messages, uncertainty, recovery and rollover.
- [Goal host](../../../../../packages/pipeline/src/goal-workflow-host.ts): prepareGoalWorkflow, assessmentProblem, workProblem and goalWorkflowTurn implement resource admission, role turns, corroboration and saved-plan admission.
- [Working document owner](../../../../../packages/pipeline/src/goal-documents.mjs): planPath and writeWorkingDocument implement path protection and atomic saves.
- [Native timeout policy](../../../../../packages/pipeline/src/native-attempt.ts): nativeAttemptOptions supplies a technical attempt ceiling without a logical budget.
- [Host tests](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): definitions cover confirmation, role tools, current citations, protected saves, cancellation and capability failures.
- [Routing tests](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): definitions cover assessment order, uncertain effects, omitted bounds, messages, bounded failures and rollover.
- [Native goal test](../../../../../packages/pipeline/tests/goal-workflow-native.test.mjs): defines persisted restart and worker-loss qualification with test-owned ACP behavior; this is not real-provider proof.

- [Role provider and capability tool admission](../../../../../packages/pipeline/src/goal-workflow-provider.mjs).
- [Maintained work and direct-assessment instructions](../../../../../packages/pipeline/src/goal-workflow-prompts.mjs).
