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

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [ACP and native settings](../../../../../src/agent-acp.mjs)
- [Goal admission](../../../../../src/goal-workflow-host.ts)
- [Controlled ACP checks](../../../../../test/acp.test.mjs)
- [Host and provider selection checks](../../../../../test/host.test.mjs)
