/** Host-only goal workspace, admission, live working context and fixed provider boundary. Native history owns acknowledgments. */
import {Context,heartbeat} from '@temporalio/activity';
import {ApplicationFailure} from '@temporalio/common';
import {readFileSync,writeFileSync,appendFileSync,mkdirSync,existsSync,realpathSync,renameSync,readdirSync,statSync,utimesSync} from 'node:fs';
import {join,isAbsolute,dirname,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {z,resourceSchema,type Json} from './authoring-contract.js';
import {validateAgentHost,type AgentHostOptions,type AcpProfile} from './authoring-host.js';
import {attemptDirectory} from './authoring-artifacts.mjs';
import {executeProviderChild} from './authoring-process.js';
import {pythonExecutable} from './runtime-capability.js';
import {redact} from './authoring-sources.mjs';
import {accountIdentified} from './agent-acp.mjs';
import type {Client} from '@temporalio/client';
import {goalWorkflowInputSchema,goalDocumentProblem,assessmentReportSchema,workReportSchema,type GoalWorkflowInput,type GoalAdmission,type GoalTurnRequest,type GoalTurnResult,type TurnEvidence,type GoalContinuation} from './goal-workflow-contract.js';
import {assessmentCanWork} from './goal-workflow-contract.js';
import {checkoutRoot,writerLock} from '../tools/execution-candidates.mjs';
import {runDeliveryCommand} from '../tools/hosted-delivery.mjs';
import {canonicalPlanningPath,planningArtifacts,savedGoalPlanProblem} from '../tools/goal-preparation.mjs';
import {previewSchema} from '../tools/candidate-environment.mjs';
import {uncertainEffects} from './goal-effect-evidence.mjs';
import {handoffPath} from './goal-documents.mjs';
import {followRunHistory,goalMessagesInHistory} from './goal-execution.js';
export {workPrompt,assessmentPrompt,assessmentReviewPolicy,goalPrinciples,authorityBoundary} from './goal-workflow-prompts.mjs';
export * from './goal-workflow-contract.js';
export {startAuthored,recoverAuthored,watchGoalExecution,submitGoalMessage,inspectGoalMessages,type GoalExecutionReference,type GoalCondition} from './goal-execution.js';
/** A concrete identity or configuration mismatch, distinct from operational unavailability. */
export class GoalAuthorityMismatch extends Error {constructor(message:string){super(message);this.name='GoalAuthorityMismatch';}}
export {z};

import {engineeringPrinciples} from './engineering-guidance.mjs';
export {engineeringPrinciples};

/** Trusted host tools return domain JSON. Observe tools must not change external state. */
export type GoalTool={description:string;input:z.ZodObject;run(args:any):Promise<Json>|Json};
/** stdout/stderr are bounded redacted previews (head and tail when truncated); output names the complete raw stream files and bytes their sizes. */
export type GoalProcessResult={code:number|null;signal:string|null;stdout:string;stderr:string;uncertain:boolean;output:{stdout:string;stderr:string};bytes:{stdout:number;stderr:number};truncated:{stdout:boolean;stderr:boolean}};
export type GoalCapabilityContext={
 role:'assess'|'work';workspace:string;handoffFile:string;directory:string;settings:Json|undefined;signal:AbortSignal;
 /** Run with host authority, outside provider command sandboxing, in its own owned process group that timeout, cancellation and exit settle; interruption marks the result uncertain. */
 run(executable:string,args:string[],options?:{cwd?:string;timeoutMs?:number;input?:string}):Promise<GoalProcessResult>;
};
export type GoalCapabilities={observe:Record<string,GoalTool>;act?:Record<string,GoalTool>;close?():Promise<void>|void};
export type GoalCapabilityFactory=(context:GoalCapabilityContext)=>GoalCapabilities|Promise<GoalCapabilities>;
/** Typing helper for a capability module's default export. */
export const defineGoalCapabilities=(factory:GoalCapabilityFactory)=>factory;

// One workspace-relative continuity document; it points to a designated plan or holds the plan when no planning location is configured.
export const goalHostSchema=z.strictObject({resource:resourceSchema,workspace:z.string().min(1),handoff:z.string().min(1).optional(),planning:z.strictObject({root:z.string().min(1),artifacts:z.array(z.string().min(1)).min(1).optional(),instructions:z.array(z.string().min(1)).min(1),cli:z.string().min(1).optional()}).optional(),target:z.string().min(1).optional(),preview:previewSchema.optional(),capabilities:z.strictObject({module:z.string().min(1),sha256:z.string().regex(/^[a-f0-9]{64}$/),settings:z.json().optional()}).optional()});
export type GoalHostOptions=z.infer<typeof goalHostSchema>;
const digest=(value:string|Buffer)=>createHash('sha256').update(value).digest('hex');
const message=(error:unknown)=>redact(error instanceof Error?error.message:String(error));
export {handoffPath} from './goal-documents.mjs';

export function validateGoalHost(raw:GoalHostOptions):GoalHostOptions {
 const host=goalHostSchema.parse(raw);
 if(!isAbsolute(host.workspace)||host.target&&!isAbsolute(host.target)||host.capabilities&&!isAbsolute(host.capabilities.module))throw Error('Absolute goal workspace, target and capability module required');
 if(!host.target&&!host.capabilities)throw Error('A target or domain capability module is required');
 if(host.preview&&!host.target)throw Error('A built-in preview requires an admitted native target');
 if(host.target){host.target=realpathSync(host.target);if(!statSync(host.target).isDirectory())throw Error('Goal target must be a directory');
  // Each turn starts its provider from this package's files, and building the package replaces them; a run must not edit its own runtime.
  const inside=relative(host.target,runtimeRoot());
  if(!inside||!inside.startsWith('..')&&!isAbsolute(inside)&&!inside.split(/[\\/]/).includes('node_modules'))throw Error('The Goal runtime must be installed outside the admitted target; this target contains the running runtime source ('+runtimeRoot()+')');
 }
 host.workspace=realpathSync(host.workspace);if(!statSync(host.workspace).isDirectory())throw Error('Goal workspace must be a directory');
 host.handoff=handoffPath(host.workspace,host.handoff??'HANDOFF.md');
 if(host.planning){
  if(!host.target)throw Error('Planning writes require an admitted native target; without one the plan stays in the handoff');
  if(!isAbsolute(host.planning.root))throw Error('Absolute canonical planning root required');
  host.planning.root=canonicalPlanningPath(host.planning.root);
  if(host.target===host.planning.root||host.target?.startsWith(host.planning.root+'/'))throw Error('Canonical planning root cannot own the application target');
  const protectedPaths=[join(host.workspace,'GOAL.md'),join(host.workspace,host.handoff!),join(host.workspace,'evidence'),join(host.workspace,'.goal-workflow.lock')];
  for(const path of planningArtifacts(host.planning,join(host.workspace,host.handoff!)))for(const protectedPath of protectedPaths)if(path===protectedPath||path.startsWith(protectedPath+'/')||protectedPath.startsWith(path+'/'))throw Error('Canonical planning artifacts overlap protected authority');
  for(const path of host.planning.instructions){if(!isAbsolute(path)||!readFileSync(path,'utf8').trim())throw Error('Readable absolute planning instructions required');}
  if(host.planning.cli&&(!isAbsolute(host.planning.cli)||!existsSync(host.planning.cli)))throw Error('Selected planning CLI unavailable');
 }
 if(host.capabilities){host.capabilities.module=realpathSync(host.capabilities.module);if(digest(readFileSync(host.capabilities.module))!==host.capabilities.sha256)throw Error('Capability module differs from its pinned SHA-256');}
 return host;
}
/** The loaded runtime package root, as engineeringPrinciples() locates its packaged documents. */
function runtimeRoot(){return realpathSync(fileURLToPath(new URL(existsSync(new URL('../package.json',import.meta.url))?'../':'../../',import.meta.url)));}
/** Input/host admission shared by offline check and every Activity. */
export function admitGoalInput(raw:unknown,host:GoalHostOptions,agentHost:AgentHostOptions):{input:GoalWorkflowInput;profile:AcpProfile} {
 const input=goalWorkflowInputSchema.parse(raw);
 if(!isDeepStrictEqual(input.resource,host.resource)||!isDeepStrictEqual(host.resource,agentHost.resource))throw Error('Goal resource mismatch');
 const selectedProfile=(backend:GoalWorkflowInput['backend'],sessions:GoalWorkflowInput['sessions'])=>{
  if(backend.kind!=='acp')throw Error('Goal selections require ACP');
  if(!agentHost.backends.some(value=>isDeepStrictEqual(value,backend)))throw Error('Exact ACP agent/model/effort not admitted by host');
  const profile=agentHost.acpProfiles?.find(value=>value.id===backend.agent);if(!profile)throw Error('Selected ACP profile unavailable');
  if(host.target&&(!('builtin'in profile)||!['codex','claude'].includes(profile.builtin)))throw Error('Native Goal target requires a built-in Codex or Claude profile');
  if(host.target&&'builtin'in profile&&profile.builtin==='claude'){
   const kind=profile.authentication.expectedKind;
   if(!['account','api_key'].includes(kind??''))throw Error('Claude Goal targets require explicit expectedKind account or api_key');
  }
  if(profile.authentication.expectedKind==='api_key'&&((sessions?.assess??'continuing')!=='fresh'||(sessions?.work??'fresh')!=='fresh'))throw Error('API authentication has no verifiable credential identity; explicitly select fresh assessor and worker sessions');
  return profile;
 };
 const profile=selectedProfile(input.backend,input.sessions);
 if(input.preparation)throw Error('Planned mode (input preparation) requires an independent preparationReview backend and procedure');
 // Predecessor import and alternation belong to arrangements this example does not include; refuse them instead of ignoring them.
 if(input.predecessor||input.alternating)throw Error('This example runs Plain Goal Direct only; predecessor and alternating inputs are unsupported');
 return {input,profile};
}
/** The confirmed GOAL.md bound at start: exact bytes, explicit scope and no proposal marker. */
export function confirmedGoalBytes(host:GoalHostOptions,input:GoalWorkflowInput):Buffer {
 const bytes=readFileSync(join(host.workspace,'GOAL.md')),sha256=digest(bytes);
 if(sha256!==input.goalSha256)throw Error('GOAL.md differs from the confirmed goalSha256 (current '+sha256+'); bind only a revision the user confirmed');
 const problem=goalDocumentProblem(bytes.toString('utf8'));if(problem)throw Error(problem);
 return bytes;
}
/** Complete offline admission before dispatch: no provider, network or capability execution. */
export function prepareGoalWorkflow(raw:unknown,goalHost:GoalHostOptions,agentHost:AgentHostOptions,{requireConfirmedGoal=true}={}) {
 const host=validateGoalHost(goalHost),agent=validateAgentHost(agentHost),{input,profile}=admitGoalInput(raw,host,agent);
 if(requireConfirmedGoal)confirmedGoalBytes(host,input);
 return {input,host,profile,evidenceRoot:join(host.workspace,'evidence')};
}

/** Resolve only caller-authorized exact backends before a fresh run. This does not
 * infer quota/entitlement, start execution or participate in recovery. */
export async function resolveGoalProvider(raw:unknown,goalHost:GoalHostOptions,agentHost:AgentHostOptions,options:{backends:GoalWorkflowInput['backend'][];probe:(profile:AcpProfile,backend:GoalWorkflowInput['backend'])=>Promise<any>}){
 const host=validateGoalHost(goalHost),agent=validateAgentHost(agentHost),input=goalWorkflowInputSchema.parse(raw);
 if(input.predecessor)throw Error('Provider selection requires a fresh Goal; recovery retains the exact backend');
 if(!options.backends.length)throw Error('An explicitly authorized ordered backend list is required');
 const observations:{backend:GoalWorkflowInput['backend'];state:'available'|'unavailable'|'unknown';reason:string;authentication?:{kind:string}}[]=[];
 // Validate the entire authorized list before probing or choosing any option.
 const candidates=options.backends.map(backend=>{
  if(!agent.backends.some(value=>isDeepStrictEqual(value,backend)))throw Error('Ordered backend is not admitted by host');
  const profile=agent.acpProfiles?.find(value=>backend.kind==='acp'&&value.id===backend.agent);
  if(!profile?.authentication.expectedKind||!['account','api_key'].includes(profile.authentication.expectedKind))throw Error('Ordered backends require authentication-pinned account or api_key profiles');
  return {backend,profile};
 });
 for(const {backend,profile}of candidates){
  try{admitGoalInput({...input,backend},host,agent);}catch(error){observations.push({backend,state:'unavailable',reason:message(error)});continue;}
  let result;try{result=await options.probe(profile,backend);}catch(error){observations.push({backend,state:'unknown',reason:message(error)});continue;}
  const kind=result.metadata?.authentication?.kind??result.value?.authentication?.kind;
  if(result.state!=='complete'){
   observations.push({backend,state:['permission','unsupported'].includes(result.kind)?'unavailable':'unknown',reason:result.reason??'Metadata probe incomplete'});continue;
  }
  if(!kind||kind==='unknown'){observations.push({backend,state:'unknown',reason:'Authentication was not observed'});continue;}
  if(kind!==profile.authentication.expectedKind){observations.push({backend,state:'unavailable',reason:'Observed authentication kind differs from the authorized route'});continue;}
  const auth=result.metadata?.authentication??result.value?.authentication;
  if(kind==='account'&&((input.sessions?.assess??'continuing')==='continuing'||(input.sessions?.work??'fresh')==='continuing')&&!accountIdentified(auth)){observations.push({backend,state:'unknown',reason:'Continuing sessions require an observed account identity'});continue;}
  observations.push({backend,state:'available',reason:'Exact model/effort selectable and expected authentication observed; inference entitlement and quota unknown',authentication:{kind}});
  return {state:'selected' as const,input:{...input,backend},observations,inferenceAvailability:'unknown; metadata does not establish entitlement, quota or successful inference'};
 }
 return {state:'unavailable' as const,observations,inferenceAvailability:'unknown; no work launched'};
}

function immutable(path:string,bytes:string|Buffer){try{writeFileSync(path,bytes,{flag:'wx',mode:0o600});}catch(error:any){if(error.code!=='EEXIST'||!readFileSync(path).equals(Buffer.from(bytes)))throw error;}}
function replace(path:string,bytes:string|Buffer){const temporary=path+'.'+process.pid+'.tmp';writeFileSync(temporary,bytes,{mode:0o600});renameSync(temporary,path);}
const optional=(path:string)=>existsSync(path)?readFileSync(path):undefined;
/** Restore only the confirmed goal view after an interrupted authority write; never project working documents. */
export function repairConfirmedGoal(workspace:string,run:string,revision:number){
 const confirmed=join(run,'goal-'+revision+'.md'),view=join(workspace,'GOAL.md');
 if(existsSync(confirmed)&&!optional(view)?.equals(readFileSync(confirmed))&&(!existsSync(view)||statSync(view).mtimeMs<statSync(confirmed).mtimeMs))replace(view,readFileSync(confirmed));
}
/** Missing mutable context can be reconstructed from retained requests, never as goal authority. */
function restoreWorkingContext(workspace:string,plan:string,root:string,request?:GoalTurnRequest){
 const candidates:{path:string;time:number}[]=[];
 const visit=(path:string)=>{if(!existsSync(path))return;for(const entry of readdirSync(path,{withFileTypes:true})){const file=join(path,entry.name);if(entry.isDirectory())visit(file);else if(entry.isFile()&&entry.name==='request.json')candidates.push({path:file,time:statSync(file).mtimeMs});}};
 // Avoid scanning when current mutable context is present.
 if(existsSync(join(workspace,plan)))return;
 visit(root);candidates.sort((a,b)=>b.time-a.time);
 const contexts=candidates.flatMap(row=>{try{return [{...JSON.parse(readFileSync(row.path,'utf8')),source:relative(workspace,row.path)}];}catch{return [];}});
 for(const [name,key,title]of [[plan,'handoff','Handoff']]){
  if(existsSync(join(workspace,name)))continue;
  const retained=contexts.find(row=>typeof row[key]==='string'&&row[key].trim());
  const body=retained?retained[key]:request?.assessment?JSON.stringify(request.assessment,null,2):'';
  if(!body.trim())throw Error('Working document missing without retained reconstruction context: '+name);
  const disclosure='> Reconstructed mutable context from '+(retained?.source??'the acknowledged prior assessment')+'. Later edits may be missing; recheck completion claims. This is context, not goal authority.\n\n';
  mkdirSync(dirname(join(workspace,name)),{recursive:true});
  writeFileSync(join(workspace,name),'# '+title+'\n\n'+disclosure+body,{flag:'wx',mode:0o600});
 }
}
export {assessmentProblem,workProblem} from './goal-workflow-contract.js';
import {assessmentProblem,workProblem} from './goal-workflow-contract.js';
export {hasCurrentGoalEvidence} from './goal-effect-evidence.mjs';
import {hasCurrentGoalEvidence} from './goal-effect-evidence.mjs';

type DeliveryOutcome='injected'|'next-turn'|'unsupported'|'uncertain';
/** injected, unsupported, uncertain: the live route's answer. not-active: no prompt was in flight at the due time. not-due: the turn ended first. */
export type WarningOutcome='injected'|'unsupported'|'uncertain'|'not-active'|'not-due';
/** The turn's live control route. Forwards messages accepted in this run after the turn's prompt was built to its live session, once each,
 * recording only id, sequence and outcome; and delivers the turn-scoped work warning at most once, recording its timing and outcome. */
function deliverLive(client:Client|undefined,workflow:{workflowId:string;runId:string},request:GoalTurnRequest,identity:unknown,directory:string){
 const abort=new AbortController(),delivered=new Set<number>(),queue:{messageId:string;sequence:number;text:string}[]=[];
 let ready:{url:string;credential:string}|undefined,sending:Promise<void>=Promise.resolve(),warned:Promise<void>|undefined,warning:{afterMs:number;dueAt:string;outcome?:WarningOutcome}|undefined;
 const append=(value:object)=>appendFileSync(join(directory,'delivery.jsonl'),JSON.stringify(value)+'\n',{mode:0o600});
 const row=(message:{messageId:string;sequence:number},outcome:DeliveryOutcome)=>append({messageId:message.messageId,sequence:message.sequence,outcome});
 // A refused connection or refused endpoint never reached the session; any later failure leaves injection unknown.
 // undefined: the session was not reached.
 const send=async(body:object,known:readonly string[]):Promise<string|undefined>=>{
  try{
   const response=await fetch(ready!.url,{signal:abort.signal,method:'POST',headers:{authorization:'Bearer '+ready!.credential,'content-type':'application/json'},body:JSON.stringify({identity,...body})});
   if(!response.ok)return undefined;
   const value=await response.json() as {outcome?:string};return known.includes(value?.outcome as string)?value.outcome:'uncertain';
  }catch(error:any){return error?.cause?.code==='ECONNREFUSED'?undefined:'uncertain';}
 };
 const post=async(message:{messageId:string;sequence:number;text:string})=>{
  if(abort.signal.aborted){row(message,'next-turn');return;}
  // The next fresh turn includes a message the live session never received.
  row(message,(await send(message,['injected','next-turn','unsupported','uncertain'])??'next-turn') as DeliveryOutcome);
 };
 const enqueue=(message:{messageId:string;sequence:number;text:string})=>{if(delivered.has(message.sequence))return;delivered.add(message.sequence);if(ready)sending=sending.then(()=>post(message));else queue.push(message);};
 const observed=client?followRunHistory(client,workflow,{signal:abort.signal,stop:events=>{for(const message of goalMessagesInHistory(events,workflow.runId))if(message.sequence>(request.messageSequence??0))enqueue(message);return false;}}).catch(()=>undefined):Promise.resolve();
 const settleWarning=(outcome:WarningOutcome,sentAt?:string)=>{if(!warning||warning.outcome)return;warning.outcome=outcome;append({kind:'warning',afterMs:warning.afterMs,dueAt:warning.dueAt,...(sentAt?{sentAt}:{}),outcome});};
 return {
  line(text:string){
   let value:any;try{value=JSON.parse(text);}catch{return;}
   // Only the provider's own loopback bridge route and credential shape are accepted; any other stdout writer cannot redirect message text.
   if(ready||value?.kind!=='goal-control-ready'||!isDeepStrictEqual(value.identity,identity)||typeof value.url!=='string'||!/^http:\/\/127\.0\.0\.1:\d+\/control$/.test(value.url)||typeof value.credential!=='string'||!/^[0-9a-f]{64}$/.test(value.credential))return;
   ready={url:value.url,credential:value.credential};for(const message of queue.splice(0))sending=sending.then(()=>post(message));
  },
  /** Arm the work warning when the provider starts; at the due time steer it into the in-flight prompt once. */
  arm(text:string,afterMs:number){
   warning={afterMs,dueAt:new Date(Date.now()+afterMs).toISOString()};
   // Sent independently of message forwarding, so a slow message delivery cannot delay it.
   const timer=setTimeout(()=>{warned=(async()=>{
    if(!ready||abort.signal.aborted){settleWarning('not-active');return;}
    const sentAt=new Date().toISOString(),answered=await send({kind:'warning',text},['injected','unsupported','uncertain','not-active']);
    settleWarning((answered??'not-active') as WarningOutcome,sentAt);
   })();},afterMs);
   return ()=>clearTimeout(timer);
  },
  async settle(){abort.abort();await observed;await sending;await warned;for(const message of queue.splice(0))row(message,'next-turn');settleWarning('not-due');}
 };
}

export function createGoalWorkflowActivities(goalHost:GoalHostOptions,agentHost:AgentHostOptions,{client}:{client?:Client}={}) {
 const host=validateGoalHost(goalHost),agent=validateAgentHost(agentHost),principles=engineeringPrinciples();
 if(!isDeepStrictEqual(host.resource,agent.resource))throw Error('Goal/agent resource mismatch');
 const evidenceRoot=join(host.workspace,'evidence');
 // A Git target is a selected checkout: turns hold its writer lock after the workspace lock, and each direct work round ends in a runtime commit.
 let checkout:string|undefined;if(host.target){try{checkout=checkoutRoot(host.target);}catch{/* A plain directory target has no commits. */}}
 const commitTarget=async(directory:string,label:string)=>{
  if(!checkout)return;let row:object;
  try{const result=await runDeliveryCommand({file:pythonExecutable(),args:[fileURLToPath(new URL('./native-lock.py',import.meta.url)),writerLock(checkout),process.execPath,fileURLToPath(new URL('./checkout-git.mjs',import.meta.url))],cwd:checkout,signal:new AbortController().signal,env:{...process.env,PIPELINE_CHECKOUT_GIT:JSON.stringify({operation:'commit',checkout,message:label})},diagnostics:undefined});row=result.code===0?JSON.parse(result.stdout):{state:'unavailable',reason:redact(String(result.safeStderr??result.stderr))};}
  catch(error){row={state:'unavailable',reason:message(error)};}
  // A failed commit is a fact for the next assessment; the next boundary commits again.
  appendFileSync(join(directory,'commits.jsonl'),JSON.stringify({message:label,...row})+'\n',{mode:0o600});
 };
 const execution=()=>{const info=Context.current().info;if(!info.workflowExecution)throw ApplicationFailure.nonRetryable('Goal workflow Activities require Workflow identity','GoalWorkflowIdentity');return {info,workflow:info.workflowExecution};};
 const runDirectory=(workflow:{workflowId:string;runId:string})=>{const path=attemptDirectory(evidenceRoot,workflow.workflowId,workflow.runId);mkdirSync(path,{recursive:true,mode:0o700});return path;};
 return {
  async goalWorkflowArchive(state:GoalContinuation):Promise<string>{
   const {workflow}=execution();if(state.previousRunId!==workflow.runId)throw ApplicationFailure.nonRetryable('Rollover state requires current native run','GoalWorkflowIdentity');
   try{const path=join(runDirectory(workflow),'rollover.json');immutable(path,JSON.stringify(state,null,2)+'\n');return relative(host.workspace,path);}
   catch(error:any){if(['EACCES','EPERM','ENOENT','ENOSPC','EIO'].includes(error.code))throw ApplicationFailure.retryable('Retained rollover evidence unavailable: '+message(error),'GoalWorkflowStorage');if(error.code==='EEXIST')throw ApplicationFailure.nonRetryable('Retained rollover evidence conflicts: '+message(error),'GoalWorkflowEvidence');throw error;}
  },
  /** Retain and restore the fixed admitted goal and its GOAL.md view. */
  /** Called once per attempt. Restores an externally edited GOAL.md view from the admitted bytes; a storage failure is unavailability, never an authority change. */
  async goalWorkflowAdmit({input,revision,continuation}:{input:GoalWorkflowInput;revision:number;continuation?:GoalContinuation;importPredecessor?:boolean}):Promise<GoalAdmission> {
   const {workflow}=execution();
   try{admitGoalInput(input,host,agent);}catch(error){return {state:'refused',kind:'authority',reason:message(error)};}
   try{
    const run=runDirectory(workflow),stored=join(run,'goal-'+revision+'.md');
    if(continuation?.goal){
     // The Workflow admits this envelope only from Temporal's exact continuedFromExecutionRunId.
     const prior=attemptDirectory(evidenceRoot,workflow.workflowId,continuation.previousRunId),bytes=readFileSync(join(prior,'goal-'+revision+'.md'));
     if(digest(bytes)!==continuation.goal.sha256||bytes.toString('utf8')!==continuation.goal.text)throw new GoalAuthorityMismatch('Continued confirmed goal differs from predecessor evidence');
     immutable(stored,bytes);const goalTime=statSync(join(prior,'goal-'+revision+'.md'));utimesSync(stored,goalTime.atime,goalTime.mtime);immutable(join(run,'continuation.json'),JSON.stringify(continuation,null,2)+'\n');
    }
    if(!existsSync(stored)){
     if(revision!==0)return {state:'refused',kind:'unavailable',reason:'Confirmed revision '+revision+' unavailable'};
     let bytes:Buffer;try{bytes=confirmedGoalBytes(host,input);}catch(error:any){if(error?.code)throw error;throw new GoalAuthorityMismatch(message(error));}
     immutable(stored,bytes);
    }
    const bytes=readFileSync(stored);
    if(digest(bytes)!==input.goalSha256)throw new GoalAuthorityMismatch('Retained confirmed goal differs from the fixed goalSha256');
    const view=join(host.workspace,'GOAL.md'),restored=!optional(view)?.equals(bytes);
    if(restored)replace(view,bytes);
    for(const [name,title]of [[host.handoff!,'Handoff']])if(!existsSync(join(host.workspace,name))){if(continuation||revision!==0||readdirSync(run).some(name=>statSync(join(run,name)).isDirectory())){restoreWorkingContext(host.workspace,host.handoff!,attemptDirectory(evidenceRoot,workflow.workflowId));continue;}{mkdirSync(dirname(join(host.workspace,name)),{recursive:true});writeFileSync(join(host.workspace,name),'# '+title+'\n',{flag:'wx',mode:0o600});}}
    return {state:'admitted',goal:{revision,sha256:digest(bytes),text:bytes.toString('utf8')},...(restored?{restored}:{})};
   }catch(error){return {state:'refused',kind:error instanceof GoalAuthorityMismatch?'authority':'unavailable',reason:message(error)};}
  },
  /** One role turn under its configured session policy, holding the workspace lock for the provider process lifetime. */
  goalWorkflowTurn,
 };
 async function goalWorkflowTurn(request:GoalTurnRequest):Promise<GoalTurnResult> {
   const {info,workflow}=execution(),context=Context.current();
   try{return await turnWithin(request,info,workflow,context);}
   catch(error){
    // Ordinary failures are returned as serializable turn evidence; cancellation stays native.
    if(context.cancellationSignal.aborted)throw error;
    return {state:'incomplete',kind:error instanceof GoalAuthorityMismatch?'authority':'unavailable',reason:message(error)};
   }
 }
 async function turnWithin(request:GoalTurnRequest,info:ReturnType<typeof execution>['info'],workflow:{workflowId:string;runId:string},context:Context):Promise<GoalTurnResult> {
   const selectedInput=request.input;
   let profile:AcpProfile;try{({profile}=admitGoalInput(selectedInput,host,agent));}catch(error){return {state:'incomplete',kind:'authority',reason:message(error),preDispatchRefusal:true};}
   const run=runDirectory(workflow),stored=join(run,'goal-'+request.goal.revision+'.md');
   if(digest(request.goal.text)!==request.goal.sha256||request.goal.sha256!==request.input.goalSha256)return {state:'incomplete',kind:'authority',reason:'Acknowledged confirmed goal differs from fixed input',preDispatchRefusal:true};
   // Native reset replays admission without rerunning its local writes. The turn
   // already carries Temporal's acknowledged fixed goal; derive only its missing copy.
   if(!existsSync(stored))immutable(stored,request.goal.text);
   const confirmed=readFileSync(stored);
   if(digest(confirmed)!==request.goal.sha256)return {state:'incomplete',kind:'authority',reason:'Retained confirmed goal changed',preDispatchRefusal:true};
   // Recheck the plan path against aliases created since the Worker started.
   try{handoffPath(host.workspace,host.handoff!);}catch(error){return {state:'incomplete',kind:'workspace',reason:message(error)};}
   // Admission owns authority projection. Turns detect edits; a reset-derived
   // copy must never give its new mtime authority over a pre-existing user edit.
   try{restoreWorkingContext(host.workspace,host.handoff!,attemptDirectory(evidenceRoot,workflow.workflowId),request);}catch(error){return {state:'incomplete',kind:'unavailable',reason:message(error)};}
   const view=optional(join(host.workspace,'GOAL.md'));
   if(!view?.equals(confirmed))return {state:'goal-edited',text:view?.toString('utf8')??'',sha256:digest(view??'')};
   const directory=attemptDirectory(evidenceRoot,workflow.workflowId,workflow.runId,info.activityId,String(info.attempt));mkdirSync(directory,{recursive:true,mode:0o700});
   const evidence:TurnEvidence={directory,runId:workflow.runId,activityId:info.activityId,attempt:info.attempt};
   const timeoutMs=request.input.bounds?.turnTimeoutMs,requestPath=join(directory,'request.json'),identity={workflowId:workflow.workflowId,runId:workflow.runId,activityId:info.activityId,attempt:info.attempt};
   // The work warning belongs to this direct work turn alone; preparation and assessment turns never arm it. It needs only the live route.
   const warning=request.role==='work'&&!request.preparation?request.input.workWarning:undefined;
   const controlled=!!client&&request.messageSequence!==undefined||!!warning;
   const frozenChecks:string[]=[...(request.frozenChecks??[])];
   const planning=host.planning;
   writeFileSync(requestPath,redact(JSON.stringify({
    planning,planningInstructions:host.planning?.instructions.map(path=>({path,text:readFileSync(path,'utf8')})),
    identity,resource:request.input.resource,session:request.input.sessions?.[request.role]??(request.role==='assess'?'continuing':'fresh'),checkpoint:request.checkpoint,
    role:request.role,iteration:request.iteration,workRounds:request.workRounds??0,workRoundsUsed:request.workRoundsUsed??0,finalAssessment:request.finalAssessment??true,
    goal:{revision:request.goal.revision,sha256:request.goal.sha256,text:confirmed.toString('utf8')},
    handoffFile:host.handoff,handoff:optional(join(host.workspace,host.handoff!))?.toString('utf8')??'',
    workFailure:request.workFailure,assessment:request.assessment??null,work:request.work??null,failures:request.failures??[],archive:request.archive,effects:request.effects??[],
    frozenChecks,messages:request.messages??[],messageSequence:request.messageSequence??0,principles,
    review:request.role==='assess'&&request.review?{...request.review,directory:attemptDirectory(evidenceRoot,request.review.workflowId??workflow.workflowId,request.review.runId??workflow.runId,request.review.activityId,String(request.review.attempt))}:null,
    ...(host.preview?{preview:host.preview}:{}),backend:selectedInput.backend,profile,capabilities:host.capabilities,target:host.target,...(checkout?{checkout}:{}),sources:agent.sources,workspace:host.workspace,directory,timeoutMs,...(controlled?{control:true}:{})
   })),{flag:'wx',mode:0o600});
   const live=controlled?deliverLive(client&&request.messageSequence!==undefined?client:undefined,workflow,request,identity,directory):undefined;
   const controller=new AbortController(),abort=()=>controller.abort(context.cancellationSignal.reason);
   context.cancellationSignal.addEventListener('abort',abort,{once:true});if(context.cancellationSignal.aborted)abort();
   // Parent lifetime closes orphaned providers; only explicit application deadlines start a timer.
   const timer=timeoutMs===undefined?undefined:setTimeout(()=>controller.abort(Error('Goal turn deadline exceeded')),2*timeoutMs+20000),pulse=setInterval(()=>heartbeat({directory}),500);
   const assess=request.role==='assess';
   // Every role has one attempt; failures return their retained evidence as input to the next attempt instead of repeating.
   // A refusal before any prompt was dispatched never reaches unfinished(): no agent work ran, so it records no uncertain effect.
   const unfinished=(kind:string,reason:string):GoalTurnResult=>({state:'incomplete',kind,reason,evidence,effects:uncertainEffects(directory,workflow.runId+'/'+info.activityId+'/'+info.attempt,true)});
   const direct=!!checkout&&request.role==='work';
   // Outstanding files, including a dirty start or an interrupted earlier work round, are committed before this work round writes.
   if(direct)await commitTarget(directory,'Goal direct source before work round '+(request.workRoundsUsed??0));
   let turnResult:GoalTurnResult|undefined;
   try{turnResult=await (async():Promise<GoalTurnResult>=>{
    let outcome;const disarm=warning?live!.arm(warning.text,warning.afterMs):undefined;
    try{outcome=await executeProviderChild(requestPath,{signal:controller.signal,parentLifetime:true,executable:pythonExecutable(),args:[fileURLToPath(new URL('./native-lock.py',import.meta.url)),'--shared-group','--locks',checkout?'2':'1',join(host.workspace,'.goal-workflow.lock'),...(checkout?[writerLock(checkout)]:[]),process.execPath,fileURLToPath(new URL('./goal-workflow-provider.mjs',import.meta.url)),requestPath],...(live?{onStdoutLine:(line:string)=>live.line(line)}:{})});}
    finally{disarm?.();await live?.settle();}
    context.cancellationSignal.throwIfAborted();
    const resultPath=join(directory,'provider-result.json');
    if(!existsSync(resultPath))return unfinished('uncertain','Goal provider ended without a result: '+JSON.stringify(outcome)+'; retained stderr: '+join(directory,'child-stderr.log'));
    let result:any;try{result=JSON.parse(readFileSync(resultPath,'utf8'));}catch(error){return unfinished('invalid-output','Goal provider result unreadable: '+message(error));}evidence.sessionId=result.sessionId;if(result.continuity)evidence.continuity=result.continuity;
    if(result.state!=='complete')return {...unfinished(result.kind==='permission'&&/pinned SHA-256/.test(String(result.reason))?'authority':result.kind??'provider',result.reason??'Goal provider failed'),...(result.providerLimit?{providerLimit:result.providerLimit}:{}),...(result.preDispatchRefusal?{preDispatchRefusal:true,effects:[]}: {})};
    const observations=(optional(join(directory,'observations.jsonl'))?.toString('utf8').split('\n').filter(Boolean)??[]).map(line=>JSON.parse(line));
    const observed='builtin' in profile?hasCurrentGoalEvidence(directory):new Set<string>(observations.filter(row=>row.type==='observation'&&row.kind!=='context').map(row=>row.id));
    if(assess){
     const parsed=assessmentReportSchema.safeParse(result.value);if(!parsed.success)return unfinished('invalid-output',parsed.error.message);
     const problem=assessmentProblem(parsed.data,observed,result.effects,request.development);if(problem)return unfinished('invalid-output',problem);
     const report=parsed.data,canWork=assessmentCanWork(report,request);
     const planProblem=canWork?savedGoalPlanProblem(planning,join(host.workspace,host.handoff!),false):undefined;if(planProblem)return unfinished('invalid-output',planProblem);
     return {state:'complete',role:'assess',report:parsed.data,effects:result.effects,evidence,...(result.checkpoint?{checkpoint:result.checkpoint}:{})};
    }
    const parsed=workReportSchema.safeParse(result.value);if(!parsed.success)return unfinished('invalid-output',parsed.error.message);
    const problem=workProblem(parsed.data,observed);if(problem)return unfinished('invalid-output',problem);
    return {state:'complete',role:'work',report:parsed.data,evidence,...(result.checkpoint?{checkpoint:result.checkpoint}:{})};
   })();return turnResult;}finally{
    clearTimeout(timer);clearInterval(pulse);context.cancellationSignal.removeEventListener('abort',abort);
    // The work round's settled files become a commit labelled with its actual outcome, including an interrupted work round.
    if(direct)await commitTarget(directory,'Goal direct work round '+(request.workRoundsUsed??0)+': '+(turnResult?.state==='complete'?'complete':turnResult?.state==='incomplete'?'incomplete ('+turnResult.kind+'): '+turnResult.reason.slice(0,2000):'interrupted'));
   }
 }
}
