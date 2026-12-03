// The documented CLI end to end, as separate processes: `goal init`, `npm run worker -- <run> --script`, then start, status, message,
// watch, cancel, result, inspect and recover against a local Temporal dev server, with the real Claude ACP adapter and the scripted model.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,cpSync,writeFileSync,readFileSync,existsSync,realpathSync,rmSync,readdirSync} from 'node:fs';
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
 const init=goal('init',run,'--workspace',workspace,'--target',target,'--rounds',String(rounds),'--backend','claude:claude-sonnet-4-6:medium');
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

/** The work turns' host tool ledgers (observations.jsonl) under the workspace evidence root. */
function workLedger(root){
 const files=existsSync(root)?readdirSync(root,{recursive:true}).filter(name=>String(name).endsWith('observations.jsonl')):[];
 return files.flatMap(name=>readFileSync(join(root,String(name)),'utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line)));
}

let server;
test.before(async()=>{server=await TestWorkflowEnvironment.createLocal({server:{executable:{type:'existing-path',path:temporal}}});address=server.address;});
test.after(async()=>{await server?.teardown();});

// architecture/goal-workflows/confirmed-goal-admission; architecture/goal-workflows/fresh-role-sessions-and-capabilities ("Native local Goal
// admission", "Scoped canonical planning effects"); experience/agent-access/provider-selection; architecture/agent-access/
// explicit-adapter-provisioning ("Codex runtime home omitted").
test('init writes the supported configurations: targetless capability module, designated planning, preview and ordered Claude/Codex backends',()=>{
 const base=realpathSync(mkdtempSync(join(tmpdir(),'goal-init-'))),workspace=join(base,'workspace'),target=join(base,'target'),files=run=>Object.fromEntries(['host.json','goal-host.json','input.json'].map(name=>[name,JSON.parse(readFileSync(join(run,name),'utf8'))]));
 cpSync(join(example,'workspace'),workspace,{recursive:true});mkdirSync(target);
 const module=join(base,'capabilities.mjs');writeFileSync(module,'export default ()=>({observe:{}});\n');writeFileSync(join(base,'settings.json'),'{"count":3}');
 const targetless=goal('init',join(base,'targetless'),'--workspace',workspace,'--capabilities',module,'--capability-settings',join(base,'settings.json'));
 assert.equal(targetless.status,0,targetless.stderr);
 const t=files(join(base,'targetless'));
 assert.equal(t['goal-host.json'].target,undefined);assert.deepEqual(t['goal-host.json'].capabilities.settings,{count:3});assert.match(t['goal-host.json'].capabilities.sha256,/^[0-9a-f]{64}$/);
 assert.deepEqual(t['host.json'].sources.map(row=>row.id),['workspace']);
 const procedure=join(base,'procedure.md');writeFileSync(procedure,'# Procedure\n\nKeep PLAN.md current.\n');
 const preview=join(base,'preview.json');writeFileSync(preview,JSON.stringify({command:{executable:'npm',args:['run','dev']},origin:'http://127.0.0.1:{port}/'}));
 const full=goal('init',join(base,'full'),'--workspace',workspace,'--target',target,'--planning',join(base,'plans'),'--planning-instructions',procedure,'--planning-artifact','PLAN.md','--preview',preview,
  '--backend','claude:opus:medium','--backend','codex:gpt-5.5:high','--runtime-home',base,'--rounds','3');
 assert.equal(full.status,0,full.stderr);
 const f=files(join(base,'full'));
 assert.deepEqual(f['goal-host.json'].planning,{root:join(base,'plans'),instructions:[procedure],artifacts:['PLAN.md']});assert.equal(f['goal-host.json'].preview.origin,'http://127.0.0.1:{port}/');
 assert.deepEqual(f['host.json'].backends.map(row=>row.agent),['claude','codex']);assert.deepEqual(f['host.json'].acpProfiles.map(row=>[row.id,row.runtimeHome]),[['claude',undefined],['codex',base]]);
 assert.deepEqual(f['input.json'].backend,{kind:'acp',agent:'claude',model:'opus',effort:'medium'});assert.deepEqual(f['input.json'].bounds,{workRounds:3});
 const homeless=goal('init',join(base,'homeless'),'--workspace',workspace,'--target',target,'--backend','codex:gpt-5.5:high');
 assert.equal(homeless.status,1);assert.match(homeless.stderr,/requires --runtime-home/);
 const neither=goal('init',join(base,'neither'),'--workspace',workspace);
 assert.equal(neither.status,1);assert.match(neither.stderr,/A target or domain capability module is required/);assert.ok(!existsSync(join(base,'neither','host.json')));
});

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
 writeFileSync(script,JSON.stringify({assess:[[{tool:'mcp__goal__submit_report',input:report},{text:'Report submitted.'}]],work:[[{tool:'mcp__goal__command',input:{command:'sleep 317',timeout:600000}},{text:'Done.'}]]}));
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
  // An uncertain start (the saved reference is lost): a repeated start of the same id creates no second run and points to recover,
  // which observes the exact original run and saves its reference; another workflow id is missing; a different configuration is refused.
  const saved=readFileSync(join(run,'execution.json'),'utf8');rmSync(join(run,'execution.json'));
  const repeated=goal('start',run,'--workflow-id','goal-cli-controls');
  assert.equal(repeated.status,1);assert.match(repeated.stderr,/failed or is uncertain.*recover .* --workflow-id goal-cli-controls/s);
  assert.ok(!existsSync(join(run,'execution.json')),'an uncertain start saves no reference');
  const recovered=goal('recover',run,'--workflow-id','goal-cli-controls');
  assert.equal(recovered.status,0,recovered.stderr);assert.deepEqual([recovered.json.state,recovered.json.runId,recovered.json.status],['found',started.json.runId,'RUNNING']);
  assert.deepEqual(JSON.parse(readFileSync(join(run,'execution.json'),'utf8')),JSON.parse(saved),'recover saves the exact original reference');
  const runs=JSON.parse(execFileSync(temporal,['workflow','list','--address',address,'--query',"WorkflowId='goal-cli-controls'",'-o','json'],{encoding:'utf8'})||'[]');
  assert.equal(runs.length,1,'exactly one run exists for the workflow id');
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
  // Cancellation settles the in-flight work turn: its host command records an outcome and its process no longer runs.
  const ledger=await until(()=>workLedger(join(run,'..','workspace','evidence')),rows=>rows.some(row=>row.type!=='intent'&&row.tool==='command'),'the canceled command outcome',60000);
  assert.ok(ledger.some(row=>row.type==='intent'&&row.args?.command==='sleep 317'));
  assert.equal(spawnSync('pgrep',['-f','sleep 317']).status,1,'the canceled command process group is settled');
  const result=goal('result',run);assert.equal(result.status,1);assert.match(result.stderr,/cancel/i);
  const inspected=goal('inspect',run);
  assert.equal(inspected.status,0,inspected.stderr);assert.equal(inspected.json.status,'CANCELLED');
  assert.equal(inspected.json.messages.state,'available');assert.deepEqual(inspected.json.messages.messages.map(row=>[row.messageId,row.sequence]),[['m1',1]]);
  assert.ok(['injected','uncertain','next-turn','undelivered'].includes(inspected.json.messages.messages[0].injection));
 }finally{await running.stop();}
});
