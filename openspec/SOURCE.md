# OpenSpec specifications

These living specifications come from OpenSpec Temporal at commit `19467ebc29c786aca8332635551dfb43abd9e21e`. Every file is an unchanged byte-for-byte copy at its original path. They guide and verify this standalone Plain Goal Direct runtime. Running a goal needs no OpenSpec setup.

`node scripts/check-specs.mjs` checks this index, the file hashes, each spec's structure and its relative links. Set `GOAL_REFERENCE_REPOSITORY` to an OpenSpec Temporal clone to also compare every file with the pinned commit.

Each row lists the extracted file (relative to `openspec/`), the pinned original path, the sha256 of the file bytes and the topic subject.

## Architecture

| Extracted | Pinned original | sha256 | Subject |
| --- | --- | --- | --- |
| [goal-workflows/assessment-owns-achievement](specs/architecture/goal-workflows/assessment-owns-achievement/spec.md) | `openspec/specs/architecture/goal-workflows/assessment-owns-achievement/spec.md` | `aebe4c1d286553ed46f272b27aadadacefe81b30ef1c72d7c6a3865194d4deaa` | Assessment owns achievement |
| [goal-workflows/confirmed-goal-admission](specs/architecture/goal-workflows/confirmed-goal-admission/spec.md) | `openspec/specs/architecture/goal-workflows/confirmed-goal-admission/spec.md` | `3b7b6077e3ccab4b1e15cd8c747f03dcea4d6735d2faa5486219bb987bb94f0e` | Confirmed goal admission |
| [goal-workflows/current-observation-corroboration](specs/architecture/goal-workflows/current-observation-corroboration/spec.md) | `openspec/specs/architecture/goal-workflows/current-observation-corroboration/spec.md` | `8b660a3221d2e5cdd48ca191437bb75f30713c3884855b63f5b119d317187b4b` | Current observation corroboration |
| [goal-workflows/direct-worker-execution](specs/architecture/goal-workflows/direct-worker-execution/spec.md) | `openspec/specs/architecture/goal-workflows/direct-worker-execution/spec.md` | `33ab66f20704b901c804646e9a6c60e58b0011cd5213f76a9b445606b64dc9ae` | Direct worker execution |
| [goal-workflows/durable-messages-preserve-authority](specs/architecture/goal-workflows/durable-messages-preserve-authority/spec.md) | `openspec/specs/architecture/goal-workflows/durable-messages-preserve-authority/spec.md` | `b7c67e18af4d7d453ed8e77125d2e9f1ca1156a89d80a50375dfbca7ab57de63` | Durable messages preserve authority |
| [goal-workflows/fresh-role-sessions-and-capabilities](specs/architecture/goal-workflows/fresh-role-sessions-and-capabilities/spec.md) | `openspec/specs/architecture/goal-workflows/fresh-role-sessions-and-capabilities/spec.md` | `fb92c7f70a2c708431028a3d583151a2ffe8f291937a09aa6fe9587fef3492a7` | Role sessions and capabilities |
| [goal-workflows/host-owned-live-message-forwarding](specs/architecture/goal-workflows/host-owned-live-message-forwarding/spec.md) | `openspec/specs/architecture/goal-workflows/host-owned-live-message-forwarding/spec.md` | `bb9cd8d1a161e748a10a985b134a29b8208d5ce1bb30d287111a08cf0c730c29` | Host-owned live message forwarding |
| [goal-workflows/native-rollover-preserves-logical-continuity](specs/architecture/goal-workflows/native-rollover-preserves-logical-continuity/spec.md) | `openspec/specs/architecture/goal-workflows/native-rollover-preserves-logical-continuity/spec.md` | `784a35b081ab5f9f89708b7553b22cf3f3a5b075caf0657e27c2a03132efc42b` | Native rollover preserves logical continuity |
| [goal-workflows/owned-turn-lifetime](specs/architecture/goal-workflows/owned-turn-lifetime/spec.md) | `openspec/specs/architecture/goal-workflows/owned-turn-lifetime/spec.md` | `a13a3d599f5c5458dc8a6e74884d6cb931e5b21bc0e02795e7f440c15a48283f` | Owned turn lifetime |
| [goal-workflows/plan-write-before-work-handoff](specs/architecture/goal-workflows/plan-write-before-work-handoff/spec.md) | `openspec/specs/architecture/goal-workflows/plan-write-before-work-handoff/spec.md` | `89e9ce957f588fd001c5b3e1f48f968653c2f7a7db0dc808f2338a69f2eaa76f` | Plan write before work handoff |
| [goal-workflows/separate-goal-and-working-documents](specs/architecture/goal-workflows/separate-goal-and-working-documents/spec.md) | `openspec/specs/architecture/goal-workflows/separate-goal-and-working-documents/spec.md` | `079b01af21f47bcffbe2827f2e1fdae652640f07916a526293bf2ddefff42234` | Separate goal and working documents |
| [goal-workflows/shared-instruction-and-evidence-boundary](specs/architecture/goal-workflows/shared-instruction-and-evidence-boundary/spec.md) | `openspec/specs/architecture/goal-workflows/shared-instruction-and-evidence-boundary/spec.md` | `4140dfe087e486f1a652089cea1899785ec632847ba783bb74d64cb2bec55011` | Shared instruction and evidence boundary |
| [goal-workflows/uncertain-work-is-observed-before-repetition](specs/architecture/goal-workflows/uncertain-work-is-observed-before-repetition/spec.md) | `openspec/specs/architecture/goal-workflows/uncertain-work-is-observed-before-repetition/spec.md` | `09c5d34ef5e1fb5fdfc6af631b9f5f47eefdeb6c0f4b4165d45388483c48ef57` | Uncertain work is observed before repetition |
| [goal-execution-controls/bidirectional-native-chain-validation](specs/architecture/goal-execution-controls/bidirectional-native-chain-validation/spec.md) | `openspec/specs/architecture/goal-execution-controls/bidirectional-native-chain-validation/spec.md` | `fc8fe0351e8fbc704cc47e2bce01a255223f31d64d6caf8a1dc6643782e69379` | Bidirectional native chain validation |
| [goal-execution-controls/content-bound-update-correlation](specs/architecture/goal-execution-controls/content-bound-update-correlation/spec.md) | `openspec/specs/architecture/goal-execution-controls/content-bound-update-correlation/spec.md` | `3c9a3603dbb3f2b71b12c82f13b5704979671fbbb0510a53a8babb684cfc640e` | Content-bound Update correlation |
| [goal-execution-controls/controls-follow-only-verified-rollover](specs/architecture/goal-execution-controls/controls-follow-only-verified-rollover/spec.md) | `openspec/specs/architecture/goal-execution-controls/controls-follow-only-verified-rollover/spec.md` | `557790e1688bca38cff7077631b9d355abef6de307275d0b59a2d590d8f16f0c` | Controls follow only verified rollover |
| [goal-execution-controls/exact-start-identity](specs/architecture/goal-execution-controls/exact-start-identity/spec.md) | `openspec/specs/architecture/goal-execution-controls/exact-start-identity/spec.md` | `4c5babd681771a2598afb2aaa33db12d48c686dd02619f4c82f2a2d08ec3586b` | Exact start identity |
| [goal-execution-controls/retained-artifacts-remain-bounded-evidence](specs/architecture/goal-execution-controls/retained-artifacts-remain-bounded-evidence/spec.md) | `openspec/specs/architecture/goal-execution-controls/retained-artifacts-remain-bounded-evidence/spec.md` | `78d5a78f4da6b668a4bfe7a16be5c9f386bf0ca12877c1b0cc8f4581c640cc44` | Retained artifacts remain bounded evidence |
| [goal-execution-controls/uncertain-start-recovery](specs/architecture/goal-execution-controls/uncertain-start-recovery/spec.md) | `openspec/specs/architecture/goal-execution-controls/uncertain-start-recovery/spec.md` | `ecdbfa98a81068e93e3870f82ca1fb7ea3737cad6cb295acbd57f7e7ecd2285c` | Uncertain start recovery |
| [agent-access/portable-engineering-guidance](specs/architecture/agent-access/portable-engineering-guidance/spec.md) | `openspec/specs/architecture/agent-access/portable-engineering-guidance/spec.md` | `e0d4857d50822912aad88f7d22bcb38508c75486c5ed9fd33a4b74ea8605e25f` | Portable engineering guidance |
| [agent-access/provider-availability-boundary](specs/architecture/agent-access/provider-availability-boundary/spec.md) | `openspec/specs/architecture/agent-access/provider-availability-boundary/spec.md` | `5ec52f88c5535b159980a0de5d5438bef6e99a6b8cf5c5aea15cbcfc7b438911` | Provider availability boundary |
| [agent-access/explicit-adapter-provisioning](specs/architecture/agent-access/explicit-adapter-provisioning/spec.md) | `openspec/specs/architecture/agent-access/explicit-adapter-provisioning/spec.md` | `8bf82357d66a39d1f8970511a7c635ceab481275b61f113112eed04c7f037c14` | Explicit adapter provisioning |
| [agent-access/acp-negotiation](specs/architecture/agent-access/acp-negotiation/spec.md) | `openspec/specs/architecture/agent-access/acp-negotiation/spec.md` | `afee2fe4a0fa31d59ad252f277f7ef47e1ed6aa14079207d8a67df50dc3d42d6` | ACP negotiation |
| [agent-access/scoped-tool-permissions](specs/architecture/agent-access/scoped-tool-permissions/spec.md) | `openspec/specs/architecture/agent-access/scoped-tool-permissions/spec.md` | `e27f1ef1f2d240c491c79655520cbf208b2fa44cc5cb551a9915bf4ccd41d260` | Scoped tool permissions |
| [execution-supervision/observe-uncertain-operations-before-repetition](specs/architecture/execution-supervision/observe-uncertain-operations-before-repetition/spec.md) | `openspec/specs/architecture/execution-supervision/observe-uncertain-operations-before-repetition/spec.md` | `713fa7c65e6195b923d808855497e4d01d0dc459c8937d6546ebc246590cf66a` | Observe uncertain operations before repetition |
| [execution-supervision/granted-source-and-command-effects](specs/architecture/execution-supervision/granted-source-and-command-effects/spec.md) | `openspec/specs/architecture/execution-supervision/granted-source-and-command-effects/spec.md` | `448bd7f60b37238bf12f2fe5fae87fb83dc365e71497892c3f7b4d5c1c41cb8c` | Granted source and command effects |
| [development-execution/role-and-ownership-boundaries](specs/architecture/development-execution/role-and-ownership-boundaries/spec.md) | `openspec/specs/architecture/development-execution/role-and-ownership-boundaries/spec.md` | `c7c696fb2858ccc8bc58783c7072b17a7adb794aa5b08dc4fa2dd5ec085fc4ec` | Role and ownership boundaries |

The two execution-supervision topics govern the OpenSpec Temporal Supervisor. The standalone does not have a Supervisor. They are kept as reference contracts for observing uncertain native turns before repeating them. Most of role-and-ownership-boundaries governs candidate development. It is included for its preview requirements, which also bind built-in Goal hosts: one preview and browser owner, undeclared preview, repeated `open_preview` in a turn, and bounded command and Goal tool results.

## Experience

| Extracted | Pinned original | sha256 | Subject |
| --- | --- | --- | --- |
| [goal-workflows/active-steering-and-uncertain-injection](specs/experience/goal-workflows/active-steering-and-uncertain-injection/spec.md) | `openspec/specs/experience/goal-workflows/active-steering-and-uncertain-injection/spec.md` | `3b788baabfc2069c68739927753e8c34fccf078b85fefe9aabf8be517963cfa2` | Active steering and uncertain injection |
| [goal-workflows/acceptance-linked-adaptive-progress-instructions](specs/experience/goal-workflows/acceptance-linked-adaptive-progress-instructions/spec.md) | `openspec/specs/experience/goal-workflows/acceptance-linked-adaptive-progress-instructions/spec.md` | `48f66dd7904638c3cacf71aafb5ca21d33c6265f5cf7579823c923a58ba5642e` | Acceptance-linked adaptive progress instructions |
| [goal-workflows/explicit-goal-decisions](specs/experience/goal-workflows/explicit-goal-decisions/spec.md) | `openspec/specs/experience/goal-workflows/explicit-goal-decisions/spec.md` | `f7228c922b9edb25943603474010ad6f7beda5c0d4db1442178654d9f3d903bb` | Explicit goal decisions |
| [goal-workflows/explicit-logical-limits-and-cancellation](specs/experience/goal-workflows/explicit-logical-limits-and-cancellation/spec.md) | `openspec/specs/experience/goal-workflows/explicit-logical-limits-and-cancellation/spec.md` | `04de94e9debbf9a852d55928cdbef92529a8e94e41efe3342c494f8122926dfe` | Explicit logical limits and cancellation |
| [goal-workflows/explicit-run-goal-entry](specs/experience/goal-workflows/explicit-run-goal-entry/spec.md) | `openspec/specs/experience/goal-workflows/explicit-run-goal-entry/spec.md` | `ae1606e47b572b74a3e6871e05a6faad4ffeaddfeba8a78128c7a515f466d535` | Explicit run-goal entry |
| [goal-workflows/minimal-terminal-outcomes](specs/experience/goal-workflows/minimal-terminal-outcomes/spec.md) | `openspec/specs/experience/goal-workflows/minimal-terminal-outcomes/spec.md` | `f56f8182fef922835a873bc429447806a6c11c0f026b25f5b569253bbf76d1b7` | Minimal terminal outcomes |
| [goal-workflows/same-execution-supervised-recovery](specs/experience/goal-workflows/same-execution-supervised-recovery/spec.md) | `openspec/specs/experience/goal-workflows/same-execution-supervised-recovery/spec.md` | `9eeefcf261f3e17a94f734d3ec7b6c3e4575f492514bbd1653e27737c748b7cc` | Same-execution recovery |
| [goal-execution-controls/detachment-is-local](specs/experience/goal-execution-controls/detachment-is-local/spec.md) | `openspec/specs/experience/goal-execution-controls/detachment-is-local/spec.md` | `899630bebae8959a074dd724c00a99cdc0f9fafed95e132d4018950592d79b20` | Detachment is local |
| [goal-execution-controls/distinct-message-delivery-facts](specs/experience/goal-execution-controls/distinct-message-delivery-facts/spec.md) | `openspec/specs/experience/goal-execution-controls/distinct-message-delivery-facts/spec.md` | `ab6b30efffcabe85c99520ffa1c3aedb23f44754544545b05448e7f8e07d95e2` | Distinct message delivery facts |
| [goal-execution-controls/exact-recovery-and-decision-controls](specs/experience/goal-execution-controls/exact-recovery-and-decision-controls/spec.md) | `openspec/specs/experience/goal-execution-controls/exact-recovery-and-decision-controls/spec.md` | `ce3220af31c12585cb4c6f62733bb0a2fe2a05184603a86cb0111d540ac09935` | Exact recovery and decision controls |
| [goal-execution-controls/native-observation-stays-independent-of-queries](specs/experience/goal-execution-controls/native-observation-stays-independent-of-queries/spec.md) | `openspec/specs/experience/goal-execution-controls/native-observation-stays-independent-of-queries/spec.md` | `73f490d29d618168df354b32f887607c364b9bd3ae52f76705d7e2ec0f72f55e` | Native observation stays independent of queries |
| [agent-access/provider-selection](specs/experience/agent-access/provider-selection/spec.md) | `openspec/specs/experience/agent-access/provider-selection/spec.md` | `e07d70f8be106632f53bef7fe4227331a44f57ec28346a4802d4b24faa225d21` | Provider Selection |
| [agent-access/honest-provider-metadata](specs/experience/agent-access/honest-provider-metadata/spec.md) | `openspec/specs/experience/agent-access/honest-provider-metadata/spec.md` | `41fc24d53f41fe36d4463d373c26adfac4c487e6aeca2a28d58f7f5d741518fc` | Honest provider metadata |
| [agent-access/existing-authentication](specs/experience/agent-access/existing-authentication/spec.md) | `openspec/specs/experience/agent-access/existing-authentication/spec.md` | `1436293e234f156207f309617c045c4fcbfc71f39ba928bc88c79d59cf4c3bf2` | Existing authentication |
| [agent-access/effective-settings](specs/experience/agent-access/effective-settings/spec.md) | `openspec/specs/experience/agent-access/effective-settings/spec.md` | `fc5428d577236dce9372c44b16e71eb1beddd0730cf5661b8751d8458d730f3b` | Effective settings |
| [package-and-cli/exact-start-and-recovery](specs/experience/package-and-cli/exact-start-and-recovery/spec.md) | `openspec/specs/experience/package-and-cli/exact-start-and-recovery/spec.md` | `e491ba19fd3b2a41fa73df4e42b624801ee04e28f37c9fc28b93e43d548a0bc5` | Exact start and recovery |

## Product

| Extracted | Pinned original | sha256 | Subject |
| --- | --- | --- | --- |
| [agent-access/provider-usage-recovery](specs/product/agent-access/provider-usage-recovery/spec.md) | `openspec/specs/product/agent-access/provider-usage-recovery/spec.md` | `a5394c58b9bd6837bb216ad912e949e2fc8ef493dc3a4a4376917bf5d9a6ac21` | Provider usage recovery |
| [agent-authoring/available-backend-routes](specs/product/agent-authoring/available-backend-routes/spec.md) | `openspec/specs/product/agent-authoring/available-backend-routes/spec.md` | `b316825a3a10b562038feb440495097403606070ee00a5661926b63c35ea4c12` | Available backend routes |
| [package-and-cli/standard-goal-admission](specs/product/package-and-cli/standard-goal-admission/spec.md) | `openspec/specs/product/package-and-cli/standard-goal-admission/spec.md` | `1dac1e196f3823cb4bc086f9642d16cd5c32d76631741f9a5dbeeaf54fb8b9f1` | Standard Goal admission |

## Configuration

| Extracted | Pinned original | sha256 | Subject |
| --- | --- | --- | --- |
| [config.yaml](config.yaml) | `openspec/config.yaml` | `14ae3c83483b7ea8207d47b2747c48d660718244af9f72e3ee0acc3384af0c26` | OpenSpec project configuration |

`config.yaml` names the `focused-contracts` schema. At the pinned commit, `openspec/schemas/focused-contracts` is a symlink to `openspec-temporal@19467ebc:packages/pipeline/openspec/schemas/focused-contracts/schema.yaml` and its templates. The schema is not copied because `openspec validate --specs` does not need it. The configuration also points to `openspec-temporal@19467ebc:docs/reverse-engineering.md` for navigation and authoring guidance.

## External references

The copied specs link to the files below, which exist only in OpenSpec Temporal. The spec text is unchanged, so these links do not resolve in this repository. Read each one at the pinned commit with `git -C <openspec-temporal> show 19467ebc29c786aca8332635551dfb43abd9e21e:<path>`.

The spec links between copied topics resolve within this repository. The link in `explicit-run-goal-entry` to `.agents/skills/run-goal/SKILL.md` resolves to this repository's own run-goal skill. The original it referred to is `openspec-temporal@19467ebc:.agents/skills/run-goal/SKILL.md`.

Documentation:

- `openspec-temporal@19467ebc:packages/pipeline/docs/agent-settings.md`
- `openspec-temporal@19467ebc:packages/pipeline/docs/engineering-principles.md`
- `openspec-temporal@19467ebc:packages/pipeline/docs/goal-provider-qualification.md`
- `openspec-temporal@19467ebc:packages/pipeline/docs/run-goal.md`

Package, scripts and examples:

- `openspec-temporal@19467ebc:packages/pipeline/examples/acp-delegation.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/index.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/package.json`
- `openspec-temporal@19467ebc:packages/pipeline/scripts/bundle-goal-workflow.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/scripts/patch-codex-acp.mjs`

Source:

- `openspec-temporal@19467ebc:packages/pipeline/src/activities.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/agent-acp.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/agent-settings.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/agent-tool-bridge.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/authoring-artifacts.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/authoring-contract.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/authoring-conversations.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/authoring-host.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/authoring-process.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/authoring-provider.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/authoring-source-server.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/authoring-sources.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/authoring.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/candidate-acp.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/candidate-tools.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/client.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/conformance-provider.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/engineering-guidance.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/goal-documents.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/goal-execution.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/goal-workflow-contract.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/goal-workflow-host.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/goal-workflow-prompts.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/goal-workflow-provider.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/goal-workflow.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/governed-acp.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/native-attempt.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/native-lock.py`
- `openspec-temporal@19467ebc:packages/pipeline/src/provider-dispatch.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/provider-limit.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/provider-wait.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/queue.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/runtime-capability.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/settings-inspection.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/supervisor-acp.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/supervisor-agent.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/supervisor-command.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/supervisor-process.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/supervisor-source.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/supervisor-writer.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/src/supervisor.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/worker.ts`
- `openspec-temporal@19467ebc:packages/pipeline/src/workflows.ts`

Tests:

- `openspec-temporal@19467ebc:packages/pipeline/tests/activity-contract.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/authoring-acp-native-profile.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/authoring-acp.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/authoring-command.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/authoring-conversations.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/authoring-native.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/authoring-routing.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/authoring.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/candidate-boundary.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/client.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/conformance.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/goal-standard-native.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/goal-workflow-native.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/goal-workflow-routing.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/goal-workflow.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/governed-acp.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/hosted-delivery.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/installed-package.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/package-resources.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/package-types.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/preparation.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/provider-limit.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/retained-delivery.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/retry.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/runtime-setup.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/settings-inspection.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/supervisor-acp.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/supervisor-context.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/supervisor-durability.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/supervisor-final-repair.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/supervisor-review-fixes.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/supervisor-settlement.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/supervisor.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/temporal-native.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/worker-capabilities.test.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tests/workflow-branches.test.mjs`

Tools:

- `openspec-temporal@19467ebc:packages/pipeline/tools/agent-workflow-operations.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tools/agent-workflow.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tools/prepare-supervised-attempt.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tools/prepare-temporal-handoff.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tools/retained-hosted.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tools/supervision-policy.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tools/supervisor-hosted.mjs`
- `openspec-temporal@19467ebc:packages/pipeline/tools/supervisor-stop-authority.mjs`
