// The documented CLI end to end, as separate processes: `goal init`, `npm run worker -- <run> --script`, then start, status, message,
// watch, cancel, result, inspect and recover against a local Temporal dev server, with the real Claude ACP adapter and the scripted model.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,cpSync,writeFileSync,readFileSync,existsSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {TestWorkflowEnvironment} from '@temporalio/testing';
import {repository} from './turn-harness.mjs';

const temporal=execFileSync('which',['temporal'],{encoding:'utf8'}).trim();
const example=join(repository,'examples','slugify');
const env={...process.env};delete env.PIPELINE_WRITER_LOCK_FDS;

/** A run directory written by `goal init` over a fresh copy of the example workspace and Git target. */
function prepareRun(rounds){
 const base=realpathSync(mkdtempSync(join(tmpdir(),'goal-cli-'))),workspace=join(base,'workspace'),target=join(base,'target'),run=join(base,'run');
 cpSync(join(example,'workspace'),workspace,{recursive:true});cpSync(join(example,'target'),target,{recursive:true});
 const git=(...args)=>execFileSync('git',args,{cwd:target});git('init','-q','-b','main');git('add','-A');git('-c','user.name=Goal Loop Example','-c','user.email=example@goal-loop.invalid','commit','-q','-m','Slugify example baseline');
 const init=goal('init',run,'--workspace',workspace,'--target',target,'--rounds',String(rounds),'--model','claude-sonnet-4-6');
 assert.equal(init.status,0,init.stderr);
 return {base,workspace,target,run};
}
let address;
function goal(...args){
 const child=spawnSync(process.execPath,['dist/src/cli.js',...args],{cwd:repository,env:{...env,...(address?{TEMPORAL_ADDRESS:address}:{})},encoding:'utf8'});
 let json;try{json=JSON.parse(child.stdout);}catch{}
 return {status:child.status,stdout:child.stdout,stderr:child.stderr,json};
}
function worker(run,script){
 const child=spawn(process.execPath,['dist/src/worker.js',run,'--script',script],{cwd:repository,env:{...env,TEMPORAL_ADDRESS:address},stdio:['ignore','pipe','pipe']});
 let output='';child.stdout.on('data',chunk=>output+=chunk);child.stderr.on('data',chunk=>output+=chunk);
 return {child,output:()=>output,stop:async()=>{if(child.exitCode===null){child.kill('SIGINT');await new Promise(resolve=>child.once('exit',resolve));}}};
}
async function until(read,check,label,ms=120000){
 const deadline=Date.now()+ms;
 for(;;){const value=read();if(check(value))return value;if(Date.now()>deadline)throw Error('Timed out waiting for '+label+': '+JSON.stringify(value).slice(0,2000));await sleep(500);}
}

let server;
test.before(async()=>{server=await TestWorkflowEnvironment.createLocal({server:{executable:{type:'existing-path',path:temporal}}});address=server.address;});
test.after(async()=>{await server?.teardown();});

// experience/package-and-cli/exact-start-and-recovery ("Existing execution reference"); architecture/goal-execution-controls/
// exact-start-identity; experience/goal-execution-controls/native-observation-stays-independent-of-queries.
test('start saves the exact execution; watch and result observe the achieved Goal; a second start is refused',async()=>{
 const {run,target}=prepareRun(2),running=worker(run,'achieved');
 try{
  const started=goal('start',run);
  assert.equal(started.status,0,started.stderr);assert.equal(started.json.state,'started');
  const reference=JSON.parse(readFileSync(join(run,'execution.json'),'utf8'));
  assert.deepEqual({workflowId:reference.workflowId,runId:reference.runId,goalChain:reference.goalChain,namespace:reference.namespace,address:reference.address},{workflowId:started.json.workflowId,runId:started.json.runId,goalChain:true,namespace:'default',address});
  assert.equal(reference.goalEvidenceRoot,join(run,'..','workspace','evidence'));
  const again=goal('start',run);
  assert.equal(again.status,1);assert.match(again.stderr,/Execution already started for this run directory/);
  const watched=goal('watch',run);
  assert.equal(watched.status,0,watched.stderr+running.output());assert.equal(watched.json.state,'terminal');assert.equal(watched.json.status,'COMPLETED');
  const result=goal('result',run);
  assert.equal(result.status,0,result.stderr);assert.equal(result.json.state,'achieved');assert.equal(result.json.workRoundsUsed,1);
  assert.equal(goal('status',run).json.phase,'achieved');
  assert.match(execFileSync('git',['log','--format=%s'],{cwd:target,encoding:'utf8'}),/Goal direct work round 1: complete/);
 }finally{await running.stop();}
});

// experience/goal-execution-controls/distinct-message-delivery-facts; architecture/goal-execution-controls/content-bound-update-correlation;
// experience/goal-workflows/explicit-logical-limits-and-cancellation; experience/goal-execution-controls/exact-recovery-and-decision-controls;
// architecture/goal-execution-controls/uncertain-start-recovery; experience/package-and-cli/exact-start-and-recovery ("Matching execution recovered").
test('status, message, cancel and inspect act on the running Goal; recover finds only the exact original start',async()=>{
 const {run,base}=prepareRun(2);
 const script=join(base,'slow-work.json');
 const report={decision:'continue',achieved:[],remaining:['slugify is not implemented'],progress:'Baseline only.',scope:{withinScope:true,concerns:[]},effects:[],nextWork:'Implement slugify.',assumptions:[],authority:null,wait:null};
 writeFileSync(script,JSON.stringify({assess:[[{tool:'mcp__goal__submit_report',input:report},{text:'Report submitted.'}]],work:[[{tool:'mcp__goal__command',input:{command:'sleep 300',timeout:600000}},{text:'Done.'}]]}));
 const running=worker(run,script);
 try{
  const started=goal('start',run,'--workflow-id','goal-cli-controls');
  assert.equal(started.status,0,started.stderr);
  const status=await until(()=>goal('status',run).json,value=>value?.phase==='working','the work phase');
  assert.equal(status.workRoundsUsed,1,'the dispatched work round is counted');assert.equal(status.assessments,1);
  const message=goal('message',run,'m1','Keep the change inside src/slugify.js.');
  assert.equal(message.status,0,message.stderr);assert.deepEqual([message.json.state,message.json.messageId,message.json.sequence],['message-accepted','m1',1]);
  // The same message id and text correlates to the first acknowledgment; changed text under that id is refused.
  assert.equal(goal('message',run,'m1','Keep the change inside src/slugify.js.').json.sequence,1);
  const changed=goal('message',run,'m1','Different text');assert.equal(changed.status,1);assert.match(changed.stderr,/Message Refused/);
  // Recovery of the exact start finds it; another workflow id is missing; a different configuration is refused.
  const recovered=goal('recover',run,'--workflow-id','goal-cli-controls');
  assert.equal(recovered.status,0,recovered.stderr);assert.deepEqual([recovered.json.state,recovered.json.runId,recovered.json.status],['found',started.json.runId,'RUNNING']);
  assert.equal(goal('recover',run,'--workflow-id','goal-cli-absent').json.state,'missing');
  const other=join(base,'other-run');mkdirSync(other);
  for(const name of ['host.json','goal-host.json'])writeFileSync(join(other,name),readFileSync(join(run,name)));
  writeFileSync(join(other,'input.json'),JSON.stringify({...JSON.parse(readFileSync(join(run,'input.json'),'utf8')),bounds:{workRounds:1}}));
  assert.deepEqual(goal('recover',other,'--workflow-id','goal-cli-controls').json,{state:'refused',reason:'Original input mismatch'});
  assert.ok(!existsSync(join(other,'execution.json')),'a refused recovery saves no reference');
  const cancel=goal('cancel',run);
  assert.equal(cancel.status,0,cancel.stderr);assert.equal(cancel.json.state,'cancellation-requested');
  const watched=goal('watch',run);
  assert.equal(watched.json.state,'terminal');assert.equal(watched.json.status,'CANCELLED');
  const result=goal('result',run);assert.equal(result.status,1);assert.match(result.stderr,/cancel/i);
  const inspected=goal('inspect',run);
  assert.equal(inspected.status,0,inspected.stderr);assert.equal(inspected.json.status,'CANCELLED');
  assert.equal(inspected.json.messages.state,'available');assert.deepEqual(inspected.json.messages.messages.map(row=>[row.messageId,row.sequence]),[['m1',1]]);
  assert.ok(['injected','uncertain','next-turn','undelivered'].includes(inspected.json.messages.messages[0].injection));
 }finally{await running.stop();}
});
