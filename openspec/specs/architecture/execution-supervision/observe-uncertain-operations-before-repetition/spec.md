# Observe uncertain operations before repetition

## Purpose

Current architecture contract for observe uncertain operations before repetition in execution-supervision. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Observe uncertain operations before repetition
The receiver SHALL persist an operation as intended before performing its effect and acknowledge it only after return. An unacknowledged dispatched operation SHALL prevent conflicting effects until native readback establishes its outcome. Known pre-dispatch rejection SHALL remain ordinary feedback, not an uncertain dispatched effect. Observation and reconciliation SHALL remain available.

#### Scenario: Effect acknowledgment is lost
- **WHEN** an effect fails or the receiver stops after intention is persisted but before acknowledgment
- **THEN** reattachment attempts supported readback and retains unknown outcomes instead of blindly repeating the effect.

#### Scenario: Unacknowledged Supervisor turn
- **WHEN** a Supervisor turn ends without an accepted report
- **THEN** its `native-turn` operation stays intended, and the next Supervisor's host effects are refused until it reads fresh native facts through `inspect`; its accepted report then acknowledges the earlier record.

### Requirement: Supervisor native-turn records
Each full-access Supervisor turn SHALL be recorded as one conservative intended `native-turn` operation when dispatched and acknowledged only when its report is accepted. For a prior `native-turn` record, the current turn reading fresh native facts through `inspect` SHALL be its readback; such a record SHALL NOT block starting that turn.

#### Scenario: Leftover native turn
- **WHEN** an earlier Supervisor turn ended without an accepted report
- **THEN** the next turn starts, host effects stay refused until it calls `inspect`, and its accepted report acknowledges the earlier record.

## Evidence

Source inspection establishes the behaviors above; linked test definitions are evidence of intended counterexamples, not a claim that they ran during baseline authoring.

| Requirement group | Implementation | Test definitions |
| --- | --- | --- |
| Enrollment, admission, activation, operations, context and lifecycle | [SupervisorReceiver, history projection, native verification and public launcher](../../../../../packages/pipeline/src/supervisor.ts), [receiver process](../../../../../packages/pipeline/src/supervisor-process.mjs), [policy validation](../../../../../packages/pipeline/tools/supervision-policy.mjs) | [admission](../../../../../packages/pipeline/tests/supervisor.test.mjs), [durability](../../../../../packages/pipeline/tests/supervisor-durability.test.mjs), [context](../../../../../packages/pipeline/tests/supervisor-context.test.mjs), [settlement](../../../../../packages/pipeline/tests/supervisor-settlement.test.mjs) |
| Source, commands and terminal authority | [writer boundary](../../../../../packages/pipeline/src/supervisor-writer.mjs), [source effect](../../../../../packages/pipeline/src/supervisor-source.mjs), [command effect](../../../../../packages/pipeline/src/supervisor-command.mjs), [stop authority](../../../../../packages/pipeline/tools/supervisor-stop-authority.mjs) | [review fixes](../../../../../packages/pipeline/tests/supervisor-review-fixes.test.mjs), [final repair](../../../../../packages/pipeline/tests/supervisor-final-repair.test.mjs), [retry](../../../../../packages/pipeline/tests/retry.test.mjs) |
| Preparation and hosted responsibilities | [derived preparation](../../../../../packages/pipeline/tools/prepare-supervised-attempt.mjs), [hosted operations](../../../../../packages/pipeline/tools/supervisor-hosted.mjs), [retained publication](../../../../../packages/pipeline/tools/retained-hosted.mjs) | [retained delivery](../../../../../packages/pipeline/tests/retained-delivery.test.mjs), [hosted delivery](../../../../../packages/pipeline/tests/hosted-delivery.test.mjs), [persisted native suite](../../../../../packages/pipeline/tests/temporal-native.test.mjs) |

- [Supervisor ACP binding](../../../../../packages/pipeline/src/supervisor-acp.mjs).
- [Supervisor fixed role and tools](../../../../../packages/pipeline/src/supervisor-agent.mjs).
