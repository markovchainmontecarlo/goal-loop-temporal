# Active steering and uncertain injection

## Purpose

Current experience contract for active steering and uncertain injection in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Active steering and uncertain injection

Live steering SHALL require an active prompt and a compatible admitted adapter. Idle or closed prompts SHALL fall back to next-turn; unsupported routes SHALL report unsupported. An uncertain injection response SHALL be recorded and not blindly repeated. An explicit promptRequired response MAY be retried only while the prompt remains active because it establishes no injection. Delivery SHALL NOT establish application or grant effects.

#### Scenario: Supported active prompt

- **WHEN** the admitted adapter supports active-prompt steering and acknowledges injection
- **THEN** delivery records injected while correction application remains separately unverified.

#### Scenario: Idle or closed prompt

- **WHEN** the prompt has settled or the session is report-only
- **THEN** steering does not start a detached turn and reports next-turn.

#### Scenario: Unsupported adapter

- **WHEN** the selected adapter has no admitted active-prompt steering support
- **THEN** delivery reports unsupported without inventing injection support; current built-in Codex and custom profiles use this outcome.

#### Scenario: Lost injection response

- **WHEN** a steering request may have reached the session but its response is lost
- **THEN** delivery records uncertain and does not repeat that uncertain injection; later fresh turns still receive the durable message.

#### Scenario: Prompt registration race

- **WHEN** a compatible adapter explicitly returns promptRequired while the prompt is still in flight
- **THEN** the adapter may retry while that same prompt remains active, but not after settlement.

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
