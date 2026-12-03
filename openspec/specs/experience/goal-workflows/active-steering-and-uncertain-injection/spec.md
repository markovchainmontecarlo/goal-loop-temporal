# Active steering and uncertain injection

## Purpose

Current experience contract for active steering and uncertain injection in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Active steering and uncertain injection

Live steering SHALL require an active prompt and a compatible admitted adapter. Idle or closed prompts SHALL fall back to next-turn; unsupported routes SHALL report unsupported. An uncertain injection response SHALL be recorded and not blindly repeated. An explicit promptRequired response MAY be retried only while the prompt remains active because it establishes no injection. Delivery SHALL NOT establish application or grant effects.

#### Scenario: Supported active prompt

- **WHEN** the admitted adapter supports active-prompt steering and acknowledges injection
- **THEN** delivery records injected while correction application remains separately unverified.

#### Scenario: Idle or closed prompt

- **WHEN** the prompt has settled or the session is report-only
- **THEN** steering does not start a detached turn and reports next-turn.

#### Scenario: Unsupported adapter

- **WHEN** the selected adapter has no admitted active-prompt steering support
- **THEN** delivery reports unsupported without inventing injection support; current built-in Codex and custom profiles use this outcome.

#### Scenario: Lost injection response

- **WHEN** a steering request may have reached the session but its response is lost
- **THEN** delivery records uncertain and does not repeat that uncertain injection; later fresh turns still receive the durable message.

#### Scenario: Prompt registration race

- **WHEN** a compatible adapter explicitly returns promptRequired while the prompt is still in flight
- **THEN** the adapter may retry while that same prompt remains active, but not after settlement.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
