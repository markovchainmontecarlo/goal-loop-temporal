# Confirmed goal admission

## Purpose

Current architecture contract for confirmed goal admission in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Confirmed goal admission
The system SHALL admit only exact goal bytes bound by the supplied SHA-256, with nonempty Intent, In scope, Out of scope and Achievement evidence sections and no unconfirmed proposal marker. Resource identity, capability-module hash and exact ACP agent/model/effort SHALL match admitted host configuration.

#### Scenario: Draft or incompatible input
- **WHEN** goal bytes differ from the confirmed hash, remain proposed, or select an unadmitted resource or backend
- **THEN** admission refuses before provider dispatch.

### Requirement: Runtime outside its target
Host admission SHALL refuse a target that contains the loaded Goal runtime package as its own source, because each turn starts its provider from that package and building it replaces those files. A runtime installed under the target's `node_modules` SHALL stay admitted.

#### Scenario: Run on the runtime's own repository
- **WHEN** a Goal host names the checkout from which the running runtime is loaded
- **THEN** validation, the offline check and Worker Activity creation refuse it before any assessment.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
