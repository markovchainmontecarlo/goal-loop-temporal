# Confirmed goal admission

## Purpose

Current architecture contract for confirmed goal admission in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Confirmed goal admission
The system SHALL admit only exact goal bytes bound by the supplied SHA-256, with nonempty Intent, In scope, Out of scope and Achievement evidence sections and no unconfirmed proposal marker. Resource identity, capability-module hash and exact ACP agent/model/effort SHALL match admitted host configuration.

#### Scenario: Draft or incompatible input
- **WHEN** goal bytes differ from the confirmed hash, remain proposed, or select an unadmitted resource or backend
- **THEN** admission refuses before provider dispatch.

### Requirement: Settled predecessor admission
A fresh Goal input's optional predecessor reference SHALL identify an exact native execution. The existing admission owner SHALL resolve its settled Goal result, verify the same confirmed goal and restore acknowledged continuity before work or achievement. A missing, mismatched or unavailable result SHALL remain bounded admission-failure evidence, never permission to start without its obligations.

#### Scenario: Unavailable predecessor
- **WHEN** a supplied predecessor cannot be resolved during an attempt
- **THEN** no business work or achievement occurs in that attempt and no work round is consumed; unresolved import ends exhausted with its diagnostic after the bounded attempts.

#### Scenario: Different fixed work mode
- **WHEN** a settled predecessor is imported into a phase using the other mode
- **THEN** required work, effects and unassessed context survive, while the new phase keeps its own admitted mode, capabilities, allowance and fresh role configuration.

#### Scenario: Import unavailable for a whole phase
- **WHEN** a phase exhausts before admitting its predecessor and a later phase can access the original native result
- **THEN** the intervening result retains that exact unresolved predecessor obligation and newer unevaluated steering; later admission restores them without inheriting spent allowance.

### Requirement: Runtime outside its target
Host admission SHALL refuse a target that contains the loaded Goal runtime package as its own source, because each turn starts its provider from that package and building it replaces those files. A runtime installed under the target's `node_modules` SHALL stay admitted.

#### Scenario: Run on the runtime's own repository
- **WHEN** a Goal host names the checkout from which the running runtime is loaded
- **THEN** validation, the offline check and Worker Activity creation refuse it before any assessment.

## Evidence

These are inspected implementation and test definitions, not results from executing them during baseline authoring.

- [Goal contracts](../../../../../packages/pipeline/src/goal-workflow-contract.ts): goalDocumentProblem, goalWorkflowInputSchema and report/decision/message schemas define admission, authority and bounds.
- [Goal Workflow](../../../../../packages/pipeline/src/goal-workflow.ts): goalWorkflow, runGoalLoop and message Update handlers implement ordering, messages, uncertainty, recovery and rollover.
- [Goal host](../../../../../packages/pipeline/src/goal-workflow-host.ts): prepareGoalWorkflow, assessmentProblem, workProblem and goalWorkflowTurn implement resource admission, fresh turns, corroboration and plan-write admission.
- [Working document owner](../../../../../packages/pipeline/src/goal-documents.mjs): planPath and writeWorkingDocument implement path protection and atomic saves.
- [Native timeout policy](../../../../../packages/pipeline/src/native-attempt.ts): nativeAttemptOptions supplies a technical attempt ceiling without a logical budget.
- [Host tests](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): definitions cover confirmation, role tools, current citations, protected saves, cancellation and capability failures.
- [Routing tests](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): definitions cover assessment order, uncertain effects, omitted bounds, messages, bounded failures and rollover.
- [Native goal test](../../../../../packages/pipeline/tests/goal-workflow-native.test.mjs): defines persisted restart and worker-loss qualification with test-owned ACP behavior; this is not real-provider proof.

- [Fresh role provider and capability tool admission](../../../../../packages/pipeline/src/goal-workflow-provider.mjs).
- [Maintained work, assessment and independent-review instructions](../../../../../packages/pipeline/src/goal-workflow-prompts.mjs).
