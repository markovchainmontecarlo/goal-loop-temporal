# Portable engineering guidance

## Purpose
Supply maintained agent assignments with the repository's portable engineering guidance without relying on a personal instruction installation.

## Requirements

### Requirement: Complete instructions accompany model-backed assignments
Maintained model-backed business assignments SHALL include the complete packaged engineering-principles.md text and direct the agent to read and apply it within its existing scope and grants. Instruction delivery SHALL NOT be represented as proof of compliance or grant additional tools or effects.

#### Scenario: Maintained assignment
- **WHEN** a maintained host or delegation example submits a business assignment to an agent
- **THEN** the assignment includes the complete packaged guidance and directs the agent to apply it.

#### Scenario: Continuing or reconstructed assignment
- **WHEN** a maintained role receives a subsequent business assignment in a fresh, continuing or reconstructed session
- **THEN** that assignment includes the packaged guidance without relying on remembered reading.

#### Scenario: Portable installation
- **WHEN** a consumer uses the installed package without the developer's global AGENTS.md
- **THEN** the packaged guidance remains available without adding tools or effects.

#### Scenario: Deterministic preparation
- **WHEN** preparation binds an acknowledged task graph without a model turn
- **THEN** this instruction-delivery contract does not require introducing an agent or another assessment stage.

## Evidence

Source and check definitions; execution results remain separate.

- [Packaged guidance](../../../../../packages/pipeline/docs/engineering-principles.md) and [shared document reader](../../../../../packages/pipeline/src/engineering-guidance.mjs).
- [Authoring](../../../../../packages/pipeline/src/authoring-provider.mjs), [continuing authoring](../../../../../packages/pipeline/src/authoring-conversations.mjs) and [candidate ACP](../../../../../packages/pipeline/src/candidate-acp.mjs).
- [Conformance](../../../../../packages/pipeline/src/conformance-provider.mjs), [Goal host](../../../../../packages/pipeline/src/goal-workflow-host.ts), [Goal prompts](../../../../../packages/pipeline/src/goal-workflow-prompts.mjs) and [Supervisor ACP](../../../../../packages/pipeline/src/supervisor-acp.mjs).
- [Foreground delegation example](../../../../../packages/pipeline/examples/acp-delegation.mjs).
- [Authoring tests](../../../../../packages/pipeline/tests/authoring.test.mjs), [continuity tests](../../../../../packages/pipeline/tests/authoring-conversations.test.mjs), [candidate tests](../../../../../packages/pipeline/tests/candidate-boundary.test.mjs), [conformance tests](../../../../../packages/pipeline/tests/conformance.test.mjs) and [Supervisor ACP tests](../../../../../packages/pipeline/tests/supervisor-acp.test.mjs).
- [Deterministic preparation](../../../../../packages/pipeline/tools/prepare-temporal-handoff.mjs) and its [counterexamples](../../../../../packages/pipeline/tests/preparation.test.mjs).
