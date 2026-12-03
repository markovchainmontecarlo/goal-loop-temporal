# Effective settings

## Purpose
Let callers inspect the policies their selected host and execution route admit without starting execution or mistaking configured settings for provider observations.

## Requirements

### Requirement: Offline policy inspection
The installed CLI SHALL provide read-only settings inspection for a selected maintained route using existing host configuration. Inspection SHALL NOT compile project code, start adapters or services, authenticate, prompt models, create evidence directories or write configuration.

#### Scenario: Inspect a configured Goal route
- **WHEN** a caller requests settings for an admitted Goal host and agent host
- **THEN** the CLI returns the assess/work policy descriptions without provider, Temporal or filesystem-write effects.

#### Scenario: Invalid configuration
- **WHEN** host schema or route admission fails
- **THEN** inspection reports the validation failure without launching an adapter or inventing missing grants.

### Requirement: Shared effective policy description
Inspection and execution SHALL derive settings from the same host configuration. Descriptions SHALL report, per route and role, the default or configured ACP mode, `configOptions`, `sessionMeta` keys, `codexConfig` keys, native restriction selection, host-reader exclusions and unsupported combinations, with origins `default`, `configured` or `unsupported`. At run time the effective mode SHALL be read back from the session and reported.

#### Scenario: Default full-access role
- **WHEN** inspection describes a built-in role without explicit native settings
- **THEN** it reports the provider's full-access mode with origin `default`.

#### Scenario: Unsupported combination
- **WHEN** inspection runs as root without `IS_SANDBOX` for a Claude profile without a native opt-out or explicit mode
- **THEN** it reports that bypass is unavailable and turns are refused.

### Requirement: Inspection scope
Inspection SHALL report what the host sends and SHALL NOT model provider settings-file precedence. Documentation SHALL state that an ACP mode governs Codex sandboxing and that the runtime sets Claude's mode unless `configOptions.mode` is set.

#### Scenario: Settings-file precedence
- **WHEN** a provider settings file also configures permissions
- **THEN** inspection reports only what the host sends and does not claim the merged provider result.

### Requirement: Admission is distinct from observation
Settings output SHALL distinguish host-sent configuration from provider-observed capabilities and successful operations. Offline inspection SHALL report provider tool availability and actual-provider qualification as unobserved unless separately supplied evidence establishes them. Existing check output SHALL not contradict supported sessions or selected-route policies.

#### Scenario: Search configured without provider observation
- **WHEN** a Codex profile configures `codexConfig.web_search` but inspection has no provider result
- **THEN** it reports the configured key without claiming a search tool was observed or a search succeeded.

#### Scenario: Continuing conversation configuration
- **WHEN** a checked project supports a continuing role conversation
- **THEN** its CLI description does not claim cross-Activity continuation is unavailable.

### Requirement: Provider and authentication visibility
Settings and selection output SHALL distinguish configured options from resolved provider, model, authentication route, role capabilities and provider-observed evidence. Offline inspection SHALL NOT authenticate or claim availability from configuration alone.

#### Scenario: Claude target configured
- **WHEN** settings describes a Claude Goal target
- **THEN** it reports the admitted role policy and any unobserved or unsupported capabilities without claiming actual-provider enforcement.

#### Scenario: Ordered selection before execution
- **WHEN** a caller resolves an authorized ordered list
- **THEN** the result identifies the chosen option and unavailable earlier options without exposing credentials or equating model discovery with a successful inference.

#### Scenario: API route cannot continue a session
- **WHEN** a selected API route lacks a verifiable identity for continuation
- **THEN** settings and selection report the fresh-session requirement before work begins.

### Requirement: Local verification execution visibility

Goal settings SHALL identify built-in preview and optional host-capability paths and state that networking follows the selected native mode. Offline settings/check output SHALL leave browser readiness unobserved and SHALL NOT execute capability code or claim usable verification from installed browser dependencies.

#### Scenario: Claude target without a host module
- **WHEN** settings or check describes a selected Claude native Goal target with no capability module
- **THEN** it reports the native mode and any built-in preview declaration separately from the absence of a custom module; browser execution remains unobserved.

#### Scenario: Pinned host module configured
- **WHEN** a Goal host has a pinned capability module
- **THEN** inspection identifies its configured module and pin while leaving its tools, effects and successful browser operations unobserved.

#### Scenario: Offline inspection remains passive
- **WHEN** a capability factory would create a file, start a service or throw if executed
- **THEN** settings and configuration checking do not execute that factory to determine browser readiness.

#### Scenario: Host-authority browser and preview
- **WHEN** a preview command/browser route is declared alongside native restrictions
- **THEN** inspection identifies its host authority outside those restrictions; offline inspection does not launch the route.

## Evidence

These links identify maintained definitions and tests, not a claim that every provider or scenario passed. Qualification is specific to its recorded candidate and evidence.

- [settings-inspection.mjs](../../../../../packages/pipeline/src/settings-inspection.mjs).
- [agent-settings.mjs](../../../../../packages/pipeline/src/agent-settings.mjs).
- [agent-workflow.mjs](../../../../../packages/pipeline/tools/agent-workflow.mjs).
- [settings-inspection.test.mjs](../../../../../packages/pipeline/tests/settings-inspection.test.mjs).
- [agent-settings.md](../../../../../packages/pipeline/docs/agent-settings.md).
