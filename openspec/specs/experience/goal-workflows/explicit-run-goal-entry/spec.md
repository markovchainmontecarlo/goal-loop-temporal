# Explicit run-goal entry

## Purpose

Make conversational goal launch and resumption follow the confirmed arrangement and the installed runtime's actual capabilities without an additional mandatory coordinator.

## Requirements

### Requirement: Skill-proposed arrangement

The run-goal entry SHALL propose an arrangement with the saved GOAL.md. Planned Goal Direct is the default. The entry supports an explicit choice of plain Goal Direct, Goal Development or finite alternation. The user's confirmation SHALL cover both, and resumption SHALL retain the selected arrangement without silently switching it.

#### Scenario: Goal run request
- **WHEN** the user requests a goal run
- **THEN** the entry proposes plain Goal Direct, planned Goal Direct, Goal Development or Alternating from the work together with the saved GOAL.md, prepares only the confirmed arrangement using runtime defaults and does not delegate execution-method selection to its worker.

#### Scenario: Confirmed arrangement unavailable
- **WHEN** the confirmed planned Goal Direct, Goal Development or Alternating arrangement lacks its installed composition or `preparationReview` prerequisite
- **THEN** the entry reports the prerequisite without substituting another arrangement.

### Requirement: Installed runtime and native identity

The entry SHALL use the target project's installed OpenSpec Temporal guidance and supported operations, preserve already-confirmed intent and recover exact native execution identity before repeating uncertain starts. It SHALL report incompatible installations truthfully and SHALL NOT assume source changes upgraded an existing run.

#### Scenario: Existing older execution
- **WHEN** resumption identifies an execution bound to an older package or resource
- **THEN** the entry uses its compatible installed controls or reports the unavailable prerequisite without migrating the history, creating a replacement or changing the goal.

#### Scenario: Start acknowledgment lost
- **WHEN** launch may have succeeded but its response was lost
- **THEN** the entry uses native recovery before any further start and reports running only after exact execution acknowledgment.

### Requirement: Runtime policy remains authoritative

The entry SHALL follow the selected runtime's fixed-goal, plan, session, bound and assessment contracts without overriding them through stale skill advice. Host admission SHALL supply actual role tools; conversational tools and Project Memory SHALL NOT be assumed to exist in runtime sessions. Changed outcomes SHALL require a separately confirmed new execution.

#### Scenario: Default policy
- **WHEN** no session or bound override is requested for an explicitly selected plain Goal Direct run
- **THEN** the entry leaves defaults to the runtime: continuing assessor, fresh direct workers, five work rounds and direct assessor checking without required reviewers.

#### Scenario: Existing plan
- **WHEN** the user supplies a usable plan for the confirmed goal
- **THEN** the entry passes it through without requiring a separate planning agent or an unchanged-plan rewrite.

### Requirement: Supervision is an explicit responsibility

A plain goal launch SHALL NOT require a receiver, conversational monitoring or a new scheduling service. The entry SHALL distinguish launch acknowledgment from whole-goal achievement. Requested oversight SHALL identify an available authorized owner and lifetime; unavailable automatic supervision SHALL remain an explicit limitation.

#### Scenario: Default launch completes
- **WHEN** the native goal is acknowledged without an ongoing supervision request
- **THEN** the entry reports its execution reference and available controls without remaining in a mandatory sleep/check loop or claiming future checks.

#### Scenario: Explicit supervision
- **WHEN** the user requests continued oversight
- **THEN** the entry identifies an available authorized oversight owner and its lifetime or reports the limitation without installing a replacement supervisor or changing execution arrangements.

A confirmed Alternating arrangement retains the alternating execution contract and does not let a running worker select its executor.

### Requirement: Repository procedures are named by the repository and admitted
The run-goal entry SHALL select the planning, review and other procedures that the target repository's AGENTS.md files or installed skills name, and admit them through `planning.instructions` and `preparationReview.instructions`; when none is named it SHALL select none. The shared skill and packaged runtime SHALL name no particular repository procedure, planning method or release step.

#### Scenario: OpenSpec repository
- **WHEN** a target repository's AGENTS.md routes Goal planning to an OpenSpec procedure
- **THEN** the entry admits that procedure file, and the core prompts still name no OpenSpec operation.

#### Scenario: Repository without procedures
- **WHEN** the target names no procedure
- **THEN** the run keeps its plan in the working notes and installs nothing.

### Requirement: Required local verification readiness
Goal preparation SHALL identify configured paths for required local verification and exercise required host operations under the Worker's runtime/environment, reusing valid evidence. Actual-provider rehearsal SHALL be needed only for an unqualified provider/tool-routing claim, not every launch. Missing access SHALL name the prerequisite; offline checks SHALL remain passive and browser-free goals SHALL require no browser exercise.

#### Scenario: Required browser access is not prepared
- **WHEN** the goal requires local browser verification but no usable built-in preview or separately admitted browser operation has been established
- **THEN** preparation identifies the unavailable verification path and uses the declared built-in preview route or an explicitly authorized host capability, or reports the prerequisite before launching the dependent substantive Goal.

#### Scenario: Configured host browser operation
- **WHEN** preparation relies on a separately admitted host verification tool
- **THEN** a direct host exercise establishes the required runtime/environment, local HTTP/browser interaction, retained screenshot and cleanup; deterministic role exposure and reusable provider/tool-routing evidence establish the invocation path without requiring a separate provider Goal on every launch.

#### Scenario: Assessor needs a live preview
- **WHEN** a Claude assessor or Goal Development assessor needs current live-preview observation
- **THEN** when ordinary admitted tools cannot supply it, preparation requires a separately admitted read-only observation path or reports that prerequisite; the worker-only example and candidate-produced screenshots do not establish independent live observation.

#### Scenario: Actual application checks differ from smoke verification
- **WHEN** the generic browser smoke succeeds but the goal also requires application-specific checks or native service operations
- **THEN** preparation establishes those required paths separately and does not treat the smoke as proof of application acceptance or unrelated service privileges.

#### Scenario: Evidence can be reused
- **WHEN** compatible evidence still covers the unchanged runtime artifact, provider/role, host capability, required operations and relevant environment
- **THEN** preparation reuses it instead of rerunning qualification solely for reassurance.

#### Scenario: Qualification would need additional effects
- **WHEN** a required exercise exceeds the caller's existing provider, account or effect authorization
- **THEN** preparation reports that concrete missing authority without silently running the exercise, changing billing routes or changing the selected native mode or restrictions.

#### Scenario: Offline or non-browser work
- **WHEN** the goal needs no browser or network verification, or the caller requests only settings or configuration checking
- **THEN** no browser/provider/service exercise is introduced by this procedure.

#### Scenario: Built-in preview declared
- **WHEN** a caller declares a local preview for direct Goal or development work
- **THEN** preparation identifies its host-authority startup/browser effects and observation directory, and exercises the required operation or reuses compatible evidence without claiming isolation by the agent's native restrictions.

### Requirement: Provider-aware verification instructions
Goal runtime instructions SHALL state that the session has the selected provider's full native tools unless explicit native restrictions are selected, and the distinction between ordinary commands and explicitly admitted host verification tools. Instructions SHALL direct roles to use available tools, keep their role responsibilities, and report missing host access as a concrete capability limitation rather than assume that source edits or repeated command variants can repair it.

#### Scenario: Claude worker has an admitted host verification tool
- **WHEN** a Claude worker receives its instructions and tool definitions
- **THEN** it is told that networking follows the selected native mode and explicit native restrictions, and that built-in preview or named host operations use separately admitted host authority; instructions do not claim an unqualified tool works.

#### Scenario: Required operation is unavailable
- **WHEN** a role cannot perform required verification through its admitted tools
- **THEN** instructions require identifying the failed operation and its host-owned prerequisite, sending the failure and relevant retained context to the existing responsible owner for available diagnosis/repair and pursuing other useful authorized work without changing configuration or declaring achievement; refusal does not itself terminate the workflow or satisfy the accepted assignment.

#### Scenario: Assessor evaluates retained browser evidence
- **WHEN** the assessor receives a worker's browser verification claim
- **THEN** instructions direct it to independently observe admitted result artifacts and actual image pixels, without invoking worker-only verification actions or equating smoke success with whole-goal achievement.

## Evidence

Source and check definitions (execution results are retained separately):

- [.agents/skills/run-goal/SKILL.md](../../../../../.agents/skills/run-goal/SKILL.md)
- [packages/pipeline/docs/run-goal.md](../../../../../packages/pipeline/docs/run-goal.md)
- [packages/pipeline/tools/agent-workflow.mjs](../../../../../packages/pipeline/tools/agent-workflow.mjs)
