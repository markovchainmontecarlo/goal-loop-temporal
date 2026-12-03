#!/usr/bin/env node
// Verifies the extracted OpenSpec specifications against openspec/SOURCE.md:
// index coverage, byte hashes, spec structure, relative links and, when
// GOAL_REFERENCE_REPOSITORY is set, byte equality with the pinned reference commit.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REFERENCE_COMMIT = '19467ebc29c786aca8332635551dfb43abd9e21e';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const openspecDir = join(root, 'openspec');
const sourcePath = join(openspecDir, 'SOURCE.md');
const failures = [];
const fail = (message) => failures.push(message);
const toPosix = (path) => path.split(sep).join('/');

function specFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return specFiles(path);
    return entry.name === 'spec.md' ? [path] : [];
  });
}

const source = readFileSync(sourcePath, 'utf8');

// Index rows: | [label](path relative to openspec/) | `original path` | `sha256` | subject |
const rowPattern = /^\|\s*\[[^\]]*\]\(([^)]+)\)\s*\|\s*`([^`]+)`\s*\|\s*`([0-9a-f]{64})`\s*\|/;
const rows = new Map();
for (const line of source.split('\n')) {
  const match = rowPattern.exec(line);
  if (!match) continue;
  const [, linkTarget, original, sha256] = match;
  const extracted = toPosix(relative(root, join(openspecDir, linkTarget)));
  if (rows.has(extracted)) fail(`SOURCE.md lists ${extracted} more than once`);
  rows.set(extracted, { original, sha256 });
}

// External references resolved by pinned path: `openspec-temporal@19467ebc:<path>`
const externalReferences = new Set(
  [...source.matchAll(/openspec-temporal@19467ebc:([^`\s|)]+)/g)].map((match) => match[1]),
);

const specs = specFiles(join(openspecDir, 'specs')).map((path) => toPosix(relative(root, path)));
for (const spec of specs) if (!rows.has(spec)) fail(`${spec} is not listed in SOURCE.md`);

for (const [extracted, { original, sha256 }] of rows) {
  const path = join(root, extracted);
  if (!existsSync(path)) {
    fail(`SOURCE.md lists ${extracted}, which does not exist`);
    continue;
  }
  const actual = createHash('sha256').update(readFileSync(path)).digest('hex');
  if (actual !== sha256) fail(`${extracted}: sha256 ${actual} does not match SOURCE.md ${sha256}`);
  if (original !== extracted) fail(`${extracted}: pinned original path ${original} differs from the extracted path`);
}

// Structure of each spec, following the pinned files' conventions.
let requirements = 0;
let scenarios = 0;
for (const spec of specs) {
  const lines = readFileSync(join(root, spec), 'utf8').split('\n');
  if (!lines.some((line) => /^# \S/.test(line))) fail(`${spec}: missing top-level "# " title`);
  if (!lines.some((line) => /^## Purpose\s*$/.test(line))) fail(`${spec}: missing "## Purpose"`);
  if (!lines.some((line) => /^## Requirements\s*$/.test(line))) fail(`${spec}: missing "## Requirements"`);

  let requirement = null;
  let scenario = null;
  const closeScenario = () => {
    if (!scenario) return;
    if (!scenario.when) fail(`${spec}: scenario "${scenario.name}" has no **WHEN** line`);
    if (!scenario.then) fail(`${spec}: scenario "${scenario.name}" has no **THEN** line`);
    scenario = null;
  };
  const closeRequirement = () => {
    closeScenario();
    if (requirement && requirement.scenarios === 0) {
      fail(`${spec}: requirement "${requirement.name}" has no "#### Scenario:"`);
    }
    requirement = null;
  };
  for (const line of lines) {
    if (/^#{1,3} /.test(line)) closeRequirement();
    else if (/^#### /.test(line)) closeScenario();
    const requirementMatch = /^### Requirement:\s*(.*)$/.exec(line);
    if (requirementMatch) {
      requirement = { name: requirementMatch[1], scenarios: 0 };
      requirements += 1;
      continue;
    }
    const scenarioMatch = /^#### Scenario:\s*(.*)$/.exec(line);
    if (scenarioMatch) {
      if (requirement) requirement.scenarios += 1;
      else fail(`${spec}: scenario "${scenarioMatch[1]}" is outside a requirement`);
      scenario = { name: scenarioMatch[1], when: false, then: false };
      scenarios += 1;
      continue;
    }
    if (scenario) {
      if (line.includes('**WHEN**')) scenario.when = true;
      if (line.includes('**THEN**')) scenario.then = true;
    }
  }
  closeRequirement();
}

// Relative links resolve in this repository or are recorded as pinned external references.
for (const file of [...specs, toPosix(relative(root, sourcePath))]) {
  const text = readFileSync(join(root, file), 'utf8');
  for (const [, rawTarget] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(rawTarget) || rawTarget.startsWith('#')) continue;
    const target = decodeURIComponent(rawTarget.split('#')[0]);
    if (existsSync(join(root, dirname(file), target))) continue;
    const repositoryPath = posix.normalize(posix.join(posix.dirname(file), target));
    if (!externalReferences.has(repositoryPath)) {
      fail(`${file}: link ${rawTarget} resolves to missing ${repositoryPath}, which SOURCE.md does not record as an external reference`);
    }
  }
}

// Byte comparison with the pinned reference commit.
const referenceRepository = process.env.GOAL_REFERENCE_REPOSITORY;
if (referenceRepository) {
  for (const [extracted, { original }] of rows) {
    if (!existsSync(join(root, extracted))) continue;
    let pinned;
    try {
      pinned = execFileSync('git', ['-C', referenceRepository, 'show', `${REFERENCE_COMMIT}:${original}`], {
        maxBuffer: 64 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error) {
      fail(`${extracted}: cannot read ${original} at ${REFERENCE_COMMIT}: ${String(error.stderr ?? error.message).trim()}`);
      continue;
    }
    if (!pinned.equals(readFileSync(join(root, extracted)))) {
      fail(`${extracted}: bytes differ from ${original} at ${REFERENCE_COMMIT}`);
    }
  }
}

const summary = { specs: specs.length, requirements, scenarios, referenceCompared: Boolean(referenceRepository) };
if (failures.length > 0) {
  console.error(`check-specs failed with ${failures.length} problem(s):`);
  for (const failure of failures) console.error(`- ${failure}`);
  console.error(JSON.stringify(summary));
  process.exit(1);
}
console.log(JSON.stringify(summary));
