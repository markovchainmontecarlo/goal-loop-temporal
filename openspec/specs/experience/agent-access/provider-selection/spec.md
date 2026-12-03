# Provider Selection

## Purpose

Allow callers to select an available admitted provider and authentication route before Goal execution while preserving billing and execution identity.

## Requirements

### Requirement: Explicit or ordered Goal provider selection
The caller SHALL select an exact admitted backend or explicitly authorize an ordered list of admitted backend and authentication options for a fresh Goal run. Automatic selection SHALL resolve only from that list before execution and bind the resolved selection to the run.

#### Scenario: Preferred option unavailable
- **WHEN** an ordered selection's preferred option is unavailable and a later authorized option is available
- **THEN** the caller sees the resolved provider, model, effort and authentication route before execution and the run uses that selection.

#### Scenario: No permitted option
- **WHEN** no authorized option is available
- **THEN** selection reports the unavailable reasons without launching work or selecting another provider or billing route.

#### Scenario: Recovery
- **WHEN** an existing execution is resumed or replayed
- **THEN** it retains its resolved identity and does not rerun selection or silently switch provider, model, account or billing route.

#### Scenario: Metadata does not establish inference availability
- **WHEN** selection relies on metadata-only discovery
- **THEN** it reports unknown entitlement or quota as unknown and does not represent discovery as a successful inference.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [ACP and native settings](../../../../../src/agent-acp.mjs)
- [Goal admission](../../../../../src/goal-workflow-host.ts)
- [Controlled ACP checks](../../../../../test/acp.test.mjs)
- [Host and provider selection checks](../../../../../test/host.test.mjs)
