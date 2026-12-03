# Effective settings

## Purpose

Keep configured policy distinct from observed provider settings and usable capabilities.

## Requirements

### Requirement: Native settings reach their owner
Explicit ACP configOptions, Claude sessionMeta and Codex codexConfig SHALL reach the selected adapter
with their native semantics. The runtime SHALL read back effective mode, model and effort; unsupported
selections SHALL be refused rather than silently substituted.

#### Scenario: Explicit native mode
- **WHEN** a profile selects a supported native ACP mode
- **THEN** the session readback records that mode before work proceeds.

### Requirement: Admission is distinct from observation
Offline configuration admission SHALL NOT authenticate, launch a provider, execute capability factories
or claim successful operations. Provider selection SHALL distinguish configured choices, observed
authentication and selectable settings from unverified inference availability or quota.

#### Scenario: Capability module configured
- **WHEN** offline admission validates a capability module's path and hash
- **THEN** it does not execute the factory or claim its tools and browser operations are ready.

#### Scenario: Ordered provider selection
- **WHEN** metadata discovery selects an admitted backend
- **THEN** the result retains earlier unavailable or unknown observations and states that inference availability is unknown.

### Requirement: Verification authority remains explicit
A declared preview or capability operation SHALL retain host authority and its configured effects.
Native restrictions SHALL NOT be presented as confining host-owned browser operations. Availability
and successful use SHALL remain separate facts.

#### Scenario: Preview declared with restrictions
- **WHEN** a caller declares a preview alongside explicit native restrictions
- **THEN** guidance distinguishes the provider's restrictions from the separately admitted host preview.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [ACP and native settings](../../../../../src/agent-acp.mjs)
- [Goal admission](../../../../../src/goal-workflow-host.ts)
- [Controlled ACP checks](../../../../../test/acp.test.mjs)
- [Host and provider selection checks](../../../../../test/host.test.mjs)
