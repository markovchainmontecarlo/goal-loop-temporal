# Provider usage recovery

## Purpose

Preserve accepted agent work across recognized provider rate limits and exhausted usage without spending additional logical work allowance or changing the selected account.

## Requirements

### Requirement: Recognized provider limits suspend dependent work
Goal turns SHALL automatically wait on positively identified rate-limit or usage-exhaustion refusals. Waiting SHALL retain acknowledged progress in the same native execution and SHALL NOT consume additional work rounds or assessment attempts.

#### Scenario: Opus subscription exhausted
- **WHEN** a selected Claude account reports exhausted usage during a supported operation
- **THEN** dependent work waits and can continue when that selected provider becomes available without an additional logical allowance charge for each availability refusal.

#### Scenario: Codex API quota exhausted
- **WHEN** Codex reports exhausted quota without a reset timestamp
- **THEN** the execution checks again after the fallback interval, preserving any funding or account-action explanation without assuming an automatic reset.

### Requirement: Reset-aware availability timing
Provider recovery SHALL use a trustworthy future reset or retry-after hint when supplied. Without a usable future hint, the next check SHALL occur after 15 minutes. Repeated recognized limits SHALL schedule further waits without an implicit retry-count cap; cancellation and explicit native retry/total scheduling limits SHALL remain controlling.

#### Scenario: Known reset
- **WHEN** provider evidence identifies an applicable future reset
- **THEN** the next availability attempt is scheduled for that time rather than polling inference before it.

#### Scenario: Absent or stale hint
- **WHEN** no supported hint exists or its advertised time has already passed
- **THEN** the execution waits 15 minutes before checking again and does not enter a tight loop.

### Requirement: Recovery preserves provider authority
Recovery attempts and resumed work SHALL retain the exact admitted backend, model, effort and authentication route. They SHALL NOT log in, purchase credits, enable overage, substitute accounts or select another provider. Existing authentication-identity and fresh-session restrictions SHALL remain applicable.

#### Scenario: Account lacks credits
- **WHEN** a quota refusal says account action is required
- **THEN** the wait reports that reason and can observe externally restored availability without performing that account action.

### Requirement: Ordinary failures retain their policy
Only evidenced provider rate limits and usage exhaustion SHALL select availability recovery. Authentication refusal, unsupported selection, malformed output, context exhaustion, application failures and unclassified provider errors SHALL retain their existing outcomes and budgets. A model-authored statement that usage is exhausted SHALL NOT itself establish the classification.

#### Scenario: Malformed JSON
- **WHEN** a model returns an invalid report without provider-limit evidence
- **THEN** existing report correction or incomplete handling applies rather than an unlimited usage wait.

#### Scenario: Authentication revoked while waiting
- **WHEN** the availability check observes a definitive authentication failure
- **THEN** it returns that failure to the existing route without claiming readiness or selecting another account.

### Requirement: Availability does not settle business effects
Restored inference availability SHALL NOT prove that an interrupted business operation completed or that repeating it is safe. Existing route-owned observation, writer settlement, goal authority and effect constraints SHALL govern continuation. This feature SHALL NOT promise exact continuation of an unacknowledged model conversation.

#### Scenario: Limit after an action
- **WHEN** a provider limit follows a possibly effectful operation
- **THEN** retained uncertainty reaches the existing recovery owner before further business effects; a successful availability check does not authorize replay.

### Requirement: Interrupted real work retains its accounting
A limit after dispatch of effect-capable Direct Goal work SHALL spend its work phase once; waiting SHALL consume no further work round or assessment attempt. Only positive pre-dispatch proof permits same-slot retry; terminal limit metadata or absent tool events SHALL NOT prove no effects.

#### Scenario: Direct work interrupted once
- **WHEN** a limit follows actual effects during direct work
- **THEN** its work phase remains recorded once and the next assessment receives the retained uncertainty without repeated wait charges.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [ACP and native settings](../../../../../src/agent-acp.mjs)
- [Goal admission](../../../../../src/goal-workflow-host.ts)
- [Controlled ACP checks](../../../../../test/acp.test.mjs)
- [Host and provider selection checks](../../../../../test/host.test.mjs)
