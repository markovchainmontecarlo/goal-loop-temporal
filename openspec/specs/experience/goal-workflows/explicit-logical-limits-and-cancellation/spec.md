# Explicit logical limits and cancellation

## Purpose

One work-round allowance bounds the work phases of the Goal loop for plain and planned Goal Direct and Goal Development. Assessment precedes the first work round and follows every work round; those assessments are not counted in the allowance. Development performs one finite traversal over its graph per work round.

## Requirements

### Requirement: One work-round allowance
The Goal input SHALL accept `bounds.workRounds`, a non-negative finite safe integer defaulting to 5, as the maximum number of work phases in plain and planned Goal Direct and Goal Development. Assessment SHALL precede the first work round and follow every work round; these assessments SHALL NOT be counted in the allowance. `workRounds: 0` SHALL be the explicit assessment-only selection.

#### Scenario: Default allowance
- **WHEN** no work-round bound is supplied and every assessment continues
- **THEN** at most five work phases are dispatched and each is followed by an assessment opportunity.

#### Scenario: Assessment-only run
- **WHEN** `workRounds` is 0
- **THEN** the run admits, performs the final logical assessment and dispatches no work.

### Requirement: Passes migration refusal
`bounds.passes` SHALL be refused with a message stating that `passes: P` permitted at most `P-1` work phases, that `workRounds: P-1` selects the same work capacity, that `workRounds: 0` is assessment-only and that the final assessment is no longer counted. Other unknown bounds SHALL be refused rather than reinterpreted.

#### Scenario: Migration refusal
- **WHEN** the input supplies `bounds.passes`
- **THEN** admission refuses it with the migration message instead of reinterpreting the value.

### Requirement: Work round consumed at dispatch
A work round SHALL be consumed in Workflow code immediately before its work phase is dispatched: before the direct work turn, or before the Goal Development child start. Each assessment opportunity SHALL dispatch at most one work phase, and an interrupted dispatched phase SHALL keep its work round consumed.

#### Scenario: One work round
- **WHEN** `workRounds` is 1 and every assessment continues
- **THEN** the run assesses, dispatches one work phase, performs the final assessment and ends `exhausted` with `workRoundsUsed` 1 and two logical assessments.

#### Scenario: Three work rounds
- **WHEN** `workRounds` is 3 and every assessment continues
- **THEN** exactly three work phases are dispatched with an initial assessment and an assessment after each, four logical assessments in total, excluding preparation reviews and retried attempts.

#### Scenario: Early achievement
- **WHEN** any assessment establishes achievement with all effects settled and no open development graph
- **THEN** the run ends `achieved` without dispatching the remaining work rounds.

### Requirement: Bounded assessment opportunities
An attempt SHALL settle its assessment opportunity by a terminal decision or a work dispatch. Failed admission, failed or invalid assessment, withheld work and preparation that ends before dispatch SHALL be unsettled attempts that consume no work round. After an unsettled attempt the workflow SHALL pace 60 seconds and retry, ending `exhausted` after three at one opportunity. Rollover SHALL preserve all counters; nothing SHALL refund a consumed work round.

#### Scenario: Failures before dispatch
- **WHEN** the initial assessment fails twice and then continues
- **THEN** all admitted work rounds remain available.

#### Scenario: Repeated admission failure
- **WHEN** admission or restoration fails in three consecutive attempts at one opportunity
- **THEN** the run ends `exhausted`, reports the unused work rounds and states that achievement is unverified.

#### Scenario: Preparation failure before dispatch
- **WHEN** planned Direct preparation or Goal Development preparation ends incomplete before work is dispatched
- **THEN** no work round is consumed and the next attempt resumes acknowledged preparation steps.

#### Scenario: Message during the final assessment
- **WHEN** a message arrives while the final assessment is running
- **THEN** no work round is created; the result is `exhausted` and names the unevaluated message.

### Requirement: Pre-dispatch refusals are not repeated
A deterministic refusal before prompt dispatch (kind `permission`, `unsupported` or `authority`, without a provider limit) SHALL NOT be repeated: identical inputs refuse again, so an assessment, planned preparation step or work turn refused that way SHALL end the run `exhausted` at once, naming the refusal and the unused work rounds; a refused work turn's round stays consumed. Transient pre-dispatch provider failures and dispatched failures SHALL keep the paced attempts.

#### Scenario: Deterministic pre-dispatch refusal
- **WHEN** an assessment, preparation step or work turn is refused before dispatch for a permission, unsupported or authority reason
- **THEN** it runs once, adds no uncertain effect, no pacing sleep follows and the run ends `exhausted` with the refusal and the consumed and unused work rounds.

#### Scenario: Transient or dispatched failure
- **WHEN** a provider adapter exits before dispatch or a dispatched turn returns invalid output
- **THEN** the opportunity keeps three attempts paced 60 seconds apart.

### Requirement: Provider waits are not counted
A recognized provider-limit wait before dispatch, in assessment, planned Direct preparation or Goal Development preparation reconciliation, SHALL use reset-aware provider timing and retry without counting an assessment attempt or a work round. A provider limit after dispatch SHALL leave that work round consumed.

#### Scenario: Repeated limit in one assessment
- **WHEN** the selected provider rejects assessment several times for a recognized usage limit before a valid assessment completes
- **THEN** waits and safe retries, including observation-only recovery of interrupted planning, remain within the pending logical assessment without consuming a work round or an attempt.

#### Scenario: Provider windows during preparation
- **WHEN** planned Direct preparation or Goal Development reconciliation reaches a recognized provider limit three or more times at one opportunity
- **THEN** each wait uses reset-aware provider timing, no attempt or work round is counted, and the work round is dispatched once preparation completes.

#### Scenario: Final assessment awaits provider availability
- **WHEN** the final assessment reaches a recognized provider limit
- **THEN** it can await recovery without dispatching work, while cancellation and explicit total deadlines remain controlling.

#### Scenario: Limit after possibly effectful work
- **WHEN** a dispatched work invocation reports a provider limit and uncertain effects
- **THEN** its work round stays consumed, recovery uses the shared provider timing, and the evidence returns to the next assessment instead of repeating the work invocation.

### Requirement: Final assessment after the last work round
After the last admitted work round, the next assessment SHALL be final: it SHALL NOT dispatch work, and a valid continuing assessment SHALL end `exhausted` with `assessmentAvailability: 'valid'`. Every dispatched work phase therefore has a later assessment opportunity unless native cancellation prevents it. The workflow SHALL NOT sleep after a terminal decision.

#### Scenario: Interrupted last work phase
- **WHEN** the last work phase loses its process after a possible effect
- **THEN** its work round stays consumed and the final assessment receives its retained attempt evidence; the work is not retried.

### Requirement: Unavailable final assessment
When the final opportunity remains unsettled after three attempts, the run SHALL end `exhausted` with assessment `unavailable` (or `prevented` for an authority conflict), retain the latest work, review identity and incomplete reason, and state that achievement is unverified. It SHALL never report a completed assessment or achievement.

#### Scenario: Final assessment unavailable
- **WHEN** every final assessment attempt fails after the last work round
- **THEN** the result is `exhausted` with assessment unavailable, the retained work identity and a reason stating that achievement is unverified.

### Requirement: Bounded operations and cancellation
Every Activity in these routes SHALL have one attempt and a finite schedule-to-close deadline; omitted turn timeouts SHALL use the existing native timeout ceiling. Owned subprocesses SHALL settle on deadline or cancellation through TERM, a fixed grace and KILL of their process group. Cancellation SHALL propagate to active turns and children and settle owned descendants before the execution ends.

#### Scenario: Command ignores termination
- **WHEN** a command ignores SIGTERM while holding writer locks
- **THEN** escalation settles it before its locks are released.

#### Scenario: Authority limitation throughout the allowance
- **WHEN** every assessment observes an unresolved authority limitation
- **THEN** the work-round allowance is consumed without granting new authority or ending early, and the result is exhausted with the limitation retained.

#### Scenario: Cancellation while awaiting usage
- **WHEN** native cancellation arrives during a provider timer or resumed safe operation
- **THEN** no further attempt or business operation is scheduled and any active owned provider process settles.

#### Scenario: Provider waits preserve operation bounds
- **WHEN** a pending logical operation awaits provider availability
- **THEN** native timers SHALL occur between bounded single-attempt Activities; Goal turn timeouts remain per invocation and SHALL NOT be treated as total usage-wait deadlines.

### Requirement: Explicit fresh-phase predecessor
Goal input SHALL accept an optional exact predecessor execution reference alongside its work-round bound. Import SHALL NOT reset a running work-round allowance, revise the goal, grant capabilities or import another phase's provider session. Standalone input and the `bounds.passes` migration refusal SHALL remain unchanged.

#### Scenario: Alternating phase allowance
- **WHEN** the caller starts a new fixed-mode phase after predecessor exhaustion
- **THEN** it supplies that phase's own `bounds.workRounds` and predecessor reference, not an internal continuation envelope.

### Requirement: Complete continuation evidence in results
Goal results SHALL retain full unresolved effect objects, acknowledged development evidence, accepted check preservation context, unassessed attempt/review context and unevaluated message content needed by the next assessment, while retaining existing ID summaries. None SHALL establish achievement or authorize repetition of uncertain effects.

#### Scenario: Final assessment unavailable
- **WHEN** a phase exhausts with an unavailable final assessment after interrupted work
- **THEN** its successor receives the full uncertainty and attempt evidence before it can perform further effects or declare achievement.

#### Scenario: Unevaluated steering
- **WHEN** a message arrives too late for the final assessment
- **THEN** the result retains its text and effects for successor assessment without additional authority or work rounds in the completed run.

#### Scenario: Message during predecessor admission
- **WHEN** a current-run message is acknowledged while predecessor context is loading
- **THEN** its native acknowledgment sequence remains unchanged and assessment receives inherited steering before the newer message.

#### Scenario: Frozen checks before a graph handoff
- **WHEN** development admission binds its pinned template but preparation retains no graph handoff
- **THEN** its successor direct work still receives the accepted check preservation paths without changing frozen hashes or authority.

### Requirement: Optional assessment after the last work round
The Goal input SHALL accept optional `bounds.assessAfterLastWork`. Absent or `true` keeps the final assessment after the last work round. `false` SHALL end the execution `exhausted` once its last admitted work round has been dispatched and settled, without another admission or assessment, with a reason naming the unassessed last work round. Its result SHALL never be `achieved` after work and SHALL carry the work report, incompletion and unsettled effects.

#### Scenario: One work round without a post-work assessment
- **WHEN** `workRounds` is 1, `assessAfterLastWork` is false and the initial assessment continues
- **THEN** the run performs one assessment, the selected preparation and one work turn, and ends `exhausted` with `workRoundsUsed` 1 and one logical assessment.

#### Scenario: Lost last work turn
- **WHEN** the last work turn's Activity is lost and `assessAfterLastWork` is false
- **THEN** the result carries an unsettled effect identifying that attempt and the turn is not repeated.

#### Scenario: Work never dispatched
- **WHEN** preparation or assessment never dispatches the work round
- **THEN** the existing assessment-opportunity attempts and exhaustion apply unchanged.

## Evidence

These are inspected implementation and test definitions, not results from executing them during baseline authoring.

- [Goal contracts](../../../../../packages/pipeline/src/goal-workflow-contract.ts): goalDocumentProblem, goalWorkflowInputSchema and report/decision/message schemas define admission, authority and bounds.
- [Goal Workflow](../../../../../packages/pipeline/src/goal-workflow.ts): goalWorkflow, runGoalLoop and message Update handlers implement ordering, messages, uncertainty, recovery and rollover.
- [Goal host](../../../../../packages/pipeline/src/goal-workflow-host.ts): prepareGoalWorkflow, assessmentProblem, workProblem and goalWorkflowTurn implement resource admission, role turns, corroboration and saved-plan admission.
- [Working document owner](../../../../../packages/pipeline/src/goal-documents.mjs): planPath and writeWorkingDocument implement path protection and atomic saves.
- [Native timeout policy](../../../../../packages/pipeline/src/native-attempt.ts): nativeAttemptOptions supplies a technical attempt ceiling without a logical budget.
- [Host tests](../../../../../packages/pipeline/tests/goal-workflow.test.mjs): definitions cover confirmation, role tools, current citations, protected saves, cancellation and capability failures.
- [Routing tests](../../../../../packages/pipeline/tests/goal-workflow-routing.test.mjs): definitions cover assessment order, uncertain effects, omitted bounds, messages, bounded failures and rollover.
- [Native goal test](../../../../../packages/pipeline/tests/goal-workflow-native.test.mjs): defines persisted restart and worker-loss qualification with test-owned ACP behavior; this is not real-provider proof.

- [Role provider and capability tool admission](../../../../../packages/pipeline/src/goal-workflow-provider.mjs).
- [Maintained work and direct-assessment instructions](../../../../../packages/pipeline/src/goal-workflow-prompts.mjs).
