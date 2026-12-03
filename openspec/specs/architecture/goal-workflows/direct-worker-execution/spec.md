# Direct worker execution

## Purpose

Keep the general Goal worker responsible for performing its assignment, with the execution arrangement confirmed before the run.

## Requirements

### Requirement: Direct worker execution
The worker SHALL perform its assignment itself without delegating it to other workflows, selecting capability packages or changing the preselected execution arrangement. Authorized product verification SHALL remain ordinary work, including execution of the product's test Workflows within admitted effects. Hosts SHALL supply no tool that launches Workflows or execution arrangements. Instructions SHALL preserve whole-goal work scope.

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
- **THEN** maintained instructions require continuing to perform and verify remaining goal work until completion or an actual supplied execution limit, cancellation or unavailable capability prevents completion; independent assessment retains achievement judgment.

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
This assessor–worker loop SHALL be selected with the goal before launch; the assessor and worker SHALL NOT choose another execution arrangement during the run. Ordinary clarification and operational recovery SHALL retain the selected arrangement.

#### Scenario: Another work phase is needed
- **WHEN** assessment identifies a remaining gap in a direct-work run
- **THEN** the Workflow dispatches the direct worker without another executor-selection decision.

### Requirement: Runtime-owned source retention guidance
For a Git target, the host SHALL retain settled source at work-round boundaries, including incomplete
or interrupted work, and record the resulting commit or failure in turn evidence. Those local snapshots
SHALL NOT establish verification, remote delivery or goal achievement. Requested Git operations and
publication SHALL remain governed by the confirmed Goal and admitted effects.

#### Scenario: Interrupted source work
- **WHEN** a work turn leaves useful source and ends incomplete
- **THEN** the host retains the settled files at its next boundary and the next assessment receives the incomplete outcome and uncertainty.

### Requirement: Shared built-in local preview route
A Goal host SHALL accept the same optional preview command/origin declaration without requiring a separate capability module. Direct work SHALL use the shared built-in host browser route and its host-authority/artifact rules. When no preview is declared, the built-in route SHALL remain unavailable and existing settings/instructions SHALL identify the missing declaration; custom Goal capabilities SHALL remain separately admitted.

#### Scenario: Direct Goal without a custom browser module
- **WHEN** a Goal host declares a preview and the native worker runs with the provider's full access
- **THEN** its built-in browser operation supplies the compatible client endpoint and observation directory without a custom capability module.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
