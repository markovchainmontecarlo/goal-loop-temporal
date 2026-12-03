# Assessment owns achievement

## Purpose

Current architecture contract for assessment owns achievement in goal-workflows. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Assessment owns achievement
The Workflow SHALL assess before working and after each working turn. Only an admitted assessment SHALL establish achievement; a worker report or completed checklist SHALL NOT establish achievement. Achievement SHALL require cited current observations, no remaining work, no scope concerns, no unresolved effects and no decision request.

#### Scenario: Checklist is complete but goal is unmet
- **WHEN** the assessment identifies unmet goal evidence despite completed tasks
- **THEN** the Workflow continues or reports the actual blocker instead of declaring achievement.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
