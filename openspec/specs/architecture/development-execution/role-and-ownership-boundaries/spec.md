# Role and ownership boundaries

## Purpose

Local source retention, preview process ownership and bounded observations for Goal Loop.

## Requirements

### Requirement: Runtime-owned Git advancement
Runtime retention commits SHALL advance the checked-out branch only by compare-and-swap from the HEAD they read, so a concurrent ref change fails that commit, and the next boundary commits again on the current HEAD.

#### Scenario: Branch moved during a runtime commit

- **WHEN** the checked-out branch ref changes between the runtime commit reading HEAD and updating it
- **THEN** the compare-and-swap update fails, nothing is overwritten, and the next boundary commits on the current HEAD

### Requirement: Worker environment access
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

### Requirement: One candidate preview and browser owner
For a declared preview, the Goal host SHALL start its command and host-owned browser on request, returning origin, endpoint, compatible Playwright client path and per-turn observation directory under existing evidence. Preview availability SHALL follow explicit host configuration, not role denial. No custom capability module SHALL be required.

#### Scenario: Worker scripts browser interaction
- **WHEN** a candidate role opens its declared preview
- **THEN** it can drive the host-launched browser and take desktop/mobile screenshots using ordinary commands and the returned compatible client; no expanding interaction-tool catalog is required.

#### Scenario: Source command timeout
- **WHEN** a candidate command times out
- **THEN** the candidate runner terminates the entire owned command process group, closes descendant-held streams and returns failure for diagnosis with uncertainty returned to assessment; uncertain external effects still require observation before repetition.

### Requirement: Undeclared preview
An undeclared preview SHALL remain unavailable, with its missing declaration identified by existing settings/instructions rather than assumed readiness.

#### Scenario: No declared preview
- **WHEN** a host declares no preview and a worker asks for one
- **THEN** no preview starts and the missing declaration is identified.

### Requirement: Worker observation artifact grants
Each working turn SHALL receive a per-turn worker-observation directory outside the source tree. Images there SHALL remain worker observations, not accepted verification receipts.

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

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Preview owner](../../../../../src/preview-browser.mjs)
- [Host command owner](../../../../../src/host-process.mjs)
- [Turn provider](../../../../../src/goal-workflow-provider.mjs)
- [Preview and route checks](../../../../../test/routes.test.mjs)
