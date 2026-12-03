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
- **WHEN** an assessor runs a host command
- **THEN** its intent and result are recorded as an effect; an uncertain result becomes an unsettled effect for the next assessment without aborting the assessment turn.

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
Assessment SHALL receive observation and context tools and no capability-module `act` tools; Goal Development may receive admitted canonical-planning writes. Avoiding business effects during assessment SHALL be a responsibility, and its commands SHALL be tracked as effects.

#### Scenario: Assessor command times out
- **WHEN** an assessor command times out with an uncertain outcome
- **THEN** it is retained as an unsettled effect for the next assessment without aborting the assessment turn.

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

### Requirement: Goal guarantees without native denial
Goal restoration, readback of the canonical snapshot and uncertainty tracking SHALL carry the guarantees native denial carried before.

#### Scenario: Interrupted assessment
- **WHEN** an assessment turn with full native tools ends before acknowledgment
- **THEN** it leaves one native-turn effect that the next assessment observes before work or achievement.

### Requirement: Proportionate native role boundaries
Native assessment commands SHALL observe and verify as a responsibility; explicitly admitted development planning may write only admitted planning artifacts as a responsibility. Protected goal authority SHALL be restored from the confirmed bytes, and atomic context tools own working-document saves. Every interrupted effect-capable turn SHALL leave a conservative native-turn effect for the next assessment to observe.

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
Development planning and reconciliation SHALL write only admitted planning artifacts as a responsibility stated by the eligibility prompt and tracked by effect evidence. They SHALL NOT edit application source, change frozen checks, mutate native tasks or launch other workflows. Direct worker planning ownership SHALL remain unchanged outside development phases.

#### Scenario: Planning artifact write
- **WHEN** a development assessor creates or updates an admitted OpenSpec change
- **THEN** it writes those planning artifacts, and the independent reviewer reads the reviewed canonical snapshot.

#### Scenario: Alternating canonical writer
- **WHEN** sequential alternating phases share a canonical change
- **THEN** direct work writes it in direct phases and admitted development planning/reconciliation writes it in development phases, without overlapping writers or candidate edits to the external change.

#### Scenario: Planning location and eligibility
- **WHEN** development planning is admitted
- **THEN** its canonical location is explicit, matches the direct canonical change in alternation, excludes protected paths, and planning is not eligible while uncertainty remains unresolved or an accepted graph remains open. Final assessment may reconcile admitted canonical records after settled development delivery without granting another work phase or changing fixed goal authority.

#### Scenario: Missing skill or capability
- **WHEN** selected planning/review instructions or required capabilities are unavailable
- **THEN** preparation reports the concrete prerequisite before task creation rather than claiming that planning/review ran.

### Requirement: Explicit host verification operations
The package SHALL supply an optional local-verification example through the existing pinned Goal capability module. Verification actions SHALL select host-defined named operations rather than agent-supplied shell text and use existing host process/effect ownership. Adoption SHALL be explicit and SHALL NOT change ordinary command permissions or supply assessor action tools.

#### Scenario: Worker invokes local browser smoke verification
- **WHEN** a worker invokes the example's admitted browser smoke operation
- **THEN** the host runs a bounded disposable local HTTP/browser interaction, retains its result and screenshot in existing turn evidence, and settles its owned resources before reporting success.

#### Scenario: Unadmitted operation or free-form command
- **WHEN** an agent requests an unknown operation or supplies executable text instead of the admitted named selection
- **THEN** the verification tool refuses it without starting that command.

#### Scenario: Assessor inspects verification evidence
- **WHEN** the assessor evaluates a worker's verification result
- **THEN** it can read trusted smoke artifacts and actual screenshot pixels without receiving the action tool; candidate-controlled check output remains a worker claim. When ordinary admitted tools cannot observe the live preview, a separate admitted observe operation is required, including for Goal Development.

#### Scenario: Browser or command prerequisite is unavailable
- **WHEN** an admitted verification operation cannot start its configured executable, browser or disposable service
- **THEN** its failed or uncertain result identifies the operation and error through existing evidence rather than claiming readiness or widening ordinary command grants.

#### Scenario: Host privilege is explicit
- **WHEN** a caller adopts or extends the example to execute application checks
- **THEN** setup states that host operations execute with the host user's authority, including any selected candidate-controlled code, and that the capability module pin does not isolate or freeze that code.

#### Scenario: Interrupted verification
- **WHEN** verification is cancelled or interrupted before its effects are acknowledged
- **THEN** existing process settlement and uncertain-effect evidence govern recovery, without repeating the operation solely because its result was lost.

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
