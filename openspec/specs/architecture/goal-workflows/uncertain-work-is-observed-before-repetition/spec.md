# Uncertain work is observed before repetition

## Purpose

Possibly effectful work is observed before it is repeated.

## Requirements

### Requirement: Uncertain work is observed before repetition
Effectful work SHALL have one Activity attempt. Lost work SHALL pass its attempt identity and incomplete reason to assessment. Retain uncertain effects until a fresh assessment observes settlement. Observe settlement before repeating the action, doing conflicting work or claiming achievement. Continue independent authorized work and use available work rounds to investigate or repair. If the run exhausts its allowance, report any unsettled effects.

#### Scenario: Work disappears after an effect intent
- **WHEN** a working process fails before establishing an action outcome
- **THEN** the next assessment observes retained evidence before any subsequent work can repeat the action.

#### Scenario: Allowance consumed with an unresolved effect
- **WHEN** the final assessment ends while an effect remains uncertain
- **THEN** the result is `exhausted` and names the unsettled effect.

#### Scenario: Planning assessment limited before acknowledgment
- **WHEN** a planning assessment is interrupted by a positively identified provider limit
- **THEN** the same logical assessment slot SHALL retain its attempt evidence and uncertainty, wait natively and use existing observation-only admission before any planning effects or achievement; waiting SHALL NOT consume a work round or assessment attempt.

### Requirement: Pre-dispatch refusals add no uncertain effect
A turn refused before its prompt was dispatched performed no agent work and SHALL add no uncertain effect; effects already carried stay unsettled.

#### Scenario: Refusal before effect-capable dispatch
- **WHEN** the host positively establishes a refusal before an effect-capable prompt or action was dispatched (no `session/prompt` was sent)
- **THEN** the result is marked a pre-dispatch refusal and adds no `native-turn` or `canonical-planning` item; a provider-limited pending phase MAY wait and retry in the same slot; a completed limited prompt, process exit or missing tool events SHALL NOT supply that proof, and dispatched invocations retain conservative uncertainty.

### Requirement: Conservative native interruption
Every interrupted effect-capable native turn, including work, assessment and targetless goals, SHALL conservatively retain one `native-turn` uncertainty item for its target, or its goal workspace when no target is admitted, even when no final tool event exists. A process exit or missing events SHALL NOT establish settlement. Full provider tools can act beyond any target, so the item covers effects outside committed source.

#### Scenario: Plain directory work disappears
- **WHEN** native work on a non-Git target is not acknowledged
- **THEN** fresh assessment must observe the admitted scope settled before repeating or conflicting with the uncertain action, or declaring achievement.

#### Scenario: Interrupted assessment
- **WHEN** an assessment turn ends without an acknowledged result
- **THEN** it retains one `native-turn` item, and the next assessment investigates it before repeating the action or declaring achievement.

### Requirement: Interrupted checkout work becomes committed source
Interrupted work on a Git checkout target SHALL NOT be retained as uncommitted or parked source: once its writers settle, its files SHALL be committed at the next runtime boundary, labelled interrupted, and the next agent SHALL continue from them. The turn's `native-turn` item SHALL direct fresh assessment to effects beyond that committed source; assessment investigates those effects and carries unresolved items into the next work phase.

#### Scenario: Checkout work disappears without a final event
- **WHEN** a direct work round on a Git checkout is not acknowledged, including a lost final tool notification
- **THEN** its settled files are committed labelled interrupted, fresh assessment observes the turn's effects beyond that committed source, and the next work round continues from the committed files with any unresolved effects retained.

#### Scenario: External effect interrupted
- **WHEN** an interrupted work round recorded an external action intent without a result
- **THEN** fresh assessment must observe that effect settled before repeating it or claiming achievement.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
