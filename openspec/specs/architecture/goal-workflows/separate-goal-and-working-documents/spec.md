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
Goal instructions SHALL follow the designated plan and its selected procedure, which own its format; the runtime SHALL prescribe no checklist or planning method. With a designated plan location, the working notes SHALL point to it without duplicating it; otherwise the working notes SHALL hold whatever plan the work needs. No particular planning method SHALL be mandatory. Native history and retained execution snapshots SHALL retain execution ownership.

#### Scenario: Existing designated plan
- **WHEN** the assignment selects an existing plan location and procedure
- **THEN** role instructions use that plan through its designated writer, and working-notes saves preserve its pointer and context without a second plan.

#### Scenario: Non-OpenSpec workspace
- **WHEN** the admitted workspace uses another planning process
- **THEN** Goal instructions follow its designated plan within the existing goal and effect boundaries without automatically installing OpenSpec or creating a competing backlog.

### Requirement: One shared continuity document
Goal hosts SHALL use the same handoff contract: neutral working notes whose format the runtime does not prescribe. Both assessment and work SHALL receive admitted handoff saves, without gaining business actions. Handoff context SHALL reference detailed evidence and retain only information useful for continued work, including successful and failed approaches and reusable commands with prerequisites and observed limits.

#### Scenario: Useful command discovered
- **WHEN** an admitted turn establishes a reusable command or corrects a consequential assumption
- **THEN** the handoff retains the command's purpose, prerequisites and verification limits or the corrected assumption without copying complete logs or a second task list.

#### Scenario: New compatible execution
- **WHEN** an execution starts under the handoff contract
- **THEN** it does not create or dual-write PLAN.md and NOTES.md; existing executions remain on their compatible original bundles and are not silently migrated.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
