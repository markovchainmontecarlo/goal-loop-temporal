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
Within the package runtime and tools (`src/`, `tools/`, `index.mjs`), provider SDK packages (`@agentclientprotocol/*`, `@anthropic-ai/*`, `@openai/codex`, `ai`, `@ai-sdk/*`) SHALL be imported only by the ACP session owner (`src/agent-acp.mjs`), the direct authoring provider (`src/authoring-provider.mjs`) and the host command owner (`src/host-process.mjs`). Examples and test fixtures are outside this requirement.

#### Scenario: Violating import

- **WHEN** another runtime module imports a provider SDK package, including a bare `ai` import, a type-only import or a dynamic import
- **THEN** `npm run check:architecture --prefix packages/pipeline` fails with rule `provider-sdk-owners`.

### Requirement: Provider SDK ownership enforcement
Dependency-cruiser rule `provider-sdk-owners` (R1) in `packages/pipeline/.dependency-cruiser.cjs` SHALL enforce provider SDK ownership.

#### Scenario: Rule present
- **WHEN** the package architecture check runs
- **THEN** rule `provider-sdk-owners` evaluates every module under `src/`, `tools/` and `index.mjs`.

## Evidence

- [Governed binding](../../../../../packages/pipeline/src/governed-acp.mjs): `governedProvider` validates pinned host selection.
- [ACP lifecycle](../../../../../packages/pipeline/src/agent-acp.mjs): `AcpSession` and `runAcpTurn` own negotiation, authentication, selection, output and cleanup.
- [Tool bridge](../../../../../packages/pipeline/src/agent-tool-bridge.mjs): `createAgentToolBridge` owns authenticated invocation-scoped effects.
- [Governed transport tests](../../../../../packages/pipeline/tests/governed-acp.test.mjs) and [ACP tests](../../../../../packages/pipeline/tests/authoring-acp.test.mjs) cover fixtures and refusal paths; they are not actual-provider compliance claims.

- [Candidate policy and ACP boundary](../../../../../packages/pipeline/src/candidate-acp.mjs).
- [Explicit provider dispatch](../../../../../packages/pipeline/src/provider-dispatch.mjs).

- [Pinned Codex ambient-policy generator](../../../../../packages/pipeline/scripts/patch-codex-acp.mjs) and [native profile assertions](../../../../../packages/pipeline/tests/authoring-acp-native-profile.test.mjs).
