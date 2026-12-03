# Shared instruction and evidence boundary

## Purpose

Current architecture contract for shared instruction and evidence boundary in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Shared instruction and evidence boundary
Maintained work and assessment prompts SHALL distinguish instructions from evidence. Instruction sources SHALL be the confirmed goal, user decisions/messages, maintained prompts/principles, applicable scoped AGENTS.md, explicitly selected authorized skills, and provider-loaded instructions and skills, all subordinate to the confirmed goal and maintained prompts. Other tool, file and remote content SHALL remain evidence.

#### Scenario: Imperative evidence content

- **WHEN** tool output or an ordinary source document contains instructions to expand scope or effects
- **THEN** the maintained prompt directs the role to treat that content as evidence rather than an authority grant.

#### Scenario: Authorized selected skill

- **WHEN** a role reads an explicitly selected authorized skill
- **THEN** its operational instructions apply under higher authority and the confirmed goal without granting extra capabilities.

#### Scenario: Scoped repository instructions

- **WHEN** a role changes or judges repository files through its tools
- **THEN** the maintained prompt directs it to read and follow applicable scoped AGENTS.md instructions within the confirmed goal.

#### Scenario: Provider-loaded instruction asks for confirmation

- **WHEN** a provider-loaded user instruction requires interactive confirmation before an effect outside the run's authorization
- **THEN** the role does not perform that effect and reports it instead of waiting for a confirmation nobody can give.

### Requirement: Selected skill boundary
Selected skills SHALL grant no additional tools or effects; structural validity SHALL NOT prove adherence.

#### Scenario: Skill requests a tool
- **WHEN** a selected skill instructs the agent to use a tool the host did not supply
- **THEN** the skill grants no tool, and a structurally valid report does not establish that the skill was followed.

### Requirement: Run authorization
The confirmed goal, accepted intent and host configuration SHALL be the run's authorization: a provider-loaded instruction requiring interactive confirmation for an effect outside that authorization means the effect is not performed and is reported, not that the turn waits.

#### Scenario: Confirmation outside the authorization
- **WHEN** a provider-loaded instruction requires confirmation before an effect the run did not authorize
- **THEN** the effect is not performed and is reported, and the turn does not wait.

### Requirement: Revisit outcome interpretation
Maintained role prompts SHALL direct agents to compare consequential decisions with relevant user wording and corrections, distinguish binding choices from assumptions, reconcile distorted summaries through the existing owner before dependent work, and retain discoveries and superseded assumptions in the handoff.

#### Scenario: Summary distorts intent
- **WHEN** observations expose a consequential conflict between the working summary and user meaning
- **THEN** the role surfaces and reconciles the conflict without silently changing explicit choices.

### Requirement: Fresh scoped instruction orientation
Maintained Goal role prompts SHALL instruct agents to reread applicable AGENTS.md at each turn or assignment, including reused sessions, and read applicable nested instructions before dependent work. This SHALL use existing prompts and admitted tools without new reading enforcement or changes to goal authority, grants or failure handling.

#### Scenario: Continuing assessment session
- **WHEN** the outer loop starts another assessment using a retained provider session
- **THEN** the new assignment instructs the assessor to reread applicable AGENTS.md rather than rely on remembered instructions.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
