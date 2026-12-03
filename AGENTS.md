# Goal Loop contributor guidance

This repository owns a standalone fixed-goal assessor–worker workflow on Temporal.
[README.md](README.md) explains its operation, ownership, source map and evidence limits.
[Setup](docs/SETUP.md) owns installation, configuration and operating commands.
The [Run Goal skill](.agents/skills/run-goal/SKILL.md) prepares and runs assignments through that CLI.

- Read the applicable [local contracts](openspec/specs/) and the full
  [engineering principles](docs/engineering-principles.md) before changing behavior.
- Preserve applicable guarantees; do not weaken a contract to excuse a defect. Remove requirements
  for unsupported arrangements rather than presenting them as implemented features.
- Prompts, report instructions and engineering principles are runtime model input. Their edits
  require behavior verification. Temporal owns durable orchestration; the host owns effects and sessions.
- Keep one owner for each instruction. Git owns fixed-defect and superseded-design history.
- Preserve unrelated changes. Keep tracked content portable and free of credentials and private runtime state.
- Verify changes with `npm run typecheck`, `npm test`, `git diff --check` and inspection of the exact diff.
  Distinguish scripted outcomes, native Temporal behavior and live-provider evidence, recording revisions.
- Live provider execution spends account usage and requires authorization. Ordinary tests use scripted models.
