# Current observation corroboration

## Purpose

Current architecture contract for current observation corroboration in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Current observation corroboration
The host SHALL validate report shape, exact uncertain-effect identities, scope and decision consistency. Achievement and effect settlement SHALL cite nonempty concrete current evidence references and SHALL require a fresh non-context observation in the assessment attempt. Native Goal SHALL derive presence from current-turn provider events and domain records, excluding replay, bare starts and context saves.

#### Scenario: Completion without current observation
- **WHEN** an assessor returns achieved or settles an effect using plausible references but only remembered evidence, tool starts or context saves exist
- **THEN** the host rejects the report as invalid output.

#### Scenario: Native current observation
- **WHEN** the current native assessment completes an image read or command observation and cites concrete supporting evidence
- **THEN** the host checks evidence presence and report consistency without requiring a wrapper-issued observation ID; semantic support remains the assessor's responsibility.

### Requirement: Evidence meaning and reference ownership
Scoped domain citations SHALL identify actual current-turn observation IDs. Native references SHALL NOT require synthesized per-tool IDs or a separate receipt index. The assessor SHALL judge whether cited evidence supports each claim; presence corroboration does not establish meaning or sufficiency.

#### Scenario: Reference sufficiency
- **WHEN** current evidence exists but does not substantiate the claimed result
- **THEN** the assessor must report the gap instead of treating the host presence check as proof.

## Evidence

These are inspected implementation and test definitions, not results from executing them during baseline authoring.

- [Goal contracts](../../../../../packages/pipeline/src/goal-workflow-contract.ts): goalDocumentProblem, goalWorkflowInputSchema and report/decision/message schemas define admission, authority and bounds.
- [Goal Workflow](../../../../../packages/pipeline/src/goal-workflow.ts): goalWorkflow, decide, recover and Update handlers implement ordering, messages, uncertainty, recovery and rollover.
- [Goal host](../../../../../packages/pipeline/src/goal-workflow-host.ts): prepareGoalWorkflow, assessmentProblem, workProblem and goalWorkflowTurn implement resource admission, fresh turns, corroboration and plan-write admission.
- [Working document owner](../../../../../packages/pipeline/src/goal-documents.mjs): planPath and writeWorkingDocument implement path protection and atomic saves.
- [Native timeout policy](../../../../../packages/pipeline/src/native-attempt.ts): nativeAttemptOptions supplies a technical attempt ceiling without a logical budget.
- [Host tests](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): definitions cover confirmation, role tools, current citations, protected saves, cancellation and capability failures.
- [Routing tests](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): definitions cover assessment order, decisions, uncertain effects, omitted bounds, messages, supervised recovery and rollover.
- [Native goal test](../../../../../packages/pipeline/tests/goal-workflow-native.test.mjs): defines persisted restart and worker-loss qualification with test-owned ACP behavior; this is not real-provider proof.

- [Fresh role provider and capability tool admission](../../../../../packages/pipeline/src/goal-workflow-provider.mjs).
- [Maintained work, assessment and independent-review instructions](../../../../../packages/pipeline/src/goal-workflow-prompts.mjs).
