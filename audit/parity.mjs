/** Prompt, tool-surface and session-control parity oracle. Drives the same goalWorkflowTurn sequences through this repository and the
 * reference package, each through the real Claude ACP adapter against the scripted model on the default session policy (and, for the
 * Codex route, through the pinned patched Codex adapter against a controlled Responses endpoint), and compares
 *  - every Anthropic Messages request the adapter sent for the role conversation: system prompt, the worker or assessor prompt, tool
 *    definitions (including the goal MCP tools the model loads through ToolSearch) and model settings;
 *  - every ACP JSON-RPC message the runtime sent the adapter: initialize, session/new or session/load (MCP servers, Claude session _meta
 *    with tool aliases and disallowed tools), configuration options (model, effort, mode) and session/prompt;
 *  - each turn's host result, including session continuity.
 * Normalized: metadata.user_id (random device and session identity), ACP session IDs, and the per-turn loopback bridge port and
 * credential. Then it proves the comparison detects a one-byte prompt change and that the replaced example's prompts are absent.
 * Writes parity.json, the rendered prompts and the ACP captures to GOAL_PARITY_OUT (default: a new temporary directory).
 * Usage: GOAL_REFERENCE_REPOSITORY=../openspec-temporal npm run parity   (or GOAL_REFERENCE_ROOT=<built packages/pipeline>) */
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,readFileSync,writeFileSync,symlinkSync,mkdtempSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runScenario,promptText,isRoleRequest,repository,capabilityHost,previewHost,planningHost} from '../test/turn-harness.mjs';
import {referenceRoot,REFERENCE_COMMIT} from './reference.mjs';

const sha=value=>createHash('sha256').update(value).digest('hex');
const run='/tmp/goal-loop-parity-run';
const out=process.env.GOAL_PARITY_OUT??mkdtempSync(join(tmpdir(),'goal-loop-parity-'));
mkdirSync(join(out,'prompts'),{recursive:true});mkdirSync(join(out,'acp'),{recursive:true});
const reference=referenceRoot(),roots={standalone:repository,reference};

// 1. Files carried verbatim from the reference package.
const verbatim=['src/goal-workflow.ts','src/preview-browser.mjs','src/host-capabilities.mjs','scripts/patch-codex-acp.mjs','src/goal-workflow-prompts.mjs','src/agent-report.mjs','src/agent-tool-bridge.mjs','src/agent-acp.mjs','src/agent-settings.mjs','src/host-process.mjs','src/engineering-guidance.mjs','src/goal-documents.mjs','src/goal-effect-evidence.mjs','src/provider-limit.mjs','src/provider-wait.ts','src/native-attempt.ts','src/authoring-artifacts.mjs','src/authoring-process.ts','src/authoring-contract.ts','src/authoring-sources.mjs','src/runtime-capability.ts','src/native-lock.py','src/queue.ts','tools/activity-options.mjs','docs/engineering-principles.md'];
const files=verbatim.map(path=>({path,standalone:sha(readFileSync(join(repository,path))),reference:sha(readFileSync(join(reference,path)))}));
for(const row of files)assert.equal(row.standalone,row.reference,row.path+' differs from the reference');

// 2. Turn scenarios. Each scripted turn loads the goal MCP tools through ToolSearch, so their definitions reach the model, then reports.
const goalTools=['mcp__goal__command','mcp__goal__write_handoff','mcp__goal__submit_report'];
const load={tool:'ToolSearch',input:{query:'select:'+goalTools.join(','),max_results:3}};
const continueReport={decision:'continue',achieved:[],remaining:['slugify is not implemented'],progress:'Baseline only.',scope:{withinScope:true,concerns:[]},effects:[],nextWork:'Implement slugify.',assumptions:[],authority:null,wait:null};
const workReport={outcome:'no-progress',summary:'No change made.',contribution:'None.',verification:[],assumptions:[]};
const turn=report=>[load,{tool:'mcp__goal__submit_report',input:report},{text:'Report submitted.'}];
const loadTools=names=>({tool:'ToolSearch',input:{query:'select:'+names.map(name=>'mcp__goal__'+name).join(','),max_results:names.length}});
const capabilityTools=['list_workspace','search_workspace','read_workspace','inventory_status','command','write_handoff','submit_report'];
const priorAssessment={...continueReport,progress:'Baseline: tests fail.'};
const priorWork={outcome:'progressed',summary:'Implemented slugify.',contribution:'slugify normalizes titles.',verification:[{claim:'Tests pass.',observationIds:['obs-2']}],assumptions:[]};
const messages=[{messageId:'m1',sequence:1,text:'Keep the change inside src/slugify.js.'}];
const initial={role:'assess',iteration:1,workRounds:2,workRoundsUsed:0,finalAssessment:false,messages:[],messageSequence:0};
const later={role:'assess',iteration:3,workRounds:2,workRoundsUsed:1,finalAssessment:false,assessment:priorAssessment,work:priorWork,review:{workflowId:'goal-parity',runId:'run-parity',activityId:'2',attempt:1},messages,messageSequence:1};
const uncertain={id:'run-parity/2/1:native-turn',tool:'native-turn',args:{target:join(run,'target')},reason:'Unacknowledged turn'};
const archive='evidence/archived/rollover.json';
const scenarios=[
 {name:'initial-assessment',script:{assess:[turn(continueReport)]},turns:[{request:initial}]},
 {name:'continuing-assessment',script:{assess:[turn(continueReport),turn(continueReport)]},turns:[{request:initial},{request:later,identity:{workflowId:'goal-parity',runId:'run-parity',activityId:'3',attempt:1}}]},
 {name:'work-with-messages',script:{work:[turn(workReport)]},turns:[{request:{role:'work',iteration:2,workRounds:2,workRoundsUsed:1,finalAssessment:false,assessment:priorAssessment,messages,messageSequence:1}}]},
 {name:'assessment-after-interrupted-work',script:{assess:[turn({...continueReport,effects:[{id:uncertain.id,state:'uncertain',observationIds:[],explanation:'Not observed.'}]})]},turns:[{request:{role:'assess',iteration:3,workRounds:2,workRoundsUsed:1,finalAssessment:false,assessment:priorAssessment,workFailure:'Worker lost during work',review:{workflowId:'goal-parity',runId:'run-parity',activityId:'2',attempt:1,incomplete:'Worker lost during work'},effects:[uncertain],failures:[{iteration:2,workRound:1,stage:'work',reason:'Work incomplete (interrupted): Worker lost during work'}],messages,messageSequence:1}}]},
 {name:'final-assessment-with-archive',script:{assess:[turn(continueReport)]},turns:[{request:{role:'assess',iteration:5,workRounds:2,workRoundsUsed:2,finalAssessment:true,assessment:priorAssessment,work:priorWork,review:{workflowId:'goal-parity',runId:'run-parity',activityId:'4',attempt:1},archive,messages,messageSequence:1}}]},
 // After Continue-As-New the next run carries the assessor checkpoint and the archived rollover state.
 {name:'post-rollover-assessment',script:{assess:[turn(continueReport),turn(continueReport)]},turns:[{request:initial},{request:{...later,archive,review:undefined},identity:{workflowId:'goal-parity',runId:'run-rolled',activityId:'1',attempt:1}}]},

 // Restored host routes. Each turn loads the route's goal tools so their definitions reach the model.
 {name:'targetless-capability-assessment',host:capabilityHost,tools:capabilityTools,script:{assess:[[loadTools(capabilityTools),{tool:'mcp__goal__read_workspace',input:{path:'HANDOFF.md'}},{tool:'mcp__goal__inventory_status',input:{}},{tool:'mcp__goal__submit_report',input:continueReport},{text:'Report submitted.'}]]},turns:[{request:initial}]},
 {name:'targetless-capability-work',host:capabilityHost,tools:['inventory_status','record_delivery','command','write_handoff','submit_report'],script:{work:[[loadTools(['inventory_status','record_delivery','command','write_handoff','submit_report']),{tool:'mcp__goal__record_delivery',input:{item:'crate-1'}},{tool:'mcp__goal__submit_report',input:workReport},{text:'Report submitted.'}]]},turns:[{request:{role:'work',iteration:2,workRounds:2,workRoundsUsed:1,finalAssessment:false,assessment:priorAssessment,messages,messageSequence:1}}]},
 // The preview tool's result carries a fresh port and browser endpoint, so the oracle compares its definition and prompts; test/routes.test.mjs opens it.
 {name:'preview-work',host:previewHost,tools:['open_preview','command','write_handoff','submit_report'],script:{work:[[loadTools(['open_preview','command','write_handoff','submit_report']),{tool:'mcp__goal__submit_report',input:workReport},{text:'Report submitted.'}]]},turns:[{request:{role:'work',iteration:2,workRounds:2,workRoundsUsed:1,finalAssessment:false,assessment:priorAssessment,messages,messageSequence:1}}]},
 {name:'designated-planning-assessment',host:planningHost,script:{assess:[[load,{tool:'mcp__goal__submit_report',input:continueReport},{tool:'Write',input:{file_path:join(run,'planning','PLAN.md'),content:'# Plan\n\n- Implement slugify in src/slugify.js.\n'}},{tool:'mcp__goal__submit_report',input:continueReport},{text:'Report submitted.'}]]},turns:[{request:initial}]},
];

const normalizeBody=body=>({...body,metadata:undefined});
/** ACP messages the runtime sent, with per-process identities replaced by stable placeholders. */
function normalizeAcp(rows){
 const sessions=new Map(),label=id=>{if(!sessions.has(id))sessions.set(id,'<session-'+sessions.size+'>');return sessions.get(id);};
 for(const {message} of rows){const id=message?.result?.sessionId;if(typeof id==='string')label(id);}
 return rows.filter(row=>row.direction==='client-to-agent').map(({message})=>JSON.parse(JSON.stringify(message,(key,value)=>{
  if(key==='sessionId'&&typeof value==='string')return label(value);
  if(typeof value!=='string')return value;
  return value.replace(/http:\/\/127\.0\.0\.1:\d+/g,'http://127.0.0.1:<port>').replace(/Bearer [0-9a-f]{32,}/g,'Bearer <credential>');
 })));
}
/** Where two serialized values first differ, computed only for a failed comparison. */
function difference(a,b){
 const left=JSON.stringify(a),right=JSON.stringify(b),length=Math.min(left.length,right.length);let n=0;
 while(n<length&&left[n]===right[n])n++;
 return `byte ${n} (lengths ${left.length}, ${right.length}):\n  standalone …${left.slice(Math.max(0,n-160),n+160)}\n  reference  …${right.slice(Math.max(0,n-160),n+160)}`;
}
const resultOf=row=>({state:row.state,role:row.role,kind:row.kind,reason:row.reason,report:row.report,continuity:row.evidence?.continuity,checkpointed:!!row.checkpoint});
const reruns=[];
async function capture(root,scenario){
 const {results,bodies,acp,reruns:count}=await runScenario(root,run,{turns:scenario.turns,script:scenario.script,host:scenario.host});
 if(count)reruns.push({scenario:scenario.name,root,reruns:count});
 return {results:results.map(resultOf),bodies:bodies.filter(isRoleRequest).map(normalizeBody),acp:normalizeAcp(acp)};
}
const same=(left,right)=>JSON.stringify(left)===JSON.stringify(right);
const results=[];
for(const scenario of scenarios){
 const side={};for(const [name,root] of Object.entries(roots))side[name]=await capture(root,scenario);
 const {bodies,acp,results:turns}=side.standalone;
 const methods=acp.map(message=>message.method??'response');
 const expected=(scenario.tools?.map(name=>'mcp__goal__'+name)??goalTools),definitions=new Map();for(const body of bodies)for(const tool of body.tools??[])if(tool.name.startsWith('mcp__goal__'))definitions.set(tool.name,{description:tool.description,input_schema:tool.input_schema});
 const sessionRequests=acp.filter(message=>['session/new','session/load'].includes(message.method));
 const row={scenario:scenario.name,
  identicalMessagesRequests:same(bodies,side.reference.bodies),identicalAcpMessages:same(acp,side.reference.acp),identicalResults:same(turns,side.reference.results),
  messagesRequests:bodies.length,acpMethods:methods,results:turns,
  prompts:scenario.turns.map((_,index)=>{const prompts=[...new Set(bodies.map(promptText))];return prompts[index]&&{sha256:sha(prompts[index]),bytes:Buffer.byteLength(prompts[index])};}),
  session:sessionRequests.map(message=>({method:message.method,mcpServers:message.params.mcpServers,_meta:message.params._meta})),
  configuration:acp.filter(message=>message.method==='session/set_config_option').map(message=>message.params),
  builtinTools:(bodies[0]?.tools??[]).map(tool=>tool.name),goalToolDefinitions:Object.fromEntries(definitions)};
 [...new Set(bodies.map(promptText))].forEach((prompt,index)=>writeFileSync(join(out,'prompts',`${scenario.name}-${index+1}.txt`),prompt));
 writeFileSync(join(out,'acp',scenario.name+'.json'),JSON.stringify({standalone:acp,reference:side.reference.acp},null,2)+'\n');
 assert.ok(row.identicalMessagesRequests,scenario.name+': adapter Messages requests differ at '+(row.identicalMessagesRequests||difference(bodies,side.reference.bodies)));
 assert.ok(row.identicalAcpMessages,scenario.name+': ACP messages differ at '+(row.identicalAcpMessages||difference(acp,side.reference.acp)));
 assert.ok(row.identicalResults,scenario.name+': turn results differ at '+(row.identicalResults||difference(turns,side.reference.results)));
 assert.ok(!row.builtinTools.includes('Bash'),scenario.name+': native Bash reached the model');
 assert.deepEqual(Object.keys(row.goalToolDefinitions).sort(),[...expected].sort(),scenario.name+': goal tool definitions');
 results.push(row);console.log(scenario.name,'| Messages requests',row.messagesRequests,'| ACP',methods.join(','),'| results',turns.map(row=>row.state+(row.continuity?.resumed?' (resumed)':'')).join(', '));
}
// The default session policy: the assessor's second turn resumes its saved session; the worker starts fresh.
const continuing=results.find(row=>row.scenario==='continuing-assessment');
assert.ok(continuing.results[1].continuity?.resumed&&continuing.acpMethods.includes('session/load'),'continuing assessment did not resume its session');

// The Codex route: the same turns through the pinned patched Codex adapter against a controlled loopback Responses endpoint
// (test/turn-harness.mjs). The endpoint answers without a report, so each turn ends invalid-output on both sides; the comparison covers
// every Responses request (instructions, the full role prompt, tool declarations, model and reasoning settings), the ACP messages and the
// turn result. Normalized additionally: Codex thread, turn, session and installation UUIDs, and the per-request transport client_metadata
// (those identities, turn timestamps and a randomly ordered map), which is replaced by its key set.
const sortKeys=value=>Array.isArray(value)?value.map(sortKeys):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,sortKeys(value[key])])):value;
const uuid=/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
const transport=value=>Array.isArray(value)?value.map(transport):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([key,item])=>[key,key==='client_metadata'?Object.keys(item).sort():transport(item)])):value;
const normalizeCodex=value=>JSON.parse(JSON.stringify(sortKeys(transport(value))).replace(uuid,'<uuid>'));
const codexScenarios=[
 {name:'codex-initial-assessment',turns:[{request:initial}]},
 {name:'codex-work-with-messages',turns:[{request:{role:'work',iteration:2,workRounds:2,workRoundsUsed:1,finalAssessment:false,assessment:priorAssessment,messages,messageSequence:1}}]},
];
for(const scenario of codexScenarios){
 const side={};
 for(const [name,root] of Object.entries(roots)){const {results:turns,bodies,acp}=await runScenario(root,run,{turns:scenario.turns,codex:true});side[name]={results:normalizeCodex(turns.map(resultOf)),bodies:normalizeCodex(bodies),acp:normalizeCodex(normalizeAcp(acp))};}
 const {bodies,acp,results:turns}=side.standalone,prompt=bodies[0]?.input?.at(-1)?.content?.[0]?.text??'';
 const row={scenario:scenario.name,identicalResponsesRequests:same(bodies,side.reference.bodies),identicalAcpMessages:same(acp,side.reference.acp),identicalResults:same(turns,side.reference.results),
  responsesRequests:bodies.length,acpMethods:acp.map(message=>message.method??'response'),results:turns,prompt:{sha256:sha(prompt),bytes:Buffer.byteLength(prompt)},
  session:acp.filter(message=>message.method==='session/new').map(message=>({cwd:message.params.cwd,mcpServers:message.params.mcpServers})),
  configuration:acp.filter(message=>message.method==='session/set_config_option').map(message=>message.params),
  toolDeclarations:(bodies[0]?.input?.find(item=>item.type==='additional_tools')?.tools??[]).map(group=>({namespace:group.name,tools:group.tools?.map(tool=>tool.name)}))};
 writeFileSync(join(out,'prompts',scenario.name+'-1.txt'),prompt);
 writeFileSync(join(out,'acp',scenario.name+'.json'),JSON.stringify({standalone:acp,reference:side.reference.acp,responses:{standalone:bodies,reference:side.reference.bodies}},null,2)+'\n');
 assert.ok(bodies.length,scenario.name+': no Responses request reached the endpoint');
 assert.ok(prompt.startsWith(scenario.turns[0].request.role==='assess'?'You are the independent assessment agent':'Work toward the confirmed goal'),scenario.name+': role prompt not found');
 assert.ok(row.identicalResponsesRequests,scenario.name+': Responses requests differ at '+(row.identicalResponsesRequests||difference(bodies,side.reference.bodies)));
 assert.ok(row.identicalAcpMessages,scenario.name+': ACP messages differ at '+(row.identicalAcpMessages||difference(acp,side.reference.acp)));
 assert.ok(row.identicalResults,scenario.name+': turn results differ at '+(row.identicalResults||difference(turns,side.reference.results)));
 results.push(row);console.log(scenario.name,'| Responses requests',row.responsesRequests,'| ACP',row.acpMethods.join(','),'| results',turns.map(row=>row.state+' '+row.kind).join(', '));
}

// 3. Live steering text forwarded to an active session.
const steering=await Promise.all(Object.values(roots).map(async root=>(await import(pathToFileURL(join(root,'dist/src/goal-workflow-provider.mjs')).href)).steeringText(messages[0])));
assert.equal(steering[0],steering[1]);

// 4. Drift detection: one changed byte in the assessor prompt is caught at the adapter and ACP boundaries.
const mutated=mkdtempSync(join(tmpdir(),'goal-mutated-'));
for(const name of ['package.json','dist','docs'])cpSync(join(repository,name),join(mutated,name),{recursive:true});symlinkSync(join(repository,'node_modules'),join(mutated,'node_modules'));
const promptsFile=join(mutated,'dist/src/goal-workflow-prompts.mjs'),source=readFileSync(promptsFile,'utf8');
assert.ok(source.includes('You did not do the work;'));writeFileSync(promptsFile,source.replace('You did not do the work;','You did not do the work,'));
const drifted=await capture(mutated,scenarios[0]),baseline=await capture(reference,scenarios[0]);
const driftDetected={messages:!same(drifted.bodies,baseline.bodies),acp:!same(drifted.acp,baseline.acp)};
assert.ok(driftDetected.messages&&driftDetected.acp,'one-byte drift was not detected');
// The prompts of the example this repository replaced (477c5da) do not reach the model.
const previous=execFileSync('git',['show','477c5daba7f041e60d62185080a294e9f76af4c8:prompts/assess.md'],{cwd:repository,encoding:'utf8'}).trim();
const initialPrompt=readFileSync(join(out,'prompts','initial-assessment-1.txt'),'utf8');
const previousPromptAbsent=!initialPrompt.includes(previous.split('\n').find(line=>line.trim().length>40));
assert.ok(previousPromptAbsent,'the replaced example prompt reached the model');

const report={referenceCommit:REFERENCE_COMMIT,standaloneCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:repository,encoding:'utf8'}).trim(),
 standaloneClean:execFileSync('git',['status','--porcelain'],{cwd:repository,encoding:'utf8'}).trim()==='',
 adapter:JSON.parse(readFileSync(join(repository,'node_modules/@agentclientprotocol/claude-agent-acp/package.json'),'utf8')).version,
 normalized:['Messages metadata.user_id','ACP sessionId','bridge loopback port','bridge bearer credential','Codex UUIDs and per-request client_metadata values'],verbatimFiles:files,scenarios:results,startupReruns:reruns,
 steering:{identical:true,sha256:sha(steering[0])},driftDetection:{oneByteAssessorPromptChange:driftDetected,previousExamplePromptAbsent:previousPromptAbsent}};
writeFileSync(join(out,'parity.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report.driftDetection),'| verbatim files',files.length,'identical | results',join(out,'parity.json'));
