# Granted source and command effects

## Purpose

Current architecture contract for granted source and command effects in execution-supervision. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Granted source and command effects
Supervisor host operations `edit_source` and `run_command` SHALL require exact accepted grants, settled native owners and original task ownership. Those effects SHALL execute under writer exclusion and preserve frozen checks and protected generated resources. A retained or acknowledged second finalfix SHALL NOT prevent separately retained recovery source. Original write receipts and classifications SHALL remain unchanged; recovered source SHALL use its own reviewed attempt and receipts.

#### Scenario: Active writer
- **WHEN** an enrolled execution still owns the candidate's work
- **THEN** supervisor `edit_source` repair is refused.

#### Scenario: Old second finalfix
- **WHEN** the candidate's original assignment has retained its second finalfix
- **THEN** granted repair can retain a distinct recovery baseline for a fresh reviewed attempt without extending the old sequence or reusing its verification.

### Requirement: Native Supervisor effects
A full-access Supervisor session's native edits and commands SHALL be the Supervisor's responsibility to perform only after owner settlement; they are not enforced and run without the candidate writer lock. A native effect SHALL be detected afterwards through the turn's `native-turn` operation record and owner observation, not prevented.

#### Scenario: Native edit before settlement
- **WHEN** a full-access Supervisor edits a candidate natively before its owner settles
- **THEN** the edit is not prevented; the turn's `native-turn` record and owner observation expose it before any repetition.

## Evidence

Source inspection establishes the behaviors above; linked test definitions are evidence of intended counterexamples, not a claim that they ran during baseline authoring.

| Requirement group | Implementation | Test definitions |
| --- | --- | --- |
| Enrollment, admission, activation, operations, context and lifecycle | [SupervisorReceiver, history projection, native verification and public launcher](../../../../../packages/pipeline/src/supervisor.ts), [receiver process](../../../../../packages/pipeline/src/supervisor-process.mjs), [policy validation](../../../../../packages/pipeline/tools/supervision-policy.mjs) | [admission](../../../../../packages/pipeline/tests/supervisor.test.mjs), [durability](../../../../../packages/pipeline/tests/supervisor-durability.test.mjs), [context](../../../../../packages/pipeline/tests/supervisor-context.test.mjs), [settlement](../../../../../packages/pipeline/tests/supervisor-settlement.test.mjs) |
| Source, commands and terminal authority | [writer boundary](../../../../../packages/pipeline/src/supervisor-writer.mjs), [source effect](../../../../../packages/pipeline/src/supervisor-source.mjs), [command effect](../../../../../packages/pipeline/src/supervisor-command.mjs), [stop authority](../../../../../packages/pipeline/tools/supervisor-stop-authority.mjs) | [review fixes](../../../../../packages/pipeline/tests/supervisor-review-fixes.test.mjs), [final repair](../../../../../packages/pipeline/tests/supervisor-final-repair.test.mjs), [retry](../../../../../packages/pipeline/tests/retry.test.mjs) |
| Preparation and hosted responsibilities | [derived preparation](../../../../../packages/pipeline/tools/prepare-supervised-attempt.mjs), [hosted operations](../../../../../packages/pipeline/tools/supervisor-hosted.mjs), [retained publication](../../../../../packages/pipeline/tools/retained-hosted.mjs) | [retained delivery](../../../../../packages/pipeline/tests/retained-delivery.test.mjs), [hosted delivery](../../../../../packages/pipeline/tests/hosted-delivery.test.mjs), [persisted native suite](../../../../../packages/pipeline/tests/temporal-native.test.mjs) |

- [Supervisor ACP binding](../../../../../packages/pipeline/src/supervisor-acp.mjs).
- [Supervisor fixed role and tools](../../../../../packages/pipeline/src/supervisor-agent.mjs).
