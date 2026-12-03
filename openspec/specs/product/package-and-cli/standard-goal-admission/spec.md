# Standard Goal admission

## Purpose

Current product contract for admitting a project that runs the packaged Goal workflow without authored Workflow code. This topic owns the requirements and scenarios below; Goal admission rules, Worker verification and execution controls keep their own contracts.

## Requirements

### Requirement: Packaged Goal bundle
The package build SHALL bundle the packaged `goalWorkflow` once and ship that Workflow bundle in the package. Projects with `tsconfig.json` SHALL keep compiling and bundling their authored code.

#### Scenario: Authored project
- **WHEN** the project has `tsconfig.json`
- **THEN** `check` compiles it with the project's tooling and bundles its compiled Workflow module.

### Requirement: Compile-free standard Goal project
A project without `tsconfig.json` SHALL be a standard Goal project. `check` SHALL apply the same host, goal-host, input and confirmed-goal validation as an authored Goal project, write the packaged bundle as the project's retained bundle and record its SHA-256 in the resource-bound manifest, without compiling or bundling project code.

#### Scenario: Compile-free admission
- **WHEN** `check` runs on a project with host, goal host, input and confirmed GOAL.md and no `tsconfig.json`
- **THEN** it writes the packaged bundle and a manifest whose `bundleSha256` is that bundle's digest, with no compiled output, and Worker, `start` and `recover` verify and use that retained bundle as for any checked project.

#### Scenario: Validation retained
- **WHEN** a standard project's check omits `--goal-host`, or its input resource, schema or confirmed goal digest is invalid
- **THEN** `check` refuses it, and a later altered retained bundle is refused by Worker and `start`.

## Evidence

- [Bundle build step](../../../../../packages/pipeline/scripts/bundle-goal-workflow.mjs), [CLI operations](../../../../../packages/pipeline/tools/agent-workflow-operations.mjs).
- [Standard Goal native test](../../../../../packages/pipeline/tests/goal-standard-native.test.mjs).
