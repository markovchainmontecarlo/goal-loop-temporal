# Honest provider metadata

## Purpose

Current experience contract for honest provider metadata in agent-access. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Honest provider metadata

The system SHALL report requested and effective configuration and available authentication metadata without claiming unavailable serving-model or billing evidence.

#### Scenario: Metadata inspected

- **WHEN** an ACP invocation produces metadata
- **THEN** serving-model and billing values remain unavailable where the adapter cannot establish them.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [ACP and native settings](../../../../../src/agent-acp.mjs)
- [Goal admission](../../../../../src/goal-workflow-host.ts)
- [Controlled ACP checks](../../../../../test/acp.test.mjs)
- [Host and provider selection checks](../../../../../test/host.test.mjs)
