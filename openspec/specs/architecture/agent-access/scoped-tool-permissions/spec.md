# Scoped tool permissions

## Purpose

Current architecture contract for scoped tool permissions in agent-access. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Scoped tool permissions
The system SHALL preserve MCP effect boundaries for host-supplied tools. Explicitly restricted native modes SHALL deny requests outside their selected restriction and refuse escalation. Full-access sessions SHALL NOT be confined by host-derived native rules; accepted verification and generated resources SHALL be protected by runtime hash verification, not native write denial.

#### Scenario: Unexpected permission request

- **WHEN** an agent in an explicitly restricted native mode or on a host-tool route requests an effect outside that restriction or its admitted MCP grant
- **THEN** the request is denied.

#### Scenario: Native source operations

- **WHEN** a built-in Claude or Codex candidate turn inspects or changes candidate files
- **THEN** native file and command tools are available; a changed frozen input is reported by the next check rather than denied.

#### Scenario: Unsupported native profile

- **WHEN** a custom profile without native source tools executes a candidate turn
- **THEN** its existing host candidate file tools remain available without claiming native permission support.

#### Scenario: Images inside the admitted candidate

- **WHEN** a candidate role reads a supported image inside the candidate
- **THEN** the Read tool returns image pixels without requiring a separate visual-capture binding; pinned visual evidence retains its hash/dimension checks, and source pixels alone do not establish qualified visual comparison.

### Requirement: Native baseline access
Native platform baseline access MAY extend beyond any selected restriction; universal ungranted-path isolation SHALL NOT be claimed. Native settings SHALL NOT replace subject-bound observations or browser/MCP effect controls.

#### Scenario: Restricted mode baseline
- **WHEN** an explicitly restricted native mode reads platform baseline paths
- **THEN** the documentation and inspection make no universal isolation claim, and browser/MCP effect controls still apply.

### Requirement: Native denials remain recoverable

Noninteractive native turns in an explicitly restricted mode SHALL refuse operations that mode denies without cancelling the turn solely because of that refusal. Admitted host-owned MCP operations SHALL remain available through existing grant admission. Actual caller cancellation SHALL retain its existing interruption semantics.

#### Scenario: Denied operation followed by permitted work

- **WHEN** a restricted native turn attempts an operation its selected mode denies and then a permitted operation
- **THEN** the denied operation is refused without applying its changes, the agent receives the refusal, and it can complete the permitted operation in the same turn.

#### Scenario: Escalation denied without stopping

- **WHEN** a restricted native turn requests escalation outside its selected mode
- **THEN** escalation is refused before execution and the agent can continue without a new Activity or recovery workflow.

#### Scenario: Admitted context update

- **WHEN** a native Goal turn invokes its admitted handoff writer
- **THEN** the existing host admission executes the allowed handler without requiring human approval.

### Requirement: Usable scoped discovery
Host scoped discovery, used by explicitly selected custom adapters and the repository-read route, SHALL return bounded relative directory results with explicit continuation and support literal subtree search. Disposable dependency, build and scratch trees SHALL be excluded from default discovery while remaining explicitly addressable within admitted reads. Truncation SHALL identify unreturned results rather than claim a complete search.

#### Scenario: Large scratch subtree
- **WHEN** an ordinary API directory contains thousands of disposable scratch files
- **THEN** its default listing exposes relevant source entries without recursively returning that scratch inventory or repeating full absolute worktree paths.

#### Scenario: Locate unknown source file
- **WHEN** a host-tool role searches admitted source for a literal whose file is unknown
- **THEN** bounded results identify relative files and matching locations, with continuation if more matches exist.

### Requirement: Native tools for built-in sessions
Built-in full-access sessions use native tools; roles SHALL NOT select the host scoped tools implicitly.

#### Scenario: Built-in planning role
- **WHEN** a built-in planner session starts with no explicit restriction
- **THEN** it uses the provider's native tools and receives no host scoped file tools.

### Requirement: Host-authority preview admission
Declaring a preview SHALL admit its startup code and browser endpoint with host authority. Inspection and guidance SHALL disclose that raw browser access can read host files and is not confined by native restrictions selected for the agent. Preview availability SHALL follow explicit host configuration, not role or mode networking. Omitting preview SHALL leave that route unavailable without inventing a browser isolation mechanism.

#### Scenario: Native restrictions with a declared preview
- **WHEN** a profile selects native restrictions and the target declares a preview
- **THEN** inspection distinguishes the agent's native restriction from host-authority browser/preview access instead of claiming the endpoint enforces it; a restriction that blocks the agent's connection is reported by the provider itself.

### Requirement: Exact admitted file search
Host candidate literal Search SHALL accept an explicitly addressed textual file already admitted for exact Read, including reviewed planning snapshots, through the existing file-policy owner. It SHALL search the integrity-validated content, keep bounded continuation, label planning snapshots with their original provenance, snapshot path and hash, and report artifact failures distinctly from no matches. It SHALL NOT grant directory discovery or added effects.

#### Scenario: Reviewed planning lookup
- **WHEN** a host-tool planner searches a literal in `accepted.planning[].path`
- **THEN** bounded matches return with the original label, snapshot path and accepted hash.

#### Scenario: Changed pinned snapshot
- **WHEN** the addressed planning snapshot is missing or its bytes no longer match the accepted hash
- **THEN** Search returns the existing artifact-specific failure rather than an empty match set.

#### Scenario: Parent directory remains undiscoverable
- **WHEN** a host-tool role lists or subtree-searches the directory containing an admitted external file
- **THEN** the request is refused as discovery outside the candidate.

#### Scenario: Git metadata stays outside host tools
- **WHEN** an addressed file lies under Git metadata or is a specification memlog
- **THEN** host Search is refused as for Read.

### Requirement: Explicit candidate observation tools
A governed host SHALL be able to admit a hash-pinned observation module for candidate work. Its observe tools SHALL be exposed to planning, review and source roles alike, using the existing invocation bridge and settled process lifecycle, and the factory SHALL receive the actual role. A caller MAY explicitly select fewer tools; the runtime SHALL NOT infer that restriction from a role.

#### Scenario: Existing reference browser
- **WHEN** a host selects an observation module for an existing signed-in reference tab
- **THEN** a candidate session can call that operation alongside its candidate preview without receiving cookies or opening a replacement reference browser.

#### Scenario: Explicit binding and lifecycle
- **WHEN** a module differs from its admitted hash or collides with a built-in tool
- **THEN** admission refuses it; admitted calls settle before turn completion, including cancellation, and optional module cleanup runs once.

#### Scenario: Every role receives configured observations
- **WHEN** the same provider serves planning, review and source work with a configured observation module
- **THEN** each role receives the observe tools and the factory receives that role.

### Requirement: Observation evidence boundary
Host observation tools own their external access; observations are evidence, not permission to claim completion, and declaring observations SHALL NOT copy browser credentials.

#### Scenario: Observation without completion
- **WHEN** a reviewer cites an observation tool result
- **THEN** the result is evidence for the review and does not by itself establish completion.

### Requirement: Full provider access by default
Every built-in Claude and Codex role SHALL use the provider's full-access mode by default: Codex `agent-full-access` and Claude `bypassPermissions`. Frozen and generated resources SHALL be protected by runtime hash verification. Workspace access SHALL NOT grant delivery, publication or nested workflow authority, and machine-wide edits outside the candidate Git tree SHALL NOT be presented as delivered.

#### Scenario: Default source worker
- **WHEN** either built-in provider starts an implementation or repair assignment without an explicit restriction
- **THEN** source discovery, commands, edits and screenshot reading are available without per-operation approval.

#### Scenario: Frozen check edited by source work
- **WHEN** a source turn edits a frozen check file
- **THEN** its write receipt retains the edit, the following check returns a failed receipt naming the path without running the command, and repair or final-fix receives it instead of the task ending with `Accepted check changed`.

#### Scenario: Frozen change survives final fixes
- **WHEN** final verification fails and a final-fix-2 write keeps or makes a frozen-input change
- **THEN** integration refuses the candidate.

#### Scenario: Planner leaves an artifact
- **WHEN** a planner or reviewer command leaves an untracked non-ignored file in the candidate
- **THEN** the task ends with the changed-tree refusal and retained evidence.

#### Scenario: Accepted scope edited
- **WHEN** a source worker edits the live accepted specification, a companion or the br task
- **THEN** the task ends with `Accepted scope changed` or `Accepted companion changed`; the edit is outside Git delivery and is not reverted.

### Requirement: Frozen-input check receipts
A source turn that changes a frozen input SHALL be retained; its next check SHALL produce a failed check receipt naming the changed paths without running the command, and the existing check-driven repair phases SHALL consume it. Integration SHALL refuse a candidate whose frozen input is still changed, including on the `unverified-final-fix` route.

#### Scenario: Generation after a frozen edit
- **WHEN** a source turn changes a frozen input and the target declares a generation command
- **THEN** the generation command runs without refusing, and the following check reports the changed input.

### Requirement: Tree and authority refusals
Planning and review stages that change the tree, including through untracked non-ignored artifacts their commands leave, SHALL end the task with the tree refusal and retained evidence. A changed accepted specification, companion or br task SHALL remain an authority refusal.

#### Scenario: Reviewer leaves an artifact
- **WHEN** a reviewer command leaves an untracked non-ignored file in the candidate
- **THEN** the task ends with the changed-tree refusal and the artifact is retained.

### Requirement: Provider-native restrictions
Restrictions SHALL be selected through provider-native configuration with its actual supported semantics: Codex through its advertised ACP modes (`read-only`, `workspace-write`), whose sandbox and approval policies the pinned adapter sends on every turn; Claude through `sessionMeta` permission rules and `disallowedTools`, `configOptions.mode` and provider settings-file permission rules. Removed restriction fields SHALL fail host validation rather than be silently discarded.

#### Scenario: Codex read-only selection
- **WHEN** a Codex profile sets `configOptions.mode` to `read-only`
- **THEN** the session reads back `read-only` and each turn sends that mode's native sandbox policy unchanged.

#### Scenario: Caller disallows Bash
- **WHEN** a Claude profile's `sessionMeta` `claudeCode.options.disallowedTools` contains `Bash`
- **THEN** the session receives no host command tool and no `Bash` alias, and the caller's `disallowedTools` reaches the adapter unchanged; `Bash(...)` permission-rule patterns remain provider-owned.

#### Scenario: Removed field
- **WHEN** a host profile carries `network`, `candidateTools`, `webSearch` or `environmentKeys`
- **THEN** host validation refuses it and the documentation names the native replacement.

### Requirement: No host sandbox or translated exclusions
In sessions with the host command that replaces Bash, an enabled Claude settings-file `sandbox`, or `sandbox`/`env` in `sessionMeta` settings, SHALL be refused as unsupported: the host command cannot reproduce Claude's sandbox merge and SHALL NOT approximate it. The runtime SHALL NOT deny provider homes automatically, translate one provider-neutral exclusion list into provider rules, or claim cross-provider equivalence. Host-reader exclusions SHALL filter only that host reader.

#### Scenario: Settings-file sandbox
- **WHEN** Claude settings enable `sandbox` in a session that supplies the host command
- **THEN** the host command refuses with a typed unsupported error instead of running commands unsandboxed or approximating the sandbox.

## Evidence

- [Governed binding](../../../../../packages/pipeline/src/governed-acp.mjs): `governedProvider` validates pinned host selection.
- [ACP lifecycle](../../../../../packages/pipeline/src/agent-acp.mjs): `AcpSession` and `runAcpTurn` own negotiation, authentication, selection, output and cleanup.
- [Tool bridge](../../../../../packages/pipeline/src/agent-tool-bridge.mjs): `createAgentToolBridge` owns authenticated invocation-scoped effects.
- [Governed transport tests](../../../../../packages/pipeline/tests/governed-acp.test.mjs) and [ACP tests](../../../../../packages/pipeline/tests/authoring-acp.test.mjs) cover fixtures and refusal paths; they are not actual-provider compliance claims.

- [Candidate policy and ACP boundary](../../../../../packages/pipeline/src/candidate-acp.mjs).
- [Candidate file policy and scoped tools](../../../../../packages/pipeline/src/candidate-tools.mjs) and [worker capability tests](../../../../../packages/pipeline/tests/worker-capabilities.test.mjs).
- [Explicit provider dispatch](../../../../../packages/pipeline/src/provider-dispatch.mjs).

- [Pinned Codex ambient-policy generator](../../../../../packages/pipeline/scripts/patch-codex-acp.mjs) and [native profile assertions](../../../../../packages/pipeline/tests/authoring-acp-native-profile.test.mjs).
