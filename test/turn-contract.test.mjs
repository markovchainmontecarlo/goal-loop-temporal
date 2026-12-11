// Local prompt, tool and session contracts through scripted Claude and Codex adapters.
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runScenario,promptText,isRoleRequest,repository,capabilityHost,previewHost,planningHost} from './turn-harness.mjs';
import test from 'node:test';

const run=mkdtempSync(join(tmpdir(),'goal-loop-turn-contract-'));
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

 // Optional host routes. Each turn loads the route's goal tools so their definitions reach the model.
 {name:'targetless-capability-assessment',host:capabilityHost,tools:capabilityTools,script:{assess:[[loadTools(capabilityTools),{tool:'mcp__goal__read_workspace',input:{path:'HANDOFF.md'}},{tool:'mcp__goal__inventory_status',input:{}},{tool:'mcp__goal__submit_report',input:continueReport},{text:'Report submitted.'}]]},turns:[{request:initial}]},
 {name:'targetless-capability-work',host:capabilityHost,tools:['inventory_status','record_delivery','command','write_handoff','submit_report'],script:{work:[[loadTools(['inventory_status','record_delivery','command','write_handoff','submit_report']),{tool:'mcp__goal__record_delivery',input:{item:'crate-1'}},{tool:'mcp__goal__submit_report',input:workReport},{text:'Report submitted.'}]]},turns:[{request:{role:'work',iteration:2,workRounds:2,workRoundsUsed:1,finalAssessment:false,assessment:priorAssessment,messages,messageSequence:1}}]},
 // Check preview tool exposure; routes.test.mjs exercises its process lifecycle.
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
const resultOf=row=>({state:row.state,role:row.role,kind:row.kind,reason:row.reason,report:row.report,continuity:row.evidence?.continuity,checkpointed:!!row.checkpoint});
const reruns=[];
async function capture(root,scenario){
 const {results,bodies,acp,reruns:count}=await runScenario(root,run,{turns:scenario.turns,script:scenario.script,host:scenario.host});
 if(count)reruns.push({scenario:scenario.name,root,reruns:count});
 return {results:results.map(resultOf),bodies:bodies.filter(isRoleRequest).map(normalizeBody),acp:normalizeAcp(acp)};
}
for(const scenario of scenarios){
 test('turn contract: '+scenario.name,async()=>{
  const captured=await capture(repository,scenario);
  const {bodies,acp,results:turns}=captured;
  assert.ok(bodies.length,'role prompt reached the model');
  assert.ok(turns.every(turn=>turn.state==='complete'),'all scripted reports accepted');
  const expected=scenario.tools?.map(name=>'mcp__goal__'+name)??goalTools;
  const names=new Set(bodies.flatMap(body=>(body.tools??[]).filter(tool=>tool.name.startsWith('mcp__goal__')).map(tool=>tool.name)));
  assert.deepEqual([...names].sort(),[...expected].sort());
  assert.ok(!bodies[0].tools.some(tool=>tool.name==='Bash'),'native Bash does not bypass host effects');
  if(['continuing-assessment','post-rollover-assessment'].includes(scenario.name)){
   assert.ok(acp.some(message=>message.method==='session/load'));
   assert.ok(turns[1].continuity?.resumed,'acknowledged assessor resumes');
  }
  const prompts=bodies.map(promptText);
  for(const prompt of prompts)assert.doesNotMatch(prompt,/Goal Development|selected preparation stage|planned Direct Goal/,'plain-loop instructions do not promise unsupported stages');
  if(scenario.name==='continuing-assessment')assert.match(prompts.at(-1),/Latest work round’s retained evidence: \/[^\n]+/,'completed worker evidence has an absolute path for the checker');
  if(scenario.name==='assessment-after-interrupted-work')assert.ok(prompts.some(text=>text.includes(uncertain.id)&&text.includes('Worker lost during work')));
  if(scenario.turns[0].request.role==='work'){
   const prompt=prompts[0];
   assert.match(prompt,/## Current assignment\nImplement slugify\./);
   assert.ok(!prompt.includes(priorAssessment.progress),'the assignment omits internal assessment commentary');
   assert.doesNotMatch(prompt,/Use focused checks|Verify the completed result|later verification stage|the assessor/i);
   assert.match(prompt,/Continue working to advance any remaining requirement\. Submit your report when the assignment is complete\.\nSubmit the required report/);
  }
  if(scenario.name==='work-with-messages')assert.ok(prompts.some(text=>text.includes(messages[0].text)));
  if(scenario.name==='final-assessment-with-archive')assert.ok(prompts.some(text=>text.includes(archive)&&text.includes('No work round remains')));
 });
}

// Controlled Responses endpoint supplies no report; the runtime must reject the turn.
const codexScenarios=[
 {name:'codex-initial-assessment',turns:[{request:initial}]},
 {name:'codex-work-with-messages',turns:[{request:{role:'work',iteration:2,workRounds:2,workRoundsUsed:1,finalAssessment:false,assessment:priorAssessment,messages,messageSequence:1}}]},
];
for(const scenario of codexScenarios){
 test('turn contract: '+scenario.name,async()=>{
  const {results,bodies,acp}=await runScenario(repository,run,{turns:scenario.turns,codex:true});
  assert.ok(results.every(turn=>turn.state==='incomplete'&&turn.kind==='invalid-output'),'controlled endpoint supplies no report');
  assert.ok(bodies.length,'Responses request reached endpoint');
  const prompt=bodies[0].input.at(-1).content[0].text;
  const sent=acp.find(row=>row.message?.method==='session/prompt').message.params.prompt[0].text;
  assert.equal(prompt,sent,'complete prompt reaches selected provider');
  assert.ok(prompt.startsWith(scenario.turns[0].request.role==='assess'?'You are the independent assessment agent':'Complete the full remaining assignment in the confirmed Goal'));
 });
}
