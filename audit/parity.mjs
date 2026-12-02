/** Prompt and tool-surface parity oracle. Drives the same goalWorkflowTurn requests through this repository and the reference package,
 * each through the real Claude ACP adapter against the scripted model, and compares every Anthropic Messages request the adapter sent:
 * system prompt, the worker or assessor prompt, tool definitions (including the goal MCP tools the model loads through ToolSearch) and
 * model settings. Only metadata.user_id (a random device and session identity) is normalized. Then it proves the comparison detects a
 * one-byte prompt change. Writes audit/results/parity.json and the rendered prompts under audit/results/prompts/.
 * Usage: GOAL_REFERENCE_REPOSITORY=../openspec-temporal npm run parity   (or GOAL_REFERENCE_ROOT=<built packages/pipeline>) */
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,readFileSync,writeFileSync,symlinkSync,mkdtempSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {prepare,runTurn,promptText,toolSurface,repository} from './turn-harness.mjs';
import {referenceRoot,REFERENCE_COMMIT} from './reference.mjs';

const sha=value=>createHash('sha256').update(value).digest('hex');
const run='/tmp/goal-loop-parity-run';
const reference=referenceRoot(),roots={standalone:repository,reference};

// 1. Files carried verbatim from the reference package.
const verbatim=['src/goal-workflow.ts','src/goal-workflow-prompts.mjs','src/agent-report.mjs','src/agent-tool-bridge.mjs','src/agent-acp.mjs','src/agent-settings.mjs','src/host-process.mjs','src/engineering-guidance.mjs','src/goal-documents.mjs','src/goal-effect-evidence.mjs','src/provider-limit.mjs','src/provider-wait.ts','src/native-attempt.ts','src/authoring-artifacts.mjs','src/authoring-process.ts','src/authoring-contract.ts','src/authoring-sources.mjs','src/runtime-capability.ts','src/native-lock.py','src/queue.ts','tools/activity-options.mjs','docs/engineering-principles.md'];
const files=verbatim.map(path=>({path,standalone:sha(readFileSync(join(repository,path))),reference:sha(readFileSync(join(reference,path)))}));
for(const row of files)assert.equal(row.standalone,row.reference,row.path+' differs from the reference');

// 2. Turn scenarios. Each script loads the goal MCP tools through ToolSearch, so their definitions reach the model, then reports.
const load={tool:'ToolSearch',input:{query:'select:mcp__goal__command,mcp__goal__write_handoff,mcp__goal__submit_report',max_results:3}};
const continueReport={decision:'continue',achieved:[],remaining:['slugify is not implemented'],progress:'Baseline only.',scope:{withinScope:true,concerns:[]},effects:[],nextWork:'Implement slugify.',assumptions:[],authority:null,wait:null};
const workReport={outcome:'no-progress',summary:'No change made.',contribution:'None.',verification:[],assumptions:[]};
const assess=report=>({assess:[[load,{tool:'mcp__goal__submit_report',input:report},{text:'Report submitted.'}]]});
const priorAssessment={...continueReport,achieved:[],remaining:['slugify is not implemented'],progress:'Baseline: tests fail.'};
const priorWork={outcome:'progressed',summary:'Implemented slugify.',contribution:'slugify normalizes titles.',verification:[{claim:'Tests pass.',observationIds:['obs-2']}],assumptions:[]};
const messages=[{messageId:'m1',sequence:1,text:'Keep the change inside src/slugify.js.'}];
const scenarios=[
 {name:'initial-assessment',script:assess(continueReport),request:{role:'assess',iteration:1,workRounds:2,workRoundsUsed:0,finalAssessment:false,messages:[],messageSequence:0}},
 {name:'work-with-messages',script:{work:[[load,{tool:'mcp__goal__submit_report',input:workReport},{text:'Report submitted.'}]]},request:{role:'work',iteration:2,workRounds:2,workRoundsUsed:1,finalAssessment:false,assessment:priorAssessment,messages,messageSequence:1}},
 {name:'assessment-after-interrupted-work',script:assess({...continueReport,effects:[{id:'run-parity/2/1:native-turn',state:'uncertain',observationIds:[],explanation:'Not observed.'}]}),request:{role:'assess',iteration:3,workRounds:2,workRoundsUsed:1,finalAssessment:false,assessment:priorAssessment,workFailure:'Worker lost during work',review:{workflowId:'goal-parity',runId:'run-parity',activityId:'2',attempt:1,incomplete:'Worker lost during work'},effects:[{id:'run-parity/2/1:native-turn',tool:'native-turn',args:{target:join(run,'target')},reason:'Unacknowledged turn'}],failures:[{iteration:2,workRound:1,stage:'work',reason:'Work incomplete (interrupted): Worker lost during work'}],messages,messageSequence:1}},
 {name:'final-assessment-with-archive',script:assess(continueReport),request:{role:'assess',iteration:5,workRounds:2,workRoundsUsed:2,finalAssessment:true,assessment:priorAssessment,work:priorWork,review:{workflowId:'goal-parity',runId:'run-parity',activityId:'4',attempt:1},archive:'evidence/archived/rollover.json',messages,messageSequence:1}},
];
const normalize=body=>({...body,metadata:undefined});
const difference=(a,b)=>{const left=JSON.stringify(a),right=JSON.stringify(b);let n=0;while(left[n]===right[n])n++;return `byte ${n}:\n  standalone …${left.slice(n-160,n+160)}\n  reference  …${right.slice(n-160,n+160)}`;};
const role=bodies=>bodies.filter(body=>body.stream&&/You are the independent assessment agent|Work toward the confirmed goal/.test(promptText(body)));
async function capture(root,scenario){
 const {result,bodies}=await runTurn(root,prepare(run),{request:scenario.request,script:scenario.script});
 return {result:{state:result.state,role:result.role,kind:result.kind,reason:result.reason,report:result.report},bodies:role(bodies).map(normalize)};
}
mkdirSync(join(repository,'audit/results/prompts'),{recursive:true});
const results=[];
for(const scenario of scenarios){
 const side={};for(const [name,root] of Object.entries(roots))side[name]=await capture(root,scenario);
 const first=side.standalone.bodies[0],tools=toolSurface(first).map(tool=>tool.name);
 const loaded=JSON.stringify(side.standalone.bodies[1]?.messages.at(-1)?.content??'');
 const row={scenario:scenario.name,requests:side.standalone.bodies.length,
  identicalRequests:JSON.stringify(side.standalone.bodies)===JSON.stringify(side.reference.bodies),
  identicalResult:JSON.stringify(side.standalone.result)===JSON.stringify(side.reference.result),
  result:side.standalone.result,promptSha256:sha(promptText(first)),promptBytes:Buffer.byteLength(promptText(first)),systemSha256:sha(JSON.stringify(first.system)),
  tools,bashAbsent:!tools.includes('Bash'),goalToolsLoaded:['mcp__goal__command','mcp__goal__write_handoff','mcp__goal__submit_report'].every(name=>loaded.includes(name))};
 writeFileSync(join(repository,'audit/results/prompts',scenario.name+'.txt'),promptText(first));
 assert.ok(row.identicalRequests,scenario.name+': adapter requests differ at '+difference(side.standalone.bodies,side.reference.bodies));assert.ok(row.identicalResult,scenario.name+': turn results differ');
 assert.ok(row.bashAbsent&&row.goalToolsLoaded,scenario.name+': tool surface');
 results.push(row);console.log(scenario.name,'requests',row.requests,'identical',row.identicalRequests,'result',row.result.state,row.result.kind??'');
}

// 3. Live steering text forwarded to an active session.
const steering=await Promise.all(Object.values(roots).map(async root=>(await import(pathToFileURL(join(root,'dist/src/goal-workflow-provider.mjs')).href)).steeringText(messages[0])));
assert.equal(steering[0],steering[1]);

// 4. Drift detection: one changed byte in the assessor prompt is caught at the adapter boundary.
const mutated=mkdtempSync(join(tmpdir(),'goal-mutated-'));
for(const name of ['package.json','dist'])cpSync(join(repository,name),join(mutated,name),{recursive:true});symlinkSync(join(repository,'node_modules'),join(mutated,'node_modules'));
const promptsFile=join(mutated,'dist/src/goal-workflow-prompts.mjs'),source=readFileSync(promptsFile,'utf8');
writeFileSync(promptsFile,source.replace('You did not do the work;','You did not do the work,'));
const drifted=await capture(mutated,scenarios[0]),baseline=await capture(reference,scenarios[0]);
const detected=JSON.stringify(drifted.bodies)!==JSON.stringify(baseline.bodies);assert.ok(detected,'one-byte drift was not detected');
// The prompts of the example this repository replaced (477c5da) are not the reference prompts.
const previous=execFileSync('git',['show','477c5daba7f041e60d62185080a294e9f76af4c8:prompts/assess.md'],{cwd:repository,encoding:'utf8'});
const previousMatches=readFileSync(join(repository,'audit/results/prompts/initial-assessment.txt'),'utf8').includes(previous.trim());

const report={referenceCommit:REFERENCE_COMMIT,standaloneCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:repository,encoding:'utf8'}).trim(),
 adapter:JSON.parse(readFileSync(join(repository,'node_modules/@agentclientprotocol/claude-agent-acp/package.json'),'utf8')).version,
 normalized:['metadata.user_id'],verbatimFiles:files,scenarios:results,steering:{identical:true,sha256:sha(steering[0])},
 driftDetection:{oneByteAssessorPromptChange:detected,previousExampleAssessPromptMatches:previousMatches}};
writeFileSync(join(repository,'audit/results/parity.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report.driftDetection),'verbatim files',files.length,'identical');
