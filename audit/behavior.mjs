/** Original-versus-standalone behavior comparison. Runs the same Plain Goal Direct checks (test/routing.test.mjs through the real
 * goalWorkflow on an ephemeral Temporal server; test/acp.test.mjs and test/routes.test.mjs through the real Claude ACP adapter; test/host.test.mjs
 * offline admission, provider selection and Codex resolution) once against this repository
 * and once against the reference package, and requires every scenario to pass on both sides. Writes behavior.json to GOAL_BEHAVIOR_OUT
 * (default: a new temporary directory).
 * Usage: GOAL_REFERENCE_REPOSITORY=../openspec-temporal npm run behavior   (or GOAL_REFERENCE_ROOT=<built packages/pipeline>) */
import assert from 'node:assert/strict';
import {spawnSync,execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {referenceRoot,REFERENCE_COMMIT} from './reference.mjs';

const repository=fileURLToPath(new URL('..',import.meta.url));
const out=process.env.GOAL_BEHAVIOR_OUT??mkdtempSync(join(tmpdir(),'goal-loop-behavior-'));
const roots={standalone:repository,reference:referenceRoot()};
const files=['test/routing.test.mjs','test/acp.test.mjs','test/routes.test.mjs','test/host.test.mjs'];

/** Per-scenario outcomes from the node:test TAP reporter. */
function run(root){
 const env={...process.env,GOAL_IMPLEMENTATION_ROOT:root};delete env.PIPELINE_WRITER_LOCK_FDS;
 const child=spawnSync(process.execPath,['--test','--test-concurrency=1','--test-reporter=tap',...files],{cwd:repository,env,encoding:'utf8',maxBuffer:1<<28});
 const scenarios=[...child.stdout.matchAll(/^(?:# Subtest: .*\n)?(not ok|ok) \d+ - (.+?)(?: # (SKIP|TODO).*)?$/gm)].map(match=>({name:match[2],outcome:match[3]?match[3].toLowerCase():match[1]==='ok'?'pass':'fail'}));
 return {exit:child.status,scenarios};
}
const results=Object.fromEntries(Object.entries(roots).map(([side,root])=>{const value=run(root);console.log(side,'exit',value.exit,'scenarios',value.scenarios.length,'failed',value.scenarios.filter(row=>row.outcome==='fail').map(row=>row.name));return [side,value];}));
const names=[...new Set(Object.values(results).flatMap(value=>value.scenarios.map(row=>row.name)))];
const table=names.map(name=>({name,...Object.fromEntries(Object.entries(results).map(([side,value])=>[side,value.scenarios.find(row=>row.name===name)?.outcome??'missing']))}));
// A check skipped on the reference covers a standalone-only boundary (settings of arrangements the standalone does not include).
const standaloneOnly=table.filter(row=>row.reference==='skip'),differing=table.filter(row=>row.standalone!==row.reference&&row.reference!=='skip');
writeFileSync(join(out,'behavior.json'),JSON.stringify({referenceCommit:REFERENCE_COMMIT,standaloneCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:repository,encoding:'utf8'}).trim(),
 standaloneClean:execFileSync('git',['status','--porcelain'],{cwd:repository,encoding:'utf8'}).trim()==='',files,exit:{standalone:results.standalone.exit,reference:results.reference.exit},scenarios:table,standaloneOnly,differing},null,2)+'\n');
console.log('scenarios',table.length,'| differing',differing.length,'| results',join(out,'behavior.json'));
assert.equal(differing.length,0,'outcomes differ: '+JSON.stringify(differing));
assert.ok(table.every(row=>row.standalone==='pass'),'not every scenario passes');
