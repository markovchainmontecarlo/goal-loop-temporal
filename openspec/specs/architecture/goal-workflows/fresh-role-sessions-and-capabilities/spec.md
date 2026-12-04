# Role sessions and capabilities

## Purpose

Current architecture contract for role sessions and capabilities in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Fresh role sessions and capabilities
The host SHALL default to continuing assessors and fresh workers, allowing explicit per-role overrides. Both roles SHALL receive the provider's full native tools, the fixed goal and current durable context. Work SHALL receive admitted actions and handoff saves. Native replay SHALL reuse acknowledged results without provider execution.

#### Scenario: Assessor requests a capability-module action
- **WHEN** an assessment session requests a capability-module `act` tool
- **THEN** that tool is unavailable through the assessment interface.

#### Scenario: Assessor command recorded as an effect
- **WHEN** an assessor runs the host command supplied to Claude sessions
- **THEN** its intent and result are recorded in the turn's observation log as an effect.

#### Scenario: Replay of an acknowledged turn
- **WHEN** native Workflow replay reaches an acknowledged assessment or working result
- **THEN** replay reuses that result without starting or resuming an ACP session.

#### Scenario: Default role continuity
- **WHEN** successive assessments and work turns run without session overrides
- **THEN** assessments continue their own acknowledged context and each worker starts fresh, with no transcript shared between roles.

#### Scenario: Explicit role configuration
- **WHEN** a caller selects fresh assessment or continuing work before launch
- **THEN** the selected policy applies only to that role without changing its tools, goal or effect-recovery rules.

### Requirement: Assessment responsibilities
Assessment SHALL receive observation and context tools and no capability-module `act` tools; eligible assessment may write admitted planning artifacts. Avoiding business effects during assessment SHALL be a responsibility. Where the host supplies its command tool (Claude sessions, unless native settings remove Bash), commands SHALL be tracked as effects. Native Codex commands are provider tool calls, not host-tracked effects; an interrupted Codex turn is covered by its conservative native-turn effect.

#### Scenario: Assessor command times out
- **WHEN** a host command times out with an uncertain outcome during a planning-eligible assessment
- **THEN** the assessment turn ends incomplete and the command is retained as an unsettled effect for the next assessment.

#### Scenario: Uncertain command in another assessment
- **WHEN** a host command has an uncertain outcome during an assessment that is not planning-eligible
- **THEN** the assessment turn continues and the command's intent and uncertain result remain in the turn's observation log.

### Requirement: Native local Goal admission
Built-in Codex and Claude local Goal SHALL start sessions in the admitted target, or the goal workspace when no target is admitted, with the provider's full native tools. Responsibilities replace native filesystem grants: assessors observe and verify, workers change the target, and planning writes go only to admitted canonical artifacts. Domain capability modules are optional and remain pinned when supplied.

#### Scenario: Ordinary local work
- **WHEN** the host admits a built-in Codex or Claude target without a domain module
- **THEN** ordinary files, commands and images are available without a custom per-tool catalogue.

#### Scenario: Goal authority edited natively
- **WHEN** a native session overwrites GOAL.md
- **THEN** admission restores the confirmed goal view and the turn reports the edit; working documents remain saved through the admitted context tool.

#### Scenario: Unsupported provider boundary
- **WHEN** a configured provider cannot serve a native Goal target
- **THEN** admission reports the unavailable capability without claiming equivalent support.

### Requirement: Goal authority and uncertainty
Goal restoration, readback of the canonical snapshot and uncertainty tracking SHALL preserve fixed authority and retained uncertainty.

#### Scenario: Interrupted assessment
- **WHEN** an assessment turn with full native tools ends before acknowledgment
- **THEN** it leaves one native-turn effect that the next assessment observes before work or achievement.

### Requirement: Proportionate native role boundaries
Native assessment commands SHALL observe and verify as a responsibility; explicitly admitted planning may write only admitted planning artifacts as a responsibility. Protected goal authority SHALL be restored from the confirmed bytes, and atomic context tools own working-document saves. Every interrupted effect-capable turn SHALL leave a conservative native-turn effect for the next assessment to observe.

#### Scenario: Protected context write
- **WHEN** native work overwrites goal authority
- **THEN** goal restoration restores the confirmed view before the next turn and admitted context tools remain the working-document save owner.

### Requirement: Acknowledged role continuity
A continuing session's conversation identity SHALL be its Goal workflow and role. Its checkpoint SHALL bind the resource, provider selection, profile and verifiable authentication identity, and resume SHALL verify that binding. Edited instructions, skills, procedures, principles and refreshed tools SHALL NOT end the conversation: each turn delivers their current text and tools by value. Only host-validated results acknowledged by Temporal SHALL advance checkpoints.

#### Scenario: Process restarts after an acknowledged assessment
- **WHEN** a compatible saved session exists after process replacement
- **THEN** the next assessment resumes its verified checkpoint without needing the previous process alive.

#### Scenario: Guidance edited during work
- **WHEN** a work round edits an admitted skill, planning procedure or review instruction
- **THEN** the next assessment resumes the same assessor session and its prompt carries the edited text.

#### Scenario: Earlier observation is recalled
- **WHEN** a continuing assessor remembers a previous result
- **THEN** memory does not satisfy current-turn observation requirements for achievement or uncertain-effect settlement.

### Requirement: Reconstructed or refused continuation
Missing sessions, context rollover or unverified transcript suffixes SHALL rebuild from durable context, and the run SHALL record the reconstruction reason. Another role, another workflow, a changed binding or unsupported continuation SHALL refuse before any prompt rather than silently substitute.

#### Scenario: Native session has unacknowledged work
- **WHEN** native history includes a suffix not covered by the acknowledged checkpoint
- **THEN** that suffix is not trusted and context is reconstructed from the goal, handoff, designated canonical plan and retained evidence before new evaluation.

#### Scenario: Context is full or session is unavailable
- **WHEN** the compatible continuing session needs reconstruction
- **THEN** the run records `Assessor conversation reconstructed: <reason>`, preserves durable progress and grants, and consumes no work round or assessment attempt by itself.

#### Scenario: Changed account or role
- **WHEN** a saved checkpoint is presented for another role or workflow, or the observed account or selection differs from its binding
- **THEN** the turn refuses before any prompt is dispatched and the selected account, provider and model are never substituted.

### Requirement: Scoped canonical planning effects
Eligible assessment SHALL write only admitted planning artifacts and SHALL leave the application and
fixed acceptance checks unchanged. The planning location SHALL be explicit and exclude protected
Goal, handoff and evidence paths. Unsettled uncertainty and final assessment SHALL admit no new planning effects.

#### Scenario: Planning location and eligibility
- **WHEN** a designated planning location is configured and assessment can dispatch work
- **THEN** the assessor saves a usable plan there before the handoff; its path and instructions are retained in turn context.

#### Scenario: Missing planning procedure
- **WHEN** configured planning instructions are unreadable
- **THEN** admission identifies the unavailable path instead of claiming the procedure was supplied.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
