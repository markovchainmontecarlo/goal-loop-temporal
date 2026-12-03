# Minimal terminal outcomes

## Purpose

`goalWorkflow`, `development` and `goalDevelopmentWorkflow` progress autonomously until one of three reasons applies. An ordinary failure becomes input to the next permitted step, never an indefinite wait for a person or Supervisor receiver.

## Requirements

### Requirement: Three terminal reasons
Each of the three workflows SHALL end only as `achieved`, `exhausted` or settled native cancellation. Authority limitations SHALL be unfinished-work details, not terminal outcomes. Goal achievement SHALL require a valid current assessment with no unresolved required work, effects or binding unsettled graph. Development achievement SHALL require every required task and target completed under delivery policy.

#### Scenario: Correctable finding
- **WHEN** assessment identifies correctable work within accepted authority and a work round remains
- **THEN** the next work phase repairs or continues it; the finding is not terminal.

#### Scenario: Restricted task with independent work
- **WHEN** one task requires authority unavailable in the execution and independent authorized work remains
- **THEN** the task remains unfinished with the limitation recorded and independent work continues.


#### Scenario: Obsolete decomposition is retired
- **WHEN** an admitted alternating phase boundary retires an unfinished graph
- **THEN** retirement is neither achievement nor a fourth terminal reason; a current assessment must establish remaining requirements and effects satisfied before achievement, regardless of obsolete native task status.

### Requirement: Terminal evidence
`exhausted` SHALL report unfinished tasks, partial deliveries, uncertainty, authority limitations and whether the final assessment was valid, unavailable or prevented. Limitations SHALL identify the affected work and missing information, permission or accepted-authority change when known. Native cancellation SHALL mean the execution settled its owned writers and children.

#### Scenario: Exhausted with unavailable final assessment
- **WHEN** the final assessment fails
- **THEN** the result is exhausted with assessment unavailable, never described as a completed assessment.

#### Scenario: Valid negative assessment
- **WHEN** a valid assessment reports "not achieved" with concrete next work
- **THEN** that assessment is successful and the next work phase is dispatched if a work round remains.

#### Scenario: Ordinary failure is not authority
- **WHEN** a provider is refused, output is malformed, storage or a credential is temporarily unavailable, evidence is missing or a model prefers an alternative
- **THEN** the failure is retained as evidence for the next attempt and does not end the workflow before its work rounds or bounded assessment attempts are exhausted.

#### Scenario: Authority change
- **WHEN** observed conflict establishes that some work requires changing admitted authority
- **THEN** that work remains unfinished with the exact limitation, no authority change is adopted, and other authorized work or remaining Goal work rounds and assessments continue.

### Requirement: Conditional liveness
Every application-controlled outcome SHALL select the next bounded step or a terminal reason, without an external recovery Update, unlimited business retries, unhandled ordinary errors or indefinite application waits. This assumes Temporal and a compatible Worker eventually run scheduled work and owned processes can be settled; administrative pause or termination, destroyed history, permanent Worker loss, SDK defects and unkillable processes are outside it.

#### Scenario: Uncertain effect
- **WHEN** an action's outcome is uncertain
- **THEN** observation settles its effect before the workflow repeats that action or declares achievement; an exhausted result may retain it unresolved.

#### Scenario: Local refusal
- **WHEN** an operation lacks admitted capability or a task cannot complete
- **THEN** its refusal or incomplete result remains visible while independent authorized work continues.

### Requirement: Recovery pursues resolution
Within remaining permitted execution, the workflow SHALL supply failures and relevant retained work to the responsible existing agent or operation for diagnosis and available repair. Logging a failure or advancing unrelated work alone SHALL NOT satisfy this repair obligation. An unsuccessful repair SHALL NOT establish impossibility or grant additional authority.

#### Scenario: Recoverable integration conflict
- **WHEN** integration identifies conflicting source during development
- **THEN** the responsible agent receives both source identities and conflict details for a bounded reconciliation opportunity followed by applicable verification and delivery; no additional graph traversal is required.

#### Scenario: Continued incomplete child
- **WHEN** Goal Development has a remaining work phase after an incomplete child
- **THEN** assessment and repair receive the failure and retained work context, preserve completed deliveries and pursue an authorized resolution rather than blindly repeating the failed operation.

#### Scenario: Unresolved within allowance
- **WHEN** permitted repair and execution finish with required work unresolved
- **THEN** the workflow reports exhausted with attempted repairs and remaining limitations without claiming the problem is inherently unsolvable.
