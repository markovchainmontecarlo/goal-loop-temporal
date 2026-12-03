# Role and ownership boundaries

## Purpose

Current architecture contract for role and ownership boundaries in development-execution. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Role and ownership boundaries
Planning and independent review SHALL preserve candidate source as a responsibility enforced by the runtime tree check, which includes untracked non-ignored files. A High or Medium finding assigned to preparation or verification SHALL end the current target attempt incomplete.

#### Scenario: Read-only stage mutation

- **WHEN** planning or independent review changes the candidate tree, including through an untracked artifact a command leaves
- **THEN** execution refuses the stage

#### Scenario: Wrong repair owner

- **WHEN** a blocking review finding names a noncandidate repair owner
- **THEN** the current target attempt returns incomplete

#### Scenario: Corrected ownership in a later attempt

- **WHEN** a retained incomplete review names verification, but independent review of the exact candidate and accepted check authority establishes that the candidate can repair the omitted test invocation without changing frozen resources
- **THEN** a new native attempt may repair it and receive its own independent review while the original receipt and incomplete outcome remain retained

### Requirement: Runtime-owned Git advancement
Candidate roles SHALL NOT change Git metadata. Runtime commits and side merges SHALL advance the checked-out branch only by compare-and-swap from the HEAD they read, so a concurrent ref change fails that commit, and the next boundary commits again on the current HEAD.

#### Scenario: Branch moved during a runtime commit

- **WHEN** the checked-out branch ref changes between the runtime commit reading HEAD and updating it
- **THEN** the compare-and-swap update fails, nothing is overwritten, and the next boundary commits on the current HEAD

### Requirement: Misassigned finding repair
Fresh independent review of retained source and accepted authority MAY identify a misassigned candidate-editable finding, authorizing a separate native candidate repair and new independent review. The original receipt SHALL remain unchanged.

#### Scenario: Misassigned finding
- **WHEN** a fresh independent review identifies a candidate-editable finding that was assigned to preparation
- **THEN** a separate native candidate repair and new independent review follow, and the original receipt is unchanged.

### Requirement: Supervised retry failure handoff

A supervised retry SHALL carry its exact prior native failure into newly reviewed preparation with pinned retained receipt references and bounded diagnostics when available. Preparation SHALL direct the new planner and source worker to diagnose the prior failure and its owner before unrelated repair while preserving the original receipt and accepted checks. Missing or changed prior receipts SHALL be reported truthfully.

#### Scenario: Retry after failed verification

- **WHEN** a terminal native attempt has a failed check or review receipt for its claimed unfinished task
- **THEN** the separately reviewed retry preparation identifies the exact prior outcome and pinned diagnostic and directs diagnosis before source repair

#### Scenario: Prior receipt unavailable

- **WHEN** the prior native result references a receipt that is missing or differs from its pin
- **THEN** retry preparation reports the missing proof and does not invent or silently waive the failure

### Requirement: Host-owned commands and fixed agent tools

Every candidate role SHALL use the provider's full native tools and commands. Only runtime-issued accepted checks, capture and delivery SHALL establish execution receipts. Native tools SHALL NOT grant authority to weaken frozen checks, claim independent review, launch other workflows or executors, or publish. The second-finalfix no-check instruction SHALL remain explicit without claiming command-purpose enforcement.

#### Scenario: Source agent uses native commands

- **WHEN** a source agent uses native commands for investigation or implementation
- **THEN** those commands do not replace runtime-issued accepted verification or change its stage sequence.

#### Scenario: Planning and review use full tools

- **WHEN** a built-in profile serves planning or review
- **THEN** the role receives the same full-access profile and host command as source work, and its responsibility not to change the candidate is enforced by the tree check.

#### Scenario: Runtime executes verification

- **WHEN** a source turn completes and verification is required
- **THEN** the runtime invokes the accepted check independently of the source agent tools or success claims.

### Requirement: Explicit source assignment outcomes

Source assignments SHALL distinguish completed source work, including a legitimate no-op, from incomplete source work with a reason. Pending runtime verification alone SHALL NOT make source work incomplete. The runtime SHALL retain the reported outcome with existing write evidence and useful candidate changes. Completion alone SHALL NOT establish verification, semantic review resolution or goal achievement.

#### Scenario: Completed no-op
- **WHEN** the assigned source work is complete without editing files
- **THEN** it remains eligible for existing stages and delivery qualification.

#### Scenario: Useful incomplete source
- **WHEN** the source assignment reports remaining work after useful edits
- **THEN** existing write evidence retains its reason, phase, cause and candidate identity; the next existing repair or review stage receives that context without adding a stage.

### Requirement: Incomplete qualifying source

Delivery SHALL require the qualifying source assignment to report completed. An incomplete qualifying write SHALL leave the target unfinished with its reason and causal evidence through existing target handling. Existing forward repair, terminal-outcome and delivery-classification contracts retain their ownership.

#### Scenario: Incomplete repair with passing checks
- **WHEN** review repair reports incomplete and the final check passes without a subsequent completed source assignment
- **THEN** delivery is refused and the task remains unfinished with its source outcome and review cause.

#### Scenario: Repair through existing stages
- **WHEN** a later permitted source stage receives and resolves the incomplete obligation
- **THEN** its completed result may qualify under the existing delivery policy without an additional retry or review stage.

### Requirement: Candidate development environment access
Implementation workers SHALL use their prepared environment for supported local API/database work and, when a preview command is declared, built-in desktop/mobile browser observation. Tools SHALL use the candidate worktree and declared environment, write artifacts beneath its work/evidence boundary and settle owned processes through the existing host lifecycle. Outer Goal tools SHALL NOT be assumed inherited.

#### Scenario: Observe current candidate
- **WHEN** a source worker starts its prepared local preview and captures desktop and narrow views
- **THEN** the host launch identifies that candidate's source and declared database label; worker captures remain claims readable by that worker rather than exact-tree accepted visual receipts.

#### Scenario: Reference evidence is separate
- **WHEN** a candidate compares its local preview with the original product
- **THEN** it uses admitted reference files/images; the built-in local browser neither inherits outer Goal modules nor assumes authenticated access to an original reference tab.

#### Scenario: Cancellation with browser and server children
- **WHEN** a turn is cancelled with owned preview/browser processes active
- **THEN** the existing process owner settles them before replacement or cleanup while leaving borrowed external services and reference tabs untouched.

#### Scenario: Source process lost abruptly
- **WHEN** a candidate source process ends abruptly while its owned command, preview or browser processes are still running
- **THEN** the surviving writer owner settles those separately grouped processes before releasing writer exclusion, so a replacement writer never overlaps them, and borrowed services remain untouched.

### Requirement: Capability limitations retain their repair owner
Missing tools, accepted context or harness capabilities SHALL reach the existing preparation/verification owner with failure and retained work for available repair, not logging alone or a new halt reason. Source/test omissions SHALL remain candidate work. Pending runtime proof alone SHALL NOT make source incomplete or weaken integration.

#### Scenario: Screenshot tool absent
- **WHEN** screenshot acceptance is assigned but the candidate has no usable capture path
- **THEN** review identifies the missing operation as preparation/verification work, preserves remaining candidate defects and returns through existing bounded continuation without adding a halt reason.

#### Scenario: Repairable capability failure
- **WHEN** required development verification fails because of a repairable preparation or tool-access defect
- **THEN** the existing responsible agent or operation receives the failed operation and retained context for available repair; further permitted work continues under the existing terminal-outcome and forward-sequence contracts without a new recovery stage or automatic identical retry.

#### Scenario: Passing checks with unfinished source
- **WHEN** the candidate's source assignment remains genuinely incomplete despite passing configured checks
- **THEN** integration still refuses that write and preserves useful changes and the precise outstanding obligation.

### Requirement: One candidate preview and browser owner
For a declared preview, built-in Goal and development hosts SHALL start its command and host-owned browser on request, returning origin, endpoint, compatible Playwright client path and per-turn observation directory under existing evidence. Preview availability SHALL follow explicit host configuration, not role denial. No custom capability module SHALL be required.

#### Scenario: Worker scripts browser interaction
- **WHEN** a candidate role opens its declared preview
- **THEN** it can drive the host-launched browser and take desktop/mobile screenshots using ordinary commands and the returned compatible client; no expanding interaction-tool catalog is required.

#### Scenario: Source command timeout
- **WHEN** a candidate command times out
- **THEN** the candidate runner terminates the entire owned command process group, closes descendant-held streams and returns failure for diagnosis without Goal-specific automatic turn abort; uncertain external effects still require observation before repetition.

#### Scenario: Review observations bound to the subject
- **WHEN** independent review opens the declared preview
- **THEN** its observations are bound to the exact reviewed tree, and review remains independent assessment rather than changing source.

### Requirement: Undeclared preview
An undeclared preview SHALL remain unavailable, with its missing declaration identified by existing settings/instructions rather than assumed readiness.

#### Scenario: No declared preview
- **WHEN** a host declares no preview and a worker asks for one
- **THEN** no preview starts and the missing declaration is identified.

### Requirement: Worker observation artifact grants
Each candidate role SHALL receive a per-turn worker-observation directory outside the source tree. Images there SHALL remain worker observations, not accepted verification receipts.

#### Scenario: Desktop and mobile screenshots
- **WHEN** a worker scripts viewport captures through its returned browser endpoint
- **THEN** it writes and reads both images in its observation directory without adding image artifacts to source snapshots or needing repository ignore-rule edits.

#### Scenario: Native restriction blocks the browser connection
- **WHEN** an explicitly selected native restriction prevents the agent's commands from reaching the returned endpoint
- **THEN** the provider reports that failure itself; the host does not translate the selected mode into a network setting.

#### Scenario: Repeated preview opening in one turn
- **WHEN** a worker calls open_preview again in the same turn
- **THEN** the host settles the old owned preview/browser before starting a fresh pair and returning new launch information; the pair remains available across ordinary command calls until turn settlement.

### Requirement: Bounded command and Goal tool results
Host-owned worker command results and Goal tool replies SHALL remain bounded inline while complete evidence remains readable through existing grants. Process previews SHALL be bounded during accumulation and disclose truncation, sizes, retained paths and true exit/uncertainty metadata. Oversized capability results SHALL retain a readable redacted observation reference. Reporting SHALL NOT require private provider-home access, repeat effects or imply success from truncation.

#### Scenario: Large process output
- **WHEN** an admitted command emits large stdout, stderr or both
- **THEN** collection bounds inline buffering, retains complete stream files and returns bounded previews with true code/signal/uncertainty, size and truncation metadata plus readable output references.

#### Scenario: Oversized capability result
- **WHEN** a Goal capability returns JSON exceeding the inline reply budget
- **THEN** the host returns a bounded valid envelope with its observation identity and readable retained-result range; subsequent roles can inspect the original redacted result without using provider-private spill files or rerunning the capability.

#### Scenario: Huge single line and encoded text
- **WHEN** an admitted retained result contains an enormous single line, multibyte text or escaped JSON
- **THEN** existing Goal workspace evidence reads can return bounded portions with explicit continuation/completeness, retaining path/exclusion and redaction rules instead of relying on line count as a size bound.

#### Scenario: Failed or interrupted operation with large output
- **WHEN** a large-output operation fails, times out or is interrupted
- **THEN** output reduction preserves the real failure and effect uncertainty; existing continuation observes that evidence and does not repeat the effect merely to recover its report.

#### Scenario: Ordinary small result
- **WHEN** process and tool output fit within the documented inline budgets
- **THEN** existing status and stdout/stderr use remains compatible, and the result does not require an extra evidence-read operation.

## Evidence

Reverse engineered from current implementation and test source. These references describe source inspection; they do not claim the tests were executed for this baseline.

- [Durable stage order](../../../../../packages/pipeline/src/workflows.ts): development.
- [Native effects](../../../../../packages/pipeline/src/activities.ts): ready, claimCandidate, transferRetry, planCandidate and reviewCandidate.
- [Execution identity](../../../../../packages/pipeline/src/client.ts): startDevelopment, recoverDevelopment, inspectRetryPrior and controlDevelopment.
- [Workflow branch tests](../../../../../packages/pipeline/tests/workflow-branches.test.mjs): forward stages, seeded schedules, refill, targets and hosted outcomes.
- [Activity contract tests](../../../../../packages/pipeline/tests/activity-contract.test.mjs): receipt and authority contracts.

- [Fixed candidate provider roles](../../../../../packages/pipeline/src/candidate-acp.mjs): runCandidateAcp.
- [Role-specific file tools](../../../../../packages/pipeline/src/candidate-tools.mjs): createCandidateTools.
- [Provider boundary assertions](../../../../../packages/pipeline/tests/candidate-boundary.test.mjs): read-only roles and denied Bash.
