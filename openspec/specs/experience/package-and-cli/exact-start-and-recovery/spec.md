# Exact start and recovery

## Purpose

Current experience contract for exact start and recovery in package-and-cli. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Exact start and recovery
Start SHALL validate the checked project and save a new exact execution reference without overwriting an existing reference. Recovery SHALL search matching native identity and input without starting another execution. Subsequent controls SHALL require exact workflow, run, address and namespace fields.

#### Scenario: Existing execution reference
- **WHEN** start would overwrite an existing execution output file
- **THEN** the CLI refuses and directs the caller to reconnect.

#### Scenario: Matching execution recovered
- **WHEN** recover finds an execution with matching authored identity and accepted input
- **THEN** it can save that reference without issuing a start.

## Evidence

These requirements are derived from current source and test definitions; no native or provider execution is implied by their inclusion.

- [Package manifest and build scripts](../../../../../packages/pipeline/package.json), [public preparation entry](../../../../../packages/pipeline/index.mjs), [adapter generator](../../../../../packages/pipeline/scripts/patch-codex-acp.mjs).
- [Resource queue](../../../../../packages/pipeline/src/queue.ts), [runtime probe](../../../../../packages/pipeline/src/runtime-capability.ts), [development Worker](../../../../../packages/pipeline/src/worker.ts), [authored CLI](../../../../../packages/pipeline/tools/agent-workflow.mjs).
- [CLI tests](../../../../../packages/pipeline/tests/authoring-command.test.mjs), [runtime prerequisites](../../../../../packages/pipeline/tests/runtime-setup.test.mjs), [client checks](../../../../../packages/pipeline/tests/client.test.mjs), [strict installed types](../../../../../packages/pipeline/tests/package-types.test.mjs), [installed qualification](../../../../../packages/pipeline/tests/installed-package.test.mjs), [resource closure](../../../../../packages/pipeline/tests/package-resources.mjs).
