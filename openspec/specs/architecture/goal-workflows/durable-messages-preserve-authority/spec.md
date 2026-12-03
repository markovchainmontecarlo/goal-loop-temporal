# Durable messages preserve authority

## Purpose

Current architecture contract for durable messages preserve authority in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Durable messages preserve authority
The Workflow SHALL sequence and deduplicate messages by identity and content, deliver them to later turns and reject changed content under an accepted identity. Messages SHALL NOT revise the goal, grant tools or add work rounds. A message or uncertain effect arriving during assessment SHALL require a new assessment in another attempt at the same assessment opportunity before achievement or further work; this SHALL NOT require a fresh session.

#### Scenario: Correction arrives during achievement assessment
- **WHEN** a new message is accepted after the assessment prompt was built
- **THEN** another attempt at the same assessment opportunity assesses again with that message before declaring achievement; when the final assessment is running, the result is exhausted and names the unevaluated message.

### Requirement: Initial input messages
A fresh Goal execution SHALL accept input `messages` before any handler or turn, with sequences 1..n in input order, unique identities and at most 32 entries, under the same authority limits as `messageGoal`. Their effects SHALL be unsettled until an assessment observes them, and the first assessment SHALL evaluate them. A continuation SHALL carry them without seeding them again, and resubmitting an initial message's identity and content SHALL return its acknowledgment.

#### Scenario: Stage instruction from a parent Workflow
- **WHEN** an authored parent starts a Goal child with an initial restriction message and an effect carried from an earlier stage
- **THEN** every turn of the child includes the restriction, and no work runs and achievement is refused until an assessment settles the carried effect.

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
