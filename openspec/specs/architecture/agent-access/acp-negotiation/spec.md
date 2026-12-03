# ACP negotiation

## Purpose

Current architecture contract for acp negotiation in agent-access. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: ACP negotiation

The system SHALL require stable ACP v1 and advertised support for requested image prompts, MCP transport and saved-session loading.

#### Scenario: Capability unavailable

- **WHEN** the adapter does not advertise a capability required by the request
- **THEN** the invocation returns unsupported without inventing support.

## Evidence

- [Governed binding](../../../../../packages/pipeline/src/governed-acp.mjs): `governedProvider` validates pinned host selection.
- [ACP lifecycle](../../../../../packages/pipeline/src/agent-acp.mjs): `AcpSession` and `runAcpTurn` own negotiation, authentication, selection, output and cleanup.
- [Tool bridge](../../../../../packages/pipeline/src/agent-tool-bridge.mjs): `createAgentToolBridge` owns authenticated invocation-scoped effects.
- [Governed transport tests](../../../../../packages/pipeline/tests/governed-acp.test.mjs) and [ACP tests](../../../../../packages/pipeline/tests/authoring-acp.test.mjs) cover fixtures and refusal paths; they are not actual-provider compliance claims.

- [Candidate policy and ACP boundary](../../../../../packages/pipeline/src/candidate-acp.mjs).
- [Explicit provider dispatch](../../../../../packages/pipeline/src/provider-dispatch.mjs).

- [Pinned Codex ambient-policy generator](../../../../../packages/pipeline/scripts/patch-codex-acp.mjs) and [native profile assertions](../../../../../packages/pipeline/tests/authoring-acp-native-profile.test.mjs).
