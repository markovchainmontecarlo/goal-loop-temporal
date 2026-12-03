# Available backend routes

## Purpose

Current product contract for available backend routes in agent-authoring. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Available backend routes

The system SHALL support configured Claude Code harness, OpenAI direct-model and ACP routes without substituting an unadmitted backend.

#### Scenario: Unsupported provider

- **WHEN** host configuration names another harness runtime or direct-model provider
- **THEN** host validation refuses the configuration.

## Evidence

- [Workflow API](../../../../../packages/pipeline/src/authoring.ts): `createAgentRunner` implements composition, limits, schema validation and uncertainty.
- [Host admission](../../../../../packages/pipeline/src/authoring-host.ts): `validateAgentHost` and `createAgentActivities` bind grants and native evidence.
- [Provider routes](../../../../../packages/pipeline/src/authoring-provider.mjs): `runAuthoringProvider` implements fixed adapters and scoped tools.
- [Source observations](../../../../../packages/pipeline/src/authoring-sources.mjs): `createSourceTools` enforces boundaries and proportional evidence.
- [Source and adapter tests](../../../../../packages/pipeline/tests/authoring.test.mjs) and [routing tests](../../../../../packages/pipeline/tests/authoring-routing.test.mjs) exercise these contracts; inspection does not assert current execution results.

- [Attempt artifact inspection](../../../../../packages/pipeline/src/authoring-artifacts.mjs).
- [Authoring schema and backend controls](../../../../../packages/pipeline/src/authoring-contract.ts).
- [Owned provider process execution](../../../../../packages/pipeline/src/authoring-process.ts).
- [Scoped source server](../../../../../packages/pipeline/src/authoring-source-server.mjs).
