# Distinct message delivery facts

## Purpose

Current experience contract for distinct message delivery facts in goal-execution-controls. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Distinct message delivery facts
Message inspection SHALL derive acceptance from native completed Updates, inclusion from retained turn requests and injection from host delivery records. It SHALL distinguish injected, uncertain, next-turn and undelivered outcomes; a closed chain with no inclusion SHALL report undelivered. Missing evidence-root configuration SHALL report unavailable.

#### Scenario: Message accepted immediately before closure
- **WHEN** native history accepts a message but no later turn includes it before chain closure
- **THEN** inspection reports accepted and undelivered rather than claiming the agent received it.

#### Scenario: Producer and inspection boundaries

- **WHEN** inspection reads live delivery records
- **THEN** it interprets the outcomes defined by the [goal message producer contract](../../../architecture/goal-workflows/host-owned-live-message-forwarding/spec.md#requirement-host-owned-live-message-forwarding), without inferring globally exactly-once injection or application of a correction.

### Requirement: Work warning delivery facts
Inspection SHALL report each work warning row as a fact of the one turn that armed it (run, Activity, attempt, role, `afterMs`, `dueAt`, `sentAt`, outcome), separately from message acceptance, inclusion and injection. Warning rows SHALL NOT change message facts.

#### Scenario: Warning sent but unacknowledged
- **WHEN** a warning was sent and its reply was lost at turn settlement
- **THEN** inspection reports `uncertain` for that turn, not injection or absence.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Execution identity and controls](../../../../../src/goal-execution.ts)
- [CLI](../../../../../src/cli.ts)
- [Native control checks](../../../../../test/cli.test.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
