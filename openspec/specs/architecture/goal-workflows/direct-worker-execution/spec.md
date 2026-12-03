# Direct worker execution

## Purpose

Keep the general Goal worker responsible for performing its assignment, with the execution arrangement confirmed before the run.

## Requirements

### Requirement: Direct worker execution
The worker SHALL perform its assignment itself without delegating it to other workflows, selecting capability packages or changing the preselected execution arrangement. Authorized product verification SHALL remain ordinary work, including execution of the product's test Workflows within admitted effects. Hosts SHALL supply no tool that launches Workflows or execution arrangements. Instructions SHALL distinguish whole-goal direct work from task-scoped candidate work.

#### Scenario: Work suggests another executor
- **WHEN** work needs an execution arrangement unavailable in the selected direct workflow
- **THEN** the worker reports the concrete limitation without launching another workflow to perform its assignment or claiming completion.

#### Scenario: Ordinary tool use
- **WHEN** the worker can satisfy the assignment through its native or admitted business tools
- **THEN** it performs those operations directly without asking the user to select an executor again.

#### Scenario: Native in-session subagent
- **WHEN** the selected provider offers an in-session subagent
- **THEN** the worker may use it as part of its own session, while the host still supplies no workflow-launching tool.

#### Scenario: Direct work has remaining requirements
- **WHEN** a direct worker completes part of the goal while required goal work remains
- **THEN** maintained instructions require continuing to perform and verify remaining goal work until completion or an actual supplied execution limit, cancellation or unavailable capability prevents completion; independent assessment retains achievement judgment and candidate-only task scope does not narrow direct work.

#### Scenario: Candidate reads shared planning context
- **WHEN** a development candidate reads the whole canonical change
- **THEN** its accepted task remains its assignment; whole-goal direct-worker instructions do not assign unrelated graph work or external planning writes.

#### Scenario: Authorized verification of a workflow product
- **WHEN** an accepted product test executes native test Workflows or controlled test agents within already admitted verification effects
- **THEN** that test is ordinary verification rather than delegation of the worker's assignment; it grants no additional account, provider or deployment authority.

#### Scenario: Test label does not grant delegation
- **WHEN** a worker proposes launching a new executor to do its own business assignment or using effects excluded from its grants
- **THEN** calling the operation a test does not admit it or change the selected execution arrangement.

### Requirement: Provider-native subagents
Provider-native in-session subagents SHALL be part of the selected provider and the using role's session, available to Goal workers and assessors alike; their availability SHALL NOT be presented as proof that their lifetimes settle with it. Using them SHALL NOT launch other workflows or execution arrangements.

#### Scenario: Subagent lifetime
- **WHEN** a worker or assessor uses a provider-native in-session subagent
- **THEN** its use is ordinary provider work and is not reported as settled merely because the session ended.

### Requirement: Preselected execution arrangement
The Goal arrangement (plain Goal Direct, planned Goal Direct, Goal Development or Alternating) SHALL be confirmed with the goal before launch; the assessor and worker SHALL NOT choose another execution arrangement during the run. Ordinary clarification and operational recovery SHALL retain the selected arrangement.

#### Scenario: Another work phase is needed
- **WHEN** assessment identifies a remaining gap in a direct-work run
- **THEN** the Workflow dispatches the direct worker without another executor-selection decision.

### Requirement: Runtime-owned source retention guidance
Maintained instructions for runtime-managed candidate and alternating work SHALL identify existing automatic source snapshots and phase-end retention, distinguish them from delivery and discourage raw Git metadata mutations. They SHALL NOT prescribe an unavailable worker commit or introduce a parallel checkpoint operation. Plain Goal commit effects SHALL remain caller-owned rather than presumed.

#### Scenario: Alternating worker edits useful source
- **WHEN** a direct phase makes useful source edits without an agent-authored commit
- **THEN** its existing phase-boundary Git retention and delivery advancement preserve those edits without a new tool or early write to the immutable phase source ref.

#### Scenario: Candidate source is unfinished
- **WHEN** a candidate source assignment remains incomplete
- **THEN** existing automatic snapshots retain useful changes without making them qualified delivery or permitting the worker to change shared Git metadata.

#### Scenario: Plain goal requires local commits
- **WHEN** a plain Goal explicitly requires local commit operations
- **THEN** its caller supplies and qualifies that operation under its own target grants; instructions do not falsely claim that every plain Goal has automatic alternating-phase retention.

### Requirement: Shared built-in local preview route
A Goal host SHALL accept the same optional preview command/origin declaration as development targets without requiring candidate checkHashes. Direct work SHALL use the shared built-in host browser route and its host-authority/artifact rules. When no preview is declared, the built-in route SHALL remain unavailable and existing settings/instructions SHALL identify the missing declaration; custom Goal capabilities SHALL remain separately admitted.

#### Scenario: Direct Goal without a custom browser module
- **WHEN** a Goal host declares a preview and the native worker runs with the provider's full access
- **THEN** its built-in browser operation supplies the compatible client endpoint and observation directory without a custom capability module.

#### Scenario: Alternation-specific guidance
- **WHEN** a direct turn is part of an admitted alternating sequence
- **THEN** its existing input marker reaches the prompt so phase-end retention guidance is accurate; plain Goal turns are not described as having that retention owner.

## Evidence

Source and check definitions (execution results are retained separately):

- [packages/pipeline/src/goal-workflow-prompts.mjs](../../../../../packages/pipeline/src/goal-workflow-prompts.mjs)
- [packages/pipeline/src/goal-workflow-provider.mjs](../../../../../packages/pipeline/src/goal-workflow-provider.mjs)
- [packages/pipeline/tests/goal-workflow.test.mjs](../../../../../packages/pipeline/tests/goal-workflow.test.mjs)
- [packages/pipeline/tests/goal-workflow-routing.test.mjs](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs)
