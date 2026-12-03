# Available backend routes

## Purpose

Define the provider routes admitted for Goal Loop.

## Requirements

### Requirement: Available backend routes
Goal selections SHALL use ACP. Git-target runs SHALL require a built-in Claude or Codex profile.
Targetless runs MAY use an explicitly admitted custom ACP profile with the existing scoped host tools.
The runtime SHALL preserve the exact admitted agent, model, effort and authentication route.

#### Scenario: Unsupported target profile
- **WHEN** a target run selects a custom executable ACP profile or a non-ACP backend
- **THEN** admission refuses it before provider dispatch.

#### Scenario: Targetless custom profile
- **WHEN** a targetless run selects an admitted custom ACP profile and pinned capability module
- **THEN** admission retains that profile without substituting a built-in provider.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [ACP and native settings](../../../../../src/agent-acp.mjs)
- [Goal admission](../../../../../src/goal-workflow-host.ts)
- [Controlled ACP checks](../../../../../test/acp.test.mjs)
- [Host and provider selection checks](../../../../../test/host.test.mjs)
