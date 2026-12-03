# Durable messages preserve authority

## Purpose

Current architecture contract for durable messages preserve authority in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Durable messages preserve authority
The Workflow SHALL sequence and deduplicate messages by identity and content, deliver them to later turns and reject changed content under an accepted identity. Messages SHALL NOT revise the goal, grant tools or add work rounds. A message or uncertain effect arriving during assessment SHALL require a new assessment in another attempt at the same assessment opportunity before achievement or further work; this SHALL NOT require a fresh session.

#### Scenario: Correction arrives during achievement assessment
- **WHEN** a new message is accepted after the assessment prompt was built
- **THEN** another attempt at the same assessment opportunity assesses again with that message before declaring achievement; when the final assessment is running, the result is exhausted and names the unevaluated message.

### Requirement: Initial input messages
A fresh Goal execution SHALL accept input `messages` before any handler or turn, with sequences 1..n in input order, unique identities and at most 32 entries, under the same authority limits as `messageGoal`. Their effects SHALL be unsettled until an assessment observes them, and the first assessment SHALL evaluate them. A continuation SHALL carry them without seeding them again, and resubmitting an initial message's identity and content SHALL return its acknowledgment.

#### Scenario: Stage instruction from a parent Workflow
- **WHEN** an authored parent starts a Goal child with an initial restriction message and an effect carried from an earlier stage
- **THEN** every turn of the child includes the restriction, and no work runs and achievement is refused until an assessment settles the carried effect.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
