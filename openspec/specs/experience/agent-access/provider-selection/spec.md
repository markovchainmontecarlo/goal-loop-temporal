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

#### Scenario: Alternating sequence
- **WHEN** alternating execution uses its separately selected direct and development configurations
- **THEN** each phase retains its admitted exact backend and does not silently reselect a provider at phase boundaries.

## Evidence

- [Goal admission and selection](../../../../../packages/pipeline/src/goal-workflow-host.ts).
- [CLI selection and probe](../../../../../packages/pipeline/tools/agent-workflow.mjs).
- [Settings and selection tests](../../../../../packages/pipeline/tests/settings-inspection.test.mjs).
