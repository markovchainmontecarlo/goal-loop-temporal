# Separate goal and working documents

## Purpose

Current architecture contract for separate goal and working documents in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Separate goal and working documents
The system SHALL retain fixed GOAL.md separately from one mutable handoff, default HANDOFF.md. Handoff saves SHALL be nonempty and atomic. Its workspace-relative path SHALL NOT alias GOAL.md, evidence or the workspace lock. Missing context SHALL be reconstructed from retained turn context with provenance and uncertainty disclosed, without changing authority or claiming missing history was recovered.

#### Scenario: Unsafe plan destination
- **WHEN** the configured handoff escapes the workspace or aliases goal authority
- **THEN** the host refuses the working turn without writing that destination.

### Requirement: Persistent adaptable plan
Maintained instructions SHALL preserve completed-work evidence in the designated plan, treat checkmarks as claims and reopen disproven completions with reasons through its writer. Authorized writers SHALL update progress and freely replace unfinished tasks. Handoff context SHALL retain useful corrections, decisions, uncertainty and reusable approaches/commands concisely. Context SHALL NOT redefine success or require append-only history of removed unfinished tasks.

#### Scenario: Replanning unfinished work
- **WHEN** current observations invalidate an unchecked task and reveal a different necessary step
- **THEN** the assessor can replace that task while retaining completed history and relevant evidence.

#### Scenario: Completed item disproved
- **WHEN** assessment finds a checked item no longer satisfies the goal
- **THEN** it reopens the item with the reason and necessary corrective work rather than erasing its history or accepting the checkmark.

### Requirement: Designated plan
Goal instructions SHALL follow the designated plan and its selected procedure, which own its format; the runtime SHALL prescribe no checklist or planning method. With a designated plan location, the working notes SHALL point to it without duplicating it; otherwise the working notes SHALL hold whatever plan the work needs. OpenSpec SHALL NOT be mandatory. Native tasks and immutable execution snapshots SHALL retain execution ownership.

#### Scenario: Existing designated plan
- **WHEN** the assignment selects an existing plan location and procedure
- **THEN** role instructions use that plan through its designated writer, and working-notes saves preserve its pointer and context without a second plan.

#### Scenario: Non-OpenSpec workspace
- **WHEN** the admitted workspace uses another planning process
- **THEN** Goal instructions follow its designated plan within the existing goal and effect boundaries without automatically installing OpenSpec or creating a competing backlog.

### Requirement: One shared continuity document
Direct Goal, Goal Development and alternating hosts SHALL use the same handoff contract: neutral working notes whose format the runtime does not prescribe. Both assessment and work SHALL receive admitted handoff saves, without gaining business actions. Handoff context SHALL reference detailed evidence and retain only information useful for continued work, including successful and failed approaches and reusable commands with prerequisites and observed limits.

#### Scenario: Useful command discovered
- **WHEN** an admitted turn establishes a reusable command or corrects a consequential assumption
- **THEN** the handoff retains the command's purpose, prerequisites and verification limits or the corrected assumption without copying complete logs or a second task list.

#### Scenario: New compatible execution
- **WHEN** an execution starts under the handoff contract
- **THEN** it does not create or dual-write PLAN.md and NOTES.md; existing executions remain on their compatible original bundles and are not silently migrated.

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
