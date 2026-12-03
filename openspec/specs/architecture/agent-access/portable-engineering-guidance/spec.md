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

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [ACP and native settings](../../../../../src/agent-acp.mjs)
- [Goal admission](../../../../../src/goal-workflow-host.ts)
- [Controlled ACP checks](../../../../../test/acp.test.mjs)
- [Host and provider selection checks](../../../../../test/host.test.mjs)
- [Engineering principles](../../../../../docs/engineering-principles.md)
- [Guidance loader](../../../../../src/engineering-guidance.mjs)
