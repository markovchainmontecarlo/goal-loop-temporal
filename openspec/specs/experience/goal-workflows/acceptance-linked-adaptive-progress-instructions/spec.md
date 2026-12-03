# Acceptance-linked adaptive progress instructions

## Purpose

Current experience contract for acceptance-linked adaptive progress instructions in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Acceptance-linked adaptive progress instructions

Maintained goal prompts SHALL require continuing work to name an unmet goal requirement or binding constraint, its observed gap and concrete remaining work and evidence needed for completion. They SHALL direct autonomous handling of ordinary repairable in-scope defects, diagnosis and redirection of ineffective repeated assignments, and useful work or awaiting the existing completion owner instead of status-only turn loops. These SHALL be prompt obligations, not structural proof of judgment.

#### Scenario: Repairable check failure

- **WHEN** an in-scope defect or failing check can be repaired through granted capabilities
- **THEN** the instructions classify it as remaining work rather than a scope concern or unnecessary user decision.

#### Scenario: Unsuccessful assignment repeats

- **WHEN** available evidence shows repeated unsuccessful work with no new acceptance evidence or meaningful approach change
- **THEN** the instructions require diagnosis and a different supported approach or the existing escalation route.

#### Scenario: Inherited monitoring-only plan

- **WHEN** an inherited plan repeatedly checks healthy status without useful progress
- **THEN** the instructions direct useful independent work or awaiting the necessary operation through its existing completion owner.

#### Scenario: Unrelated severe discovery

- **WHEN** a severe finding does not block an explicit goal requirement or violate an applicable binding constraint
- **THEN** the instructions keep it nonblocking and do not expand acceptance or delay achievement for optional polish.

#### Scenario: Genuine scope conflict

- **WHEN** the next proposed work conflicts with confirmed scope or granted effects
- **THEN** the instructions require the existing decision route before dependent work instead of treating the conflict as an ordinary autonomous choice.

### Requirement: Assessment describes the remaining gap
Assessment instructions SHALL compare the fixed goal with current observations, explain changes, distinguish unfinished work from missing proof, and describe completion work with useful dependencies and priorities. Direct work SHALL retain whole-goal scope. Progress, no change, regression and discoveries SHALL be allowed without numeric scores or a progress registry. Prior reports SHALL remain context, not current achievement evidence.

#### Scenario: Worker reports completion without proof
- **WHEN** the worker checks off a task but the required outcome is not observable from available evidence
- **THEN** assessment identifies the missing proof and requests useful verification rather than accepting the checkmark or automatically repeating implementation.

#### Scenario: Regression after useful work
- **WHEN** the latest work closes one gap but reopens another
- **THEN** assessment describes both changes against the goal and revises unfinished work accordingly.

#### Scenario: No previous assessment
- **WHEN** the initial assessment establishes the starting state
- **THEN** it reports the baseline gap without inventing earlier progress.

### Requirement: Work-focused execution instructions
Worker-facing instructions SHALL focus on completing the full assigned outcome, applicable requirements, tools and evidence. Generated worker instructions SHALL omit other-worker assignments, future rounds and scheduling budgets. Actual execution limits and cancellation SHALL remain binding. Assessor and reviewer instructions MAY retain orchestration context needed for their responsibilities.

#### Scenario: Substantial unfinished assignment
- **WHEN** assigned work remains and tools can advance it
- **THEN** the worker is instructed to continue to completion rather than infer an effort budget from repair or scheduling stages.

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
