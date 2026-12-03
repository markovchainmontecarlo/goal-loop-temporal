# Scoped tool permissions

## Purpose

Current architecture contract for scoped tool permissions in agent-access. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Scoped tool permissions
The system SHALL preserve MCP effect boundaries for host-supplied tools. Explicitly restricted native modes SHALL deny requests outside their selected restriction and refuse escalation. Full-access sessions SHALL NOT be confined by host-derived native rules; accepted verification and generated resources SHALL be protected by runtime hash verification, not native write denial.

#### Scenario: Unexpected permission request

- **WHEN** an agent in an explicitly restricted native mode or on a host-tool route requests an effect outside that restriction or its admitted MCP grant
- **THEN** the request is denied.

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

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [ACP and native settings](../../../../../src/agent-acp.mjs)
- [Goal admission](../../../../../src/goal-workflow-host.ts)
- [Controlled ACP checks](../../../../../test/acp.test.mjs)
- [Host and provider selection checks](../../../../../test/host.test.mjs)
