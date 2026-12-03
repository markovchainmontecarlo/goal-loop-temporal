/** The Plain Goal Direct CLI for one run directory: init writes its native configuration; start, status, result, cancel, message, watch,
 * inspect and recover use native Temporal controls on the exact execution saved in execution.json; select-provider resolves the ordered
 * backends by metadata probe before a fresh start. */
import {Client,Connection,WorkflowContinuedAsNewError} from '@temporalio/client';
import {readFileSync,writeFileSync,existsSync,mkdirSync,appendFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
import {prepareGoalWorkflow,resolveGoalProvider,validateGoalHost,startAuthored,recoverAuthored,watchGoalExecution,submitGoalMessage,inspectGoalMessages,type GoalExecutionReference,type GoalWorkflowStatus,type GoalHostOptions,type GoalWorkflowInput} from './goal-workflow-host.js';
import {resolveGoalChain,goalControl} from './goal-execution.js';
import {validateAgentHost} from './authoring-host.js';
import {redact} from './authoring-sources.mjs';
import {runAcpTurn} from './agent-acp.mjs';
import {readRunConfiguration} from './worker.js';

const readJson=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
const save=(path:string,value:unknown)=>writeFileSync(path,JSON.stringify(value,null,2)+'\n',{mode:0o600});
const executionFile=(directory:string)=>join(directory,'execution.json');

export type InitOptions={workspace:string;target?:string;backends?:string[];runtimeHome?:string;rounds?:number;
 planning?:{root:string;instructions:string[];artifacts?:string[]};preview?:unknown;capabilities?:{module:string;settings?:unknown}};
/** Write a run directory's native configuration: host.json (resource, ordered ACP backends and their built-in account profiles),
 * goal-host.json (workspace and the optional target, designated planning, preview and capability module) and input.json (the first
 * backend, bounds and the bound GOAL.md hash). Each backend is agent:model:effort for the built-in claude or codex profile. */
export function initRun(directory:string,{workspace,target,backends=['claude:opus:medium'],runtimeHome,rounds,planning,preview,capabilities}:InitOptions){
 if(['host.json','goal-host.json','input.json'].some(name=>existsSync(join(directory,name))))throw Error('Run directory already configured: '+directory);
 const selections=backends.map(value=>{
  const [agent,model,effort,...extra]=value.split(':');
  if(!['claude','codex'].includes(agent)||!model||!effort||extra.length)throw Error('--backend requires claude:<model>:<effort> or codex:<model>:<effort>');
  return {kind:'acp',agent,model,effort};
 });
 const agents=[...new Set(selections.map(backend=>backend.agent))];
 if(agents.includes('codex')&&!runtimeHome)throw Error('A codex backend requires --runtime-home (an existing Codex home such as ~/.codex)');
 const acpProfiles=agents.map(agent=>agent==='codex'?{id:'codex',builtin:'codex',runtimeHome:resolve(runtimeHome!),authentication:{mode:'existing',expectedKind:'account'}}:{id:'claude',builtin:'claude',authentication:{mode:'existing',expectedKind:'account'}});
 mkdirSync(directory,{recursive:true});
 const resource={host:'local',storage:directory,version:'goal-loop-temporal-v1'};
 const goalHost={resource,workspace,...(target?{target}:{}),...(planning?{planning}:{}),...(preview?{preview}:{}),
  ...(capabilities?{capabilities:{module:capabilities.module,sha256:createHash('sha256').update(readFileSync(capabilities.module)).digest('hex'),...(capabilities.settings===undefined?{}:{settings:capabilities.settings})}}:{})};
 validateGoalHost(goalHost as GoalHostOptions);
 save(join(directory,'host.json'),{resource,sources:[{id:'workspace',path:workspace},...(target?[{id:'target',path:target}]:[])],backends:selections,evidenceRoot:join(directory,'agent-evidence'),acpProfiles});
 save(join(directory,'goal-host.json'),goalHost);
 save(join(directory,'input.json'),{resource,goalSha256:createHash('sha256').update(readFileSync(join(workspace,'GOAL.md'))).digest('hex'),backend:selections[0],...(rounds===undefined?{}:{bounds:{workRounds:rounds}})});
 return {state:'configured',directory,files:['host.json','goal-host.json','input.json']};
}

/** Offline admission (configuration, profile, sessions and the confirmed GOAL.md hash), then a native start with the exact identity
 * policies. The exact execution reference is saved as execution.json; an uncertain start is resolved with recover, never a second start. */
export async function startGoal(client:Client,directory:string,{workflowId=`goal-${randomUUID()}`}:{workflowId?:string}={}){
 if(existsSync(executionFile(directory)))throw Error('Execution already started for this run directory; use status, result or recover');
 const {agentHost,goalHost,taskQueue}=readRunConfiguration(directory);
 const {input,evidenceRoot}=prepareGoalWorkflow(readJson(join(directory,'input.json')),goalHost,agentHost);
 let runId:string;
 try{runId=await startAuthored(client,{workflowId,type:'goalWorkflow',queue:taskQueue},input);}
 catch(error){throw Error(`Start of ${workflowId} failed or is uncertain: ${error instanceof Error?error.message:error}. Observe it with: recover ${directory} --workflow-id ${workflowId}`);}
 const address=(client.connection as {options?:{address?:string}}).options?.address;
 const reference:GoalExecutionReference={workflowId,runId,goalChain:true,namespace:client.options.namespace,goalEvidenceRoot:evidenceRoot,...(address?{address}:{})};
 save(executionFile(directory),reference);
 return reference;
}

/** Observe the exact original run of an uncertain start from the same run configuration; save its reference only when found. */
export async function recoverGoal(client:Client,directory:string,workflowId:string){
 const {agentHost,goalHost,taskQueue}=readRunConfiguration(directory);
 const {input,evidenceRoot}=prepareGoalWorkflow(readJson(join(directory,'input.json')),goalHost,agentHost,{requireConfirmedGoal:false});
 const recovered=await recoverAuthored(client,{workflowId,type:'goalWorkflow',queue:taskQueue,input,goalChain:true});
 if(recovered.state==='found'){
  const address=(client.connection as {options?:{address?:string}}).options?.address;
  save(executionFile(directory),{workflowId,runId:recovered.runId,goalChain:true,namespace:client.options.namespace,goalEvidenceRoot:evidenceRoot,...(address?{address}:{})});
 }
 return recovered;
}

/** Resolve the run's ordered host.json backends (the order given to init) by metadata probe (no inference) before a fresh start, and save
 * the selected backend in input.json, which start reads. */
export async function selectProvider(directory:string,{timeoutMs}:{timeoutMs:number}){
 if(existsSync(executionFile(directory)))throw Error('Execution already started for this run directory; recovery retains the exact backend');
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>2147483647)throw Error('--timeout-ms requires a positive finite supported timer value');
 const {agentHost,goalHost}=readRunConfiguration(directory),host=validateAgentHost(agentHost),output=join(directory,'input.json');
 const controller=new AbortController(),cancel=()=>controller.abort(Error('Selection canceled'));
 process.once('SIGINT',cancel);process.once('SIGTERM',cancel);
 try{
  const result=await resolveGoalProvider(readJson(output),goalHost,agentHost,{backends:[...host.backends] as GoalWorkflowInput['backend'][],probe:async(profile,selection)=>{
   const evidence=join(host.evidenceRoot,'probe-'+Date.now()+'-'+Math.random().toString(16).slice(2));mkdirSync(evidence,{recursive:true,mode:0o700});
   return runAcpTurn({profile,selection,cwd:evidence,schema:undefined,signal:AbortSignal.any([controller.signal,AbortSignal.timeout(timeoutMs)]),probe:true,onEvent:(value:unknown)=>appendFileSync(join(evidence,'probe.jsonl'),redact(JSON.stringify(value))+'\n',{mode:0o600})});
  }});
  if(result.state==='selected')save(output,result.input);
  return {...result,...(result.state==='selected'?{output}:{}),discoveryPolicy:{mode:'metadata-only',qualification:'No substantive prompt, inference, entitlement or quota check'}};
 }finally{process.removeListener('SIGINT',cancel);process.removeListener('SIGTERM',cancel);}
}

/** Native controls on the exact saved execution. Status and result follow the verified Continue-As-New chain to its current run. */
export async function controlGoal(client:Client,reference:GoalExecutionReference,command:string,args:{messageId?:string;text?:string}={}):Promise<unknown>{
 if(command==='status')return await (await resolveGoalChain(client,reference)).handle.query('goalWorkflowStatus') as GoalWorkflowStatus;
 if(command==='result'){for(;;){try{return await (await resolveGoalChain(client,reference)).handle.result();}catch(error){if(!(error instanceof WorkflowContinuedAsNewError))throw error;}}}
 if(command==='cancel'){await goalControl(client,reference,handle=>handle.cancel());return {state:'cancellation-requested',workflowId:reference.workflowId,runId:reference.runId,quiescence:'not established by request acknowledgment'};}
 if(command==='message'){
  // Durable messaging; a lost acknowledgment is recovered by resubmitting the same message id.
  let accepted;try{accepted=await submitGoalMessage(client,reference,{messageId:args.messageId!,text:args.text!});}catch(error:any){if(error.refused)throw Error('Message '+error.message);throw error;}
  return {state:'message-accepted',messageId:accepted.messageId,sequence:accepted.sequence,workflowId:reference.workflowId,runId:reference.runId,delivery:'Reaches every later turn; inspect reports live injection'};
 }
 if(command==='watch'){
  const controller=new AbortController(),detach=()=>controller.abort();
  process.once('SIGINT',detach);process.once('SIGTERM',detach);
  try{return await watchGoalExecution(client,reference,{signal:controller.signal});}finally{process.removeListener('SIGINT',detach);process.removeListener('SIGTERM',detach);}
 }
 if(command==='inspect'){
  const resolved=await resolveGoalChain(client,reference),description=await resolved.handle.describe();
  let status;try{status={state:'available',value:await resolved.handle.query('goalWorkflowStatus')};}catch(error){status={state:'unavailable',reason:(error as Error).message};}
  return {workflowId:reference.workflowId,runId:reference.runId,currentRunId:resolved.runId,continuationChain:resolved.chain,status:description.status.name,goalWorkflow:status,messages:await inspectGoalMessages(client,reference)};
 }
 throw Error('Unknown control '+command);
}

const usage=`usage: npm run goal -- start <run-directory> [--workflow-id <id>]
       npm run goal -- status <run-directory>
       npm run goal -- result <run-directory>
       npm run goal -- cancel <run-directory>
       npm run goal -- message <run-directory> <message-id> <text>
       npm run goal -- watch <run-directory>
       npm run goal -- inspect <run-directory>
       npm run goal -- recover <run-directory> --workflow-id <id>
       npm run goal -- init <run-directory> --workspace <dir> [--target <dir>] [--backend <agent:model:effort>]... [--runtime-home <dir>] [--rounds <n>]
                        [--planning <dir> --planning-instructions <file>... [--planning-artifact <path>]...] [--preview <file.json>]
                        [--capabilities <module> [--capability-settings <file.json>]]
       npm run goal -- select-provider <run-directory> [--timeout-ms <ms>]`;

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {positionals,values}=parseArgs({allowPositionals:true,options:{'workflow-id':{type:'string'},workspace:{type:'string'},target:{type:'string'},rounds:{type:'string'},backend:{type:'string',multiple:true},'runtime-home':{type:'string'},planning:{type:'string'},'planning-instructions':{type:'string',multiple:true},'planning-artifact':{type:'string',multiple:true},preview:{type:'string'},capabilities:{type:'string'},'capability-settings':{type:'string'},'timeout-ms':{type:'string',default:'60000'}}});
 const [command,subject,...rest]=positionals;
 const controls=['status','result','cancel','message','watch','inspect'];
 if(!subject||![...controls,'start','recover','init','select-provider'].includes(command)||command==='message'&&rest.length<2||command==='recover'&&!values['workflow-id']||command==='init'&&(!values.workspace||!!values.planning!==!!values['planning-instructions'])){console.error(usage);process.exit(2);}
 const directory=resolve(subject),print=(value:unknown)=>console.log(redact(JSON.stringify(value,null,2)));
 try{
  if(command==='init'){
   const rounds=values.rounds===undefined?undefined:Number(values.rounds);if(rounds!==undefined&&(!Number.isSafeInteger(rounds)||rounds<0))throw Error('--rounds must be a whole number');
   const planning=values.planning?{root:resolve(values.planning),instructions:values['planning-instructions']!.map(path=>resolve(path)),...(values['planning-artifact']?{artifacts:values['planning-artifact']}:{})}:undefined;
   const capabilities=values.capabilities?{module:resolve(values.capabilities),...(values['capability-settings']?{settings:readJson(values['capability-settings'])}:{})}:undefined;
   print(initRun(directory,{workspace:resolve(values.workspace!),target:values.target&&resolve(values.target),backends:values.backend,runtimeHome:values['runtime-home'],rounds,planning,preview:values.preview&&readJson(values.preview),capabilities}));
  }
  else if(command==='select-provider')print(await selectProvider(directory,{timeoutMs:Number(values['timeout-ms'])}));
  else{
   const reference:GoalExecutionReference|undefined=controls.includes(command)?readJson(executionFile(directory)):undefined;
   const connection=await Connection.connect({address:reference?.address??process.env.TEMPORAL_ADDRESS??'localhost:7233'}),client=new Client({connection,namespace:reference?.namespace??process.env.TEMPORAL_NAMESPACE??'default'});
   try{
    if(command==='start')print({state:'started',...await startGoal(client,directory,{workflowId:values['workflow-id']})});
    else if(command==='recover')print(await recoverGoal(client,directory,values['workflow-id']!));
    else print(await controlGoal(client,reference!,command,{messageId:rest[0],text:rest.slice(1).join(' ')}));
   }finally{await connection.close();}
  }
 }catch(error){console.error(redact(error instanceof Error?error.message:String(error)));process.exitCode=1;}
}
