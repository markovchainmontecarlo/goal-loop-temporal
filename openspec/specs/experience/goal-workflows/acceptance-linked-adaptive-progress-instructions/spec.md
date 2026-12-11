# Acceptance-linked adaptive progress instructions

## Purpose

Current experience contract for acceptance-linked adaptive progress instructions in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Acceptance-linked adaptive progress instructions

Maintained assessment instructions SHALL require a continuing assessment to identify unmet goal requirements or binding constraints, their observed gaps, and the work needed for completion. They SHALL direct autonomous handling of ordinary repairable in-scope defects, diagnosis and redirection of ineffective repeated assignments, and useful work or awaiting the existing completion owner instead of status-only turn loops. These SHALL be prompt obligations, not structural proof of judgment.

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
The worker prompt SHALL open with the full remaining assignment as its objective. It SHALL present the confirmed Goal and saved working context with the current assignment taken from the assessment report's `nextWork`. The full assessment report, other roles' assignments, future rounds and scheduling budgets SHALL remain outside the generated worker instructions. Worker-facing language SHALL address the work directly and keep generic verification directions in assessment and checker instructions. It SHALL direct the worker to submit its report when the assignment is complete. Native execution limits and cancellation SHALL remain binding.

#### Scenario: Substantial unfinished assignment
- **WHEN** the worker completes an intermediate part of its assignment
- **THEN** the prompt directs it to continue the remaining work and submit its report at completion.

#### Scenario: A problem affects one part of the assignment
- **WHEN** an approach to a requirement fails
- **THEN** the prompt directs the worker to try supported alternatives and advance the other requirements.

#### Scenario: Assessment produces a repair priority
- **WHEN** the preceding assessment supplies a direct assignment in `nextWork` with a repair priority
- **THEN** the worker receives that assignment alongside the confirmed Goal and plan. The generated prompt keeps the repair within the full remaining work.

#### Scenario: Goal explicitly assigns a test deliverable
- **WHEN** the confirmed Goal asks the worker to produce tests or check results
- **THEN** the Goal supplies that work in the assignment, and assessment judges whether the delivered result meets the Goal.

### Requirement: Focused checker instructions
Checker-facing instructions SHALL address the assigned verification questions and relevant Goal requirements directly. They SHALL ask for the observed behavior, the evidence that distinguishes it from plausible incorrect behavior, and any missing proof.

#### Scenario: Checker examines an implementation test
- **WHEN** the checker uses a test as evidence for an assigned requirement
- **THEN** the instructions require the checker to inspect whether its setup reaches the requested behavior and whether its assertions would fail for a plausible incorrect implementation.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
- [Assembled prompt checks](../../../../../test/turn-contract.test.mjs)
