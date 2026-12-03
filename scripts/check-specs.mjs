#!/usr/bin/env node
// Check local specification structure and links.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const openspecDir = join(root, 'openspec');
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


const specs = specFiles(join(openspecDir, 'specs')).map((path) => toPosix(relative(root, path)));

// Structure of each local requirement and scenario.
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

// Relative specification links must resolve in this repository.
for (const file of specs) {
  const text = readFileSync(join(root, file), 'utf8');
  for (const [, rawTarget] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(rawTarget) || rawTarget.startsWith('#')) continue;
    const target = decodeURIComponent(rawTarget.split('#')[0]);
    if (existsSync(join(root, dirname(file), target))) continue;
    const repositoryPath = posix.normalize(posix.join(posix.dirname(file), target));
    fail(`${file}: link ${rawTarget} resolves to missing ${repositoryPath}`);
  }
}

const summary = { specs: specs.length, requirements, scenarios };
if (failures.length > 0) {
  console.error(`check-specs failed with ${failures.length} problem(s):`);
  for (const failure of failures) console.error(`- ${failure}`);
  console.error(JSON.stringify(summary));
  process.exit(1);
}
console.log(JSON.stringify(summary));
