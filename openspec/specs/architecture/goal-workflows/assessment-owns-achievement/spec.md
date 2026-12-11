# Assessment owns achievement

## Purpose

Define who directs work and decides achievement against the confirmed Goal.

## Requirements

### Requirement: Assessment owns achievement
The Workflow SHALL assess before working and after each working turn. Only an admitted assessment SHALL establish achievement; a worker report or completed checklist SHALL NOT establish achievement. Achievement SHALL require cited current observations, no remaining work, no scope concerns, no unresolved effects and no decision request.

#### Scenario: Checklist is complete but goal is unmet
- **WHEN** the assessment identifies unmet goal evidence despite completed tasks
- **THEN** the Workflow continues or reports the actual blocker instead of declaring achievement.

### Requirement: Whole-goal assessment directs work
Assessment instructions SHALL begin from the confirmed Goal and the state of its complete outcome. The assessor SHALL use the latest work, checker findings and applicable retained evidence to update its judgment of what remains. When directing another worker, it SHALL assign the full remaining outcome, including relevant repairs and the priorities and dependencies that determine their order.

#### Scenario: Recent work addresses one part of the Goal
- **WHEN** a worker reports progress on one part while other Goal requirements remain
- **THEN** the assessor assigns the complete remaining outcome and prioritizes findings alongside the other requirements.

### Requirement: Focused checker provides evidence
The assessor instructions SHALL direct one fresh-context checker to answer questions that affect achievement or the order of work. The checker receives a self-contained assignment with relevant Goal requirements, claims and evidence locations. The checker instructions SHALL direct the checker to examine behavior and report concrete evidence and missing proof. The main assessor SHALL reconcile that evidence against the whole Goal and own the next assignment and achievement decision.

#### Scenario: Checker confirms the latest repair
- **WHEN** a checker establishes that its assigned repair satisfies the relevant requirement
- **THEN** the assessor closes that gap and evaluates the remaining requirements before declaring achievement.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [Workflow](../../../../../src/goal-workflow.ts)
- [Host](../../../../../src/goal-workflow-host.ts)
- [Role instructions](../../../../../src/goal-workflow-prompts.mjs)
- [Workflow routing checks](../../../../../test/routing.test.mjs)
- [Controlled turn checks](../../../../../test/acp.test.mjs)
