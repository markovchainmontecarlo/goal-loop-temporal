# Existing authentication

## Purpose

Current experience contract for existing authentication in agent-access. This topic owns the requirements and scenarios below; related areas retain their own contracts.

## Requirements

### Requirement: Existing authentication

The system SHALL use explicitly admitted existing account or API authentication supported and permitted for the selected provider without initiating login, enforce an expected authentication kind when configured, and reject observed identity changes. It SHALL NOT silently change the authorized billing route or expose credentials in evidence.

#### Scenario: No existing account

- **WHEN** authentication status is none
- **THEN** the invocation refuses with a permission outcome and does not attempt login.

#### Scenario: Admitted API credential

- **WHEN** a caller selects an admitted supported API route and its existing credential is available
- **THEN** the provider may use it without requiring an account subscription or exposing the credential in configuration and evidence.

#### Scenario: Subscription use is not established

- **WHEN** a selected provider's existing-account route is unavailable or its actual identity cannot be established
- **THEN** the runtime reports that limitation without substituting an API route or attempting login.

#### Scenario: Explicit Claude subscription route
- **WHEN** a native Claude Goal selects existing authentication with expectedKind account and no admitted API credential variables
- **THEN** admission permits the account route, subject to actual authentication-kind and continuation-identity verification before model configuration.

#### Scenario: Claude subscription token on the account route
- **WHEN** a Claude account route's process environment carries a non-empty `CLAUDE_CODE_OAUTH_TOKEN` and the pinned adapter reports authentication status none because the token carries no subscription profile
- **THEN** the runtime observes an account identified by a SHA-256 fingerprint of the token, binds continuing and resumed sessions to that fingerprint, and never records the token value; without the token, or on an API route, status none remains a permission refusal.

#### Scenario: Explicit Claude API route
- **WHEN** a native Claude Goal selects expectedKind api_key
- **THEN** admission requires ANTHROPIC_API_KEY admission and fresh assessor/worker sessions; observed authentication must match, without fallback to an account.

#### Scenario: Account route with API credentials admitted
- **WHEN** a Claude account Goal admits ANTHROPIC_API_KEY or ANTHROPIC_AUTH_TOKEN
- **THEN** offline admission refuses the ambiguous billing route before provider dispatch.

### Requirement: Finite initial authentication observation

If advertised asynchronous authentication remains unavailable at startup, ACP SHALL stop observation at a finite, non-configurable host bound, settle its adapter and return a typed incomplete provider outcome stating that required identity was unavailable and no login was attempted. It SHALL NOT initiate login, substitute billing routes, add caller configuration or create a Workflow terminal reason.

#### Scenario: Delayed valid status

- **WHEN** the adapter pushes a usable expected identity before the startup bound
- **THEN** authentication completes and model configuration and the turn proceed normally.

#### Scenario: Silent or unknown status

- **WHEN** the adapter advertises status but supplies no usable identity before the startup bound and the caller supplied no deadline
- **THEN** the turn returns incomplete with the authentication-unavailable reason, no prompt or model setter is sent, and the adapter has exited before the outcome returns.

#### Scenario: Caller cancellation first

- **WHEN** the caller cancels before status or the startup bound
- **THEN** the existing interrupted (uncertain) outcome is returned and the adapter is settled.

#### Scenario: Adapter exits first

- **WHEN** the adapter exits before supplying required status
- **THEN** the existing provider refusal for exit before authentication status is returned.

#### Scenario: Known signed-out status remains distinct

- **WHEN** the adapter reports authentication status none
- **THEN** the existing permission refusal without login is returned rather than the unavailable outcome.

## Evidence

These local implementation and test definitions identify the contract owners. Their presence does not
establish a current passing run or live-provider qualification.

- [ACP and native settings](../../../../../src/agent-acp.mjs)
- [Goal admission](../../../../../src/goal-workflow-host.ts)
- [Controlled ACP checks](../../../../../test/acp.test.mjs)
- [Host and provider selection checks](../../../../../test/host.test.mjs)
