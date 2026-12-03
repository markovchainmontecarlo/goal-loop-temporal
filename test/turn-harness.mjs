/** Drives goalWorkflowTurn Activities of a built implementation root (this repository or the reference package) through the real Claude
 * ACP adapter against the scripted loopback model, on the credential-free account route with the default session policy (assessor
 * continuing, worker fresh). Returns every Anthropic Messages request body the adapter sent and every ACP JSON-RPC message between the
 * runtime and the adapter. Runs reuse one fixed directory, identity and Git dates, so two roots driven in sequence see identical absolute
 * paths and checkout state. */
import {cpSync,mkdirSync,readFileSync,rmSync,existsSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {startScriptedModel,scriptedAccount} from '../src/scripted-model.mjs';

export const repository=fileURLToPath(new URL('..',import.meta.url));
const example=join(repository,'examples','slugify'),recorder=fileURLToPath(new URL('./acp-recorder.mjs',import.meta.url));
const DATE='2026-01-01T00:00:00Z';
export const resource={host:'parity',storage:'/parity',version:'1'};
export const backend={kind:'acp',agent:'claude',model:'claude-sonnet-4-6',effort:'medium'};
const profile={id:'claude',builtin:'claude',authentication:{mode:'existing',expectedKind:'account'}};

/** A fresh workspace (example GOAL.md and HANDOFF.md, or the given handoff) and a Git target with a fixed-date baseline commit. */
export function prepare(out,{handoff}={}){
 rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true});
 const workspace=join(out,'workspace'),target=join(out,'target'),home=join(out,'home');
 cpSync(join(example,'workspace'),workspace,{recursive:true});cpSync(join(example,'target'),target,{recursive:true});mkdirSync(join(home,'.claude'),{recursive:true});
 if(handoff!==undefined)writeFileSync(join(workspace,'HANDOFF.md'),handoff);
 const git=(...args)=>execFileSync('git',args,{cwd:target,env:{...process.env,GIT_AUTHOR_DATE:DATE,GIT_COMMITTER_DATE:DATE}});
 git('init','-q','-b','main');git('add','-A');git('-c','user.name=Goal Loop Example','-c','user.email=example@goal-loop.invalid','commit','-q','-m','Slugify example baseline');
 const goalText=readFileSync(join(workspace,'GOAL.md'),'utf8');
 return {out,workspace,target,home,goal:{revision:0,sha256:createHash('sha256').update(goalText).digest('hex'),text:goalText}};
}

/** The admitted Goal input the turns carry: default sessions. */
export const goalInput=goal=>({resource,goalSha256:goal.sha256,backend,bounds:{workRounds:2,turnTimeoutMs:600000}});

/** Run a sequence of turns in one prepared run. Each turn is {request,identity?}; `request` is the GoalTurnRequest without input, goal
 * and checkpoint. A turn's acknowledged checkpoint is carried into the next turn of the same role, as the Workflow carries it.
 * `script` is the scripted-model script for the whole sequence. `host(prepared)` returns goal-host fields that replace the default
 * {resource,workspace,target}; target:undefined selects a targetless run. */
export async function runTurns(root,prepared,{turns,script,host}){
 const {workspace,target,home,goal,out}=prepared;
 const require=createRequire(join(root,'package.json'));
 // The implementation's own @temporalio/testing, so Context.current() resolves in that root's @temporalio/activity.
 const {MockActivityEnvironment}=require('@temporalio/testing');
 const {createGoalWorkflowActivities}=await import(pathToFileURL(join(root,'dist/src/goal-workflow-host.js')).href);
 const bodies=[],capture=join(out,'acp-capture.jsonl');rmSync(capture,{force:true});
 const model=await startScriptedModel(script,{onRequest:body=>bodies.push(body)});
 const saved={...process.env};
 Object.assign(process.env,scriptedAccount(home,model.url),{GIT_AUTHOR_DATE:DATE,GIT_COMMITTER_DATE:DATE,GOAL_ACP_CAPTURE:capture,NODE_OPTIONS:'--import '+pathToFileURL(recorder).href});
 for(const key of ['PIPELINE_WRITER_LOCK_FDS','ANTHROPIC_API_KEY','ANTHROPIC_BASE_URL'])delete process.env[key];
 try{
  const goalHost=Object.fromEntries(Object.entries({resource,workspace,target,...host?.(prepared)}).filter(([,value])=>value!==undefined));
  const activities=createGoalWorkflowActivities(goalHost,{resource,sources:[{id:'workspace',path:workspace},...(goalHost.target?[{id:'target',path:target}]:[])],backends:[backend],evidenceRoot:join(out,'agent-evidence'),acpProfiles:[profile]});
  const results=[],checkpoints={};
  for(const [index,{request,identity={workflowId:'goal-parity',runId:'run-parity',activityId:String(index+1),attempt:1}}] of turns.entries()){
   const env=new MockActivityEnvironment({workflowExecution:{workflowId:identity.workflowId,runId:identity.runId},activityId:identity.activityId,attempt:identity.attempt,heartbeatTimeoutMs:0});
   const result=await env.run(activities.goalWorkflowTurn,{input:goalInput(goal),goal,...request,...(checkpoints[request.role]?{checkpoint:checkpoints[request.role]}:{})});
   if(result.checkpoint)checkpoints[request.role]=result.checkpoint;
   results.push(result);
  }
  const acp=existsSync(capture)?readFileSync(capture,'utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line)):[];
  return {results,bodies,acp};
 }finally{for(const key of Object.keys(process.env))if(!(key in saved))delete process.env[key];Object.assign(process.env,saved);await model.close();}
}

// A cold adapter start can exceed the runtime's fixed 15 s bound on the first authentication observation. That refusal happens before
// any prompt, so the sequence is rerun from a fresh preparation (at most twice) and the reruns are returned.
const startup=/authentication identity could not be established during adapter startup/;
/** prepare(out) and runTurns() with that bounded rerun. `turns` may be a function of the prepared run. */
export async function runScenario(root,out,{turns,script,handoff,host}){
 for(let attempt=1;;attempt++){
  const prepared=prepare(out,{handoff}),run=await runTurns(root,prepared,{turns:typeof turns==='function'?turns(prepared):turns,script,host});
  if(attempt<3&&run.results.some(row=>startup.test(row.reason??'')))continue;
  return {...run,prepared,reruns:attempt-1};
 }
}

const text=content=>typeof content==='string'?content:(content??[]).map(block=>block.type==='text'?block.text:'').join('');
const marker=/You are the independent assessment agent|Work toward the confirmed goal/;
/** The latest role prompt in a Messages request: the worker or assessor prompt text block the model saw for this turn. */
export function promptText(body){
 const message=(body.messages??[]).findLast(row=>row.role==='user'&&marker.test(text(row.content)));
 if(!message)return '';
 return typeof message.content==='string'?message.content:message.content.findLast(block=>block.type==='text'&&marker.test(block.text)).text;
}
/** A request of the role conversation itself; auxiliary requests such as session titles carry no tools. */
export const isRoleRequest=body=>!!body.stream&&!!body.tools?.length&&!!promptText(body);
export const toolSurface=body=>(body.tools??[]).map(tool=>({name:tool.name,description:tool.description,input_schema:tool.input_schema}));
export const evidenceFiles=directory=>existsSync(directory)?execFileSync('ls',[directory],{encoding:'utf8'}).split('\n').filter(Boolean):[];

/** Restored host routes shared by the controlled checks and the parity oracle. Each returns goal-host fields for runTurns' `host`. */
const zod=pathToFileURL(createRequire(join(repository,'package.json')).resolve('zod')).href;
const sha256=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
/** A targetless run with a pinned domain capability module: one observe tool for every role and one act tool for the worker. */
export function capabilityHost({out,workspace}){
 const module=join(out,'capabilities.mjs');
 writeFileSync(module,`import {z} from ${JSON.stringify(zod)};
import {appendFileSync} from 'node:fs';
import {join} from 'node:path';
export default ({role,workspace,settings})=>({
 observe:{inventory_status:{description:'Report the current inventory count.',input:z.object({}),run:()=>({role,count:settings.count})}},
 act:{record_delivery:{description:'Record one delivery in the inventory log.',input:z.object({item:z.string()}),run:({item})=>{appendFileSync(join(workspace,'deliveries.log'),item+'\\n');return {recorded:item};}}}
});
`);
 return {target:undefined,capabilities:{module,sha256:sha256(module),settings:{count:3}}};
}
/** A target with a declared local preview: a loopback HTTP server on the host-chosen port. */
export const previewHost=()=>({preview:{command:{executable:process.execPath,args:['-e',"require('node:http').createServer((q,s)=>s.end('slugify preview')).listen(Number(process.env.PORT),'127.0.0.1')"]},origin:'http://127.0.0.1:{port}/'}});
/** A target with a designated planning location outside the target and workspace, admitting PLAN.md under the given procedure. */
export function planningHost({out}){
 const root=join(out,'planning'),procedure=join(out,'planning-procedure.md');
 mkdirSync(root,{recursive:true});writeFileSync(procedure,'# Planning procedure\n\nKeep PLAN.md as a short checklist of remaining work.\n');
 return {planning:{root,artifacts:['PLAN.md'],instructions:[procedure]}};
}
