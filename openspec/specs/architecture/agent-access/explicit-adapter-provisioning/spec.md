# Explicit adapter provisioning

## Purpose

Current architecture contract for explicit adapter provisioning in agent-access. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Explicit adapter provisioning

The system SHALL resolve built-in Claude and Codex adapters against their qualified pinned native versions, require an explicitly selected existing runtime home for Codex, and require trusted scoped-tools configuration for custom executables.

#### Scenario: Codex runtime home omitted

- **WHEN** a built-in Codex profile has no explicit existing runtime home
- **THEN** adapter resolution refuses the invocation instead of provisioning or guessing an account home.

### Requirement: Scoped account transport
The pinned Codex profile SHALL use native HTTP Responses transport with existing explicitly selected OpenAI account or supported API authentication, preserving native saved-session continuity where verifiable identity supports it. Its fixed provider definition SHALL NOT merge ambient provider routing, headers or credentials.

#### Scenario: Ambient account transport configuration

- **WHEN** a runtime home or project configuration defines the fixed account-provider alias
- **THEN** session creation refuses before inference rather than merging that configuration into the admitted account transport.

#### Scenario: Explicit API transport

- **WHEN** a caller selects an admitted supported Codex API authentication route
- **THEN** it uses the selected API credentials and fixed provider routing without silently switching to account billing.

#### Scenario: Native goals in a full-access session

- **WHEN** a full-access Codex session starts
- **THEN** the adapter's upstream native goal publication runs; on the repository-read route it is suppressed.

### Requirement: Native in-session features
Native in-session features, including native goals and subagents, SHALL be available by default; the explicit repository-read route suppresses them. Their availability SHALL NOT be presented as proof that their lifetimes settle with the session.

#### Scenario: Repository-read session
- **WHEN** a Codex session selects the explicit repository-read route
- **THEN** native goals, subagents and the other ambient features are suppressed for that session only.

### Requirement: Provider SDK ownership
The ACP session owner SHALL own provider negotiation, authentication, native configuration and session
lifetime. Hosts SHALL use that owner rather than create a parallel provider lifecycle.

#### Scenario: Start a role turn
- **WHEN** the Goal host dispatches an admitted role
- **THEN** the existing ACP owner negotiates and settles that session through its configured adapter.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [ACP and native settings](../../../../../src/agent-acp.mjs)
- [Goal admission](../../../../../src/goal-workflow-host.ts)
- [Controlled ACP checks](../../../../../test/acp.test.mjs)
- [Host and provider selection checks](../../../../../test/host.test.mjs)
