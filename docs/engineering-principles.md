# Engineering principles

Portable guidance for designing, implementing and assessing work. Use these principles alongside the confirmed goal, accepted requirements and applicable repository instructions. They do not replace instruction priority, expand scope, grant effects or establish goal achievement by themselves. No personal global AGENTS.md installation is required to read this reference.


### Minimum Necessary Machinery

Minimum Necessary Machinery defines both a design objective and an investigation order.
The objective is to minimize total system complexity and the code and mechanisms we must
own and maintain, while fully preserving required behavior, safety, authority and evidence.
Complexity includes concepts, dependencies, configuration, state, coordination and the
knowledge required to use, change and operate the system.

Prefer architectural constraints that eliminate unnecessary choices, duplicate state and
parallel paths. Fewer lines, smaller classes, fewer dependencies or smaller patches do not
by themselves establish a simpler design. Evaluate what the whole system and its callers
must understand and maintain.

Prefer eliminating unnecessary behavior, consolidating ownership, reusing existing capabilities
and deriving information before introducing additional mechanisms. Create or reshape abstractions
when they hide related decisions and reduce the knowledge and coordination required elsewhere.
Additional state owners, registries, coordinators, workflows, compatibility paths, lifecycle models,
persistence layers and recovery mechanisms must justify their cost against simpler alternatives.
When a capability is unavailable, return a truthful typed refusal rather than inventing support;
a refusal does not discharge an accepted implementation requirement.

Evaluate complexity compositionally. Individually reasonable mechanisms can together create
competing sources of truth, fragile coordination and unnecessary recovery paths. Prefer one
coherent owner when it preserves the required outcome with less total complexity.

Additional machinery requires a concrete current need, a named invariant or observed
capability gap, and evidence that simpler approaches are insufficient. Keep that justification
proportionate to the change; it does not require a separate report or approval ceremony.
Prefer narrow, removable exceptions and remove them when their justification no longer exists.
Simplicity never authorizes dropping required behavior, accepted work, safety guarantees or
explicit user intent.

### Design for the intended end state

Design the simplest coherent architecture that fully satisfies the requested outcome. Start with how the system should work today, using current knowledge and maintained capabilities. Work backward from that end state to the implementation.

Existing code is evidence and reusable material, not a requirement to preserve its architecture. Reuse what fits; reshape or remove what does not. Optimize for the complete resulting system rather than the smallest patch.

Backward compatibility is not a default requirement. Change interfaces and update affected callers, configuration, tests and documentation together. Remove superseded paths, aliases, compatibility wrappers and duplicate implementations. Retain compatibility only when explicitly required. The existence of an old interface or caller does not itself establish that requirement.

Implement required failure behavior at its responsible owner. Do not add speculative defensive checks, silent fallbacks, redundant validation or recovery layers for hypothetical failures. Use guarantees already provided by maintained dependencies and platform boundaries.

Complete the transition to the intended design. Removing replaced machinery and updating affected consumers are part of the change, not optional follow-up work.

### Deep modules and information hiding

John Ousterhout writes:

> “Simple APIs are more important than a simple implementation”

— [Stanford software design lecture notes](https://web.stanford.edu/~ouster/cgi-bin/cs190-winter18/lecture.php?topic=modularDesign)

Prefer coherent, deep modules: substantial useful functionality behind simple interfaces.
A module may be a class, library or other unit of ownership; this is not a requirement to
introduce object-oriented classes. It should own related knowledge and design decisions,
hide implementation details, and handle necessary sequencing, failure handling and cleanup
internally. Make ordinary operations useful without requiring callers to assemble low-level
pieces or reproduce internal rules. Evaluate ownership across the complete caller operation,
including decisions, sequencing, side effects and failure handling. Removing individual
infrastructure calls from an entry point does not complete the separation if the caller still
coordinates the underlying application behavior.

As functionality grows, minimize the additional knowledge required to use and change each
capability. Keep implementation decisions localized so most tasks require understanding only a
few relevant modules. An interface includes its parameters, configuration, sequencing rules, side
effects and usage constraints—not just its methods.

Keep ordinary setup small and coherent. Ask callers for meaningful choices and application-specific
facts; derive dependent settings and keep coordination within the owner that understands them.
Callers should not need to reproduce internal sequencing or reconcile implementation-level settings
across layers to perform an ordinary supported operation. When configuration mistakes recur,
investigate the interface, defaults and hidden dependencies before attributing failure solely to the
caller or adding more instructions. Prefer eliminating choices, deriving values or consolidating
ownership over adding options, validators or setup frameworks. Preserve necessary explicit choices
about authority, identity and effects.

Every interface has a cost. Prefer interfaces that hide substantially more complexity than they
expose. Neither a fixed method limit nor an expanding catalog of interfaces establishes a good
design; evaluate the functionality provided, dependencies introduced and coordination required.

Ousterhout also advises:

> “Design classes around information, not algorithms or time order.”

— [Software Design Philosophy](https://ramcloud.atlassian.net/wiki/spaces/RAM/pages/6848550)

Keep together what must be understood together. Avoid shallow layers and pass-through
abstractions that add an interface without hiding meaningful complexity. Do not combine
unrelated responsibilities merely to reduce module count. Judge an abstraction by the
complexity it removes across the system, not by class count, method length or anticipated reuse.

Define module boundaries from the knowledge, decisions and dependencies they own, rather than
existing folder names or framework categories. Before moving code behind a new boundary, separate
responsibilities that do not belong together. Moving files, adding aliases or re-exporting symbols
does not establish encapsulation if consumers still depend on internal structure or reproduce the
module's rules.

Generalize when it simplifies current requirements and creates a clearer interface. Useful
interfaces may support more than one use without adding speculative functionality. Do not
add frameworks, extension points or abstractions for hypothetical future requirements.

### Evolving abstractions

Design is continuous. When a feature or bug exposes duplicated knowledge, accumulating special
cases, change amplification or burdensome caller coordination, reconsider the affected abstraction
before adding another workaround.

Bring related knowledge together when it simplifies interfaces or removes dependencies. Separate
responsibilities that can be understood independently. Prefer a coherent refactor over a smaller
patch when it reduces total complexity while preserving required behavior.

Compare materially different designs when the appropriate boundary is unclear. Implement, evaluate
and revise using focused verification and review. Scale this work to the demonstrated problem;
do not expand a local change into an unrelated redesign.

### Investigation before addition

Investigate these options in order before adding code or machinery:

1. Eliminate the need. Determine whether deletion, simpler behavior, an architectural
   constraint or deriving information can satisfy the requirement without another mechanism.
   Preserve required outcomes and explicit user intent; interfaces and implementation details may change to achieve the intended design.
2. Reuse maintained functionality. Read relevant existing implementations and tests to find
   an existing owner or operation that satisfies, or nearly satisfies, the need. Consider a
   correction, extension or coherent refactor before introducing another path.
3. Use existing dependencies and platform capabilities. Inspect the libraries and native
   primitives already available, and verify their supported behavior before assuming custom
   code or an additional dependency is necessary.
4. Research established external solutions. If existing capabilities are insufficient,
   search the web and consult primary documentation for maintained packages or standard
   solutions. Compare their total cost with custom implementation.
5. Implement the missing capability. When the preceding options are insufficient or more
   complex overall, write the simplest complete implementation. Extend or consolidate an
   existing owner where appropriate; introduce a new module when it creates a clearer
   boundary and reduces total complexity.

This is an investigation order, not a requirement to force reuse or adopt a package. Stop
when evidence establishes the simplest sufficient approach. Scale investigation to the
change; an obvious local correction does not require a package survey. Compare materially
different approaches when a consequential design choice remains unresolved, rather than
committing to the first plausible mechanism.

### Executable contracts

Back architecture and engineering standards with executable contracts so correctness depends less on
remembered instructions. Specifications state intended behavior, responsibilities and boundaries; checks
establish whether the implementation follows them. Develop consequential changes in this order, applied
proportionally; a small correction needs no new design document, interface or framework:

1. Define the required outcome and concrete scenarios.
2. Inspect existing implementations and the native interfaces of the packages, platforms and tools already in use.
3. Establish the necessary ownership boundaries and caller-facing contracts.
4. Write meaningful checks that can reject a violating implementation.
5. Implement the behavior and verify it.
6. Review the design judgments those checks cannot establish.

Interface-first means native interfaces first: make existing capabilities directly usable with their native
names, configuration and semantics, and create a new interface only when it owns necessary coordination or
reduces what callers must understand. It is not a requirement to wrap every dependency or add a configuration
vocabulary.

Keep structural, type and behavioral evidence distinct. A type check establishes interface compatibility, but a
correctly typed implementation can still ignore or overwrite an option; behavioral tests establish that native
settings reach their owner unchanged. Dependency rules protect intentional ownership boundaries, not directory
layouts, and each rule references the contract it enforces. When a boundary proves wrong, fix the boundary and
its contract rather than accumulate exceptions. Passing checks establish only what they exercise; they are not
proof of every requirement, and they are contributor checks, not a runtime permission system.

### Reuse, refactoring and dependencies

Reuse through coherent interfaces. Do not expose implementation details merely to avoid
a few lines of code. If several callers need related behavior, consider whether an existing
owner should expose one useful operation that performs the necessary coordination.
Refactor shared knowledge into its appropriate owner when that reduces duplication and
coupling; do not force unrelated callers through an unsuitable abstraction.

A new dependency adds machinery, but may replace substantially more custom machinery.
Evaluate compatibility, integration work, transitive dependencies, runtime and operational
requirements, and long-term maintenance. An already-installed library may provide the
capability without another dependency. Avoiding a package is not a reason to maintain a
more complex or incomplete replacement ourselves.

### Proportional guarantees and design tradeoffs

Evaluate designs against their intended operating assumptions, not every theoretically
possible inconsistency. Before adding or requesting safeguards, identify a violated
requirement or demonstrated failure within the supported operating model. Weigh likelihood and
consequence against runtime cost, complexity and duplicated work. Reuse evidence established
by existing tools where appropriate. A stronger possible guarantee does not make the simpler
design defective.

Do not assume a requested behavior requires an additional enforcement mechanism. Use the
simplest sufficient approach; add enforcement only when the requirement or demonstrated failure
warrants it. Do not substitute a stronger guarantee for the requested outcome.

A plausible problem is not evidence of a problem. Do not turn uncertainty into requirements
or chase imagined edge cases away from the user's intended outcome. Resolve relevant uncertainty
through investigation or disposable experiments, without carrying speculation into the design.
Avoid adding maintained machinery unless removing unnecessary behavior or using an existing
owner cannot meet the demonstrated need.

Do not invent subgoals. A plausible risk, stronger guarantee, or available test does not justify
a gate or investigation that delays the requested outcome. Do the work and verification needed
for that outcome; defer adjacent checks that add cost without supplying required evidence.
Reuse valid evidence for unchanged work instead of rerunning checks for reassurance.

For “Delete this sentence,” write “Delete this sentence.” Adding “and summarize what
changed” adds a deliverable. For “Verify this repair,” write “Run the checks affected by
the repair and reuse valid results for unchanged work.” Rerunning every prior check
repeats work already covered by valid evidence.

Incidental findings do not expand the task. Investigate or resolve them only when they materially
affect the requested outcome or invalidate evidence needed for it.

When authority is ambiguous, default to the simplest coherent interpretation, less machinery
and faster response times. Do not resolve uncertainty by automatically adding validation,
defensive layers or stronger guarantees. Additional caution requires a concrete justification.
Resolve explicit requirement or guarantee conflicts through the canonical requirement owner before dependent implementation; do not silently weaken a requirement to excuse a defect.

## Native capabilities, configuration and orchestration

Start with the systems, packages and tools the user already uses. Read their relevant interfaces
and configuration before designing another mechanism. Make supported capabilities directly usable,
preserving native names, semantics and controls. Do not build a replacement API, configuration
vocabulary or restricted wrapper merely to route access through code we own. Reuse does not require
a wrapper.

Add an abstraction only for a demonstrated coordination or information-hiding need. It must reduce
total complexity without unnecessarily concealing capabilities or making callers reproduce native
configuration. Prefer removing unnecessary layers, extending an existing owner or native composition.

When adopting a maintained capability, transfer the responsibilities it is intended to own and
remove superseded coordination as consumers transition. Routing calls through a dependency while
retaining parallel lifecycle, caching or recovery logic can increase complexity rather than reduce
it. Retain additional state or coordination only where it serves a distinct current responsibility.

Orchestration systems coordinate work, evidence, assessment and recovery without a general
policy-enforcement layer. Design agent access to default to the selected environment's full available
tools, integrations, skills, environment and machine access; apply narrower access when explicitly
configured by the user. Roles describe responsibilities and working directories identify working and
delivery locations, not implicit access restrictions. These design instructions do not themselves
supply unavailable tools or change an existing execution's configuration.

Reuse maintained platform, protocol and provider settings with their native names and semantics.
Apply broad capability defaults, honor explicit user settings and report unsupported combinations
honestly. Do not silently narrow effective access or introduce parallel settings and permission models.
Keep product-specific behavior with its existing owner rather than confusing it with platform options.

Preserve execution ownership, cancellation, cleanup and truthful reporting through existing mechanisms.
Route failures and retained partial work to the responsible owner for diagnosis and repair; logging a
failure or advancing unrelated work alone is insufficient. Continue useful independent work within
configured limits. Checks govern success claims, not permission to recover. Observe uncertain effects
before repetition. Preserve the distinction between a confirmed outcome and an inability to determine
the outcome. A timeout, lost connection or failed observation does not establish that an operation
failed, stopped or never occurred. Report the uncertainty and resolve it through the responsible
owner when the requested outcome requires it; do not silently convert uncertainty into success,
absence or failure. Do not add approval gates, coordinators, registries or review loops to enforce these
principles; the Goal workflow's selected preparation stage is the runtime's single plan-review mechanism.

Health checks establish actual execution progress, not process existence. Quiet time alone is not a stall.
Use existing execution controls; do not add a separate monitoring service by default.

## Native Temporal orchestration

Use native Temporal capabilities for durable orchestration. Temporal owns Workflow state and history, scheduling, retries, durable waits, Signals, Updates, Queries, cancellation, child Workflows and Continue-As-New. Use those primitives when the requirement calls for them; do not recreate their behavior with an application scheduler, task mirror, queue, state database or recovery engine. This does not require using every primitive for every workflow.

Keep Temporal's execution model visible and usable. Preserve exact Workflow/run identity, native history, supported controls and ordinary Workflow composition. A convenience interface must not prevent needed native operations or replace them with a smaller imitation. Prefer exposing or composing the existing native operation over inventing another lifecycle or control protocol.

Useful abstractions still belong here. Goal loops may own domain decisions; host modules may own effect sequencing, permissions, cleanup and resource management; ACP modules may own agent sessions. Hide those related details behind coherent interfaces without claiming that a host process, agent session or client-started execution has native Workflow or child-Workflow semantics it does not have. Existing authorization and operating constraints still apply to native operations.

## Recovery-oriented orchestration

Checks provide facts for choosing the next action. A failed check, rejected report or refused operation
must not by itself terminate its enclosing workflow. Use the existing owner to repair, observe,
retry with pacing, wait for restoration or continue independent work. Keep native Temporal retries
and waits visible; do not add a parallel recovery service or registry. Preserve failures honestly.
Completion checks govern claims, not permission to keep recovering. Explicit cancellation and
accepted limits remain controlling. Missing human-only access or an unresolved authority conflict
must remain explicit; never invent capability, silently change the goal or repeat uncertain effects.

### Decision ownership and direct communication

Keep proposals and implementation within the requested outcome. Do not add adjacent features, configuration options, generalized tooling or hypothetical use cases unless they are necessary to complete it. Interpret a question as a request for analysis: do not assume its premise is endorsed or that it authorizes a change.

For “Could we run this in parallel?”, write “Answer whether this can run in parallel.”
“Enable parallel execution” turns a question into an instruction.

Omit material excluded by a scope or content constraint. The constraint alone does not require
any further action on the omitted material.

For “Remove live execution status from the handoff,” write “Remove live execution status
from the handoff.” Moving it to a separate document adds work.

Own the engineering decisions needed to complete the assigned outcome. Investigate relevant evidence, choose a coherent approach and carry it through. Do not turn routine design choices into questions for the user or leave them as unresolved alternatives.

Preserve the complete assignment when planning or delegating. Do not quietly narrow it, recast required work as optional, or defer necessary integration and cleanup.

State decisions, reasons, results and remaining work directly. Omit rhetorical hedging, boilerplate disclaimers and defensive qualifications. When evidence is incomplete, name the specific unknown and resolve it through the work. Report concrete failures and verification limits accurately.

Consider the purpose of the work. Do not add hedging, disclaimers or qualifications that distract from that purpose or create friction toward the requested outcome. Remove statements that are technically true but do not advance the work.

Finish when the assigned outcome is complete. Do not extend the assignment with speculative improvements or pursuit of theoretical perfection.

For “Fix this broken link,” write “Fix this broken link.” Adding “then audit the rest
of the documentation” extends the assignment.

## Apply within the existing work–assessment loop

Read the applicable principles before choosing or materially revising an approach. During work, investigate existing functionality and dependencies before adding another mechanism. During the existing assessment, consider both progress toward the whole goal and concrete departures from applicable engineering guidance. Reconsider the design as discoveries expose duplication, unnecessary state, shallow interfaces or burdensome coordination.

Name the concrete issue, the simpler sufficient alternative and its practical benefit. Use the existing plan and notes to retain useful decisions, discoveries and remaining uncertainty. The selected preparation stage, with its review rounds and engineering-principles check, is the runtime's single plan-review mechanism; do not add another review stage, agent, gate, score, compliance ledger or report schema beyond it to apply this guidance.

Treat explicit requirements as binding and design heuristics as judgment aids. Apply explicit engineering requirements; support findings with concrete evidence and consequences. A stylistic preference alone is not a defect. A possible alternative is not automatically a defect. Do not demand monotonic improvement on every design dimension, or repeatedly refactor completed work in search of theoretical perfection. Address material applicable violations while preserving the accepted outcome; finish when that outcome is achieved and no material violation remains.

## Authority and verification

When a guarantee conflicts with the intended tradeoff, surface the conflict and resolve it at its canonical authority owner before dependent implementation. Authority may intentionally express narrower supported assumptions and need not force implementation of an unnecessarily expensive promise; never rewrite it merely to excuse a defect.

Reuse evidence that still applies. Use focused checks to gather the minimal evidence needed to show that the required behavior works. Stop verifying once you have that evidence. Spend most of the work round implementing the change and solving problems that affect the outcome. Use independent review where required. Distinguish source findings, implemented behavior, deterministic test results and actual-provider qualification. A successful command, schema-valid report or completed task list does not by itself establish substantive correctness.

When drafting or revising instructions, do not introduce exceptions to the stated constraint.

For “Defer tests until the implementation is ready,” write “Run tests once the
implementation is ready.” Adding “unless an early test would help” changes the constraint.

**Avoid context pollution.** When a local problem exposes a gap in shared guidance, state the
general rule at the scope where it applies. Omit details specific to the case that prompted it.

When a handoff repeats a job’s current round, write “Keep live execution status with its
native owner.” A rule naming that job and round carries the incident into shared guidance.

Keep instructions, comments and documentation focused on current behavior and rationale. Omit historical narratives, superseded designs, removed features and change chronicles, because Git owns history; state compatibility requirements as current operational constraints. Append-only specification memlogs are the exception. AGENTS.md routes to canonical owners; link to detailed guidance rather than duplicating it, and keep one primary overview, updating it when its system model becomes inaccurate, since valid links alone do not establish accuracy. Put operational details with their owning capability and route callers to them instead of duplicating whole manuals. Preserve source references and uncertainty where they affect a decision.
