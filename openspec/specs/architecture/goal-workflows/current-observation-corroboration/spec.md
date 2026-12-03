# Current observation corroboration

## Purpose

Current architecture contract for current observation corroboration in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Current observation corroboration
The host SHALL validate report shape, exact uncertain-effect identities, scope and decision consistency. Achievement and effect settlement SHALL cite nonempty concrete current evidence references and SHALL require a fresh non-context observation in the assessment attempt. Native Goal SHALL derive presence from current-turn provider events and domain records, excluding replay, bare starts and context saves.

#### Scenario: Completion without current observation
- **WHEN** an assessor returns achieved or settles an effect using plausible references but only remembered evidence, tool starts or context saves exist
- **THEN** the host rejects the report as invalid output.

#### Scenario: Native current observation
- **WHEN** the current native assessment completes an image read or command observation and cites concrete supporting evidence
- **THEN** the host checks evidence presence and report consistency without requiring a wrapper-issued observation ID; semantic support remains the assessor's responsibility.

### Requirement: Evidence meaning and reference ownership
Scoped domain citations SHALL identify actual current-turn observation IDs. Native references SHALL NOT require synthesized per-tool IDs or a separate receipt index. The assessor SHALL judge whether cited evidence supports each claim; presence corroboration does not establish meaning or sufficiency.

#### Scenario: Reference sufficiency
- **WHEN** current evidence exists but does not substantiate the claimed result
- **THEN** the assessor must report the gap instead of treating the host presence check as proof.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
