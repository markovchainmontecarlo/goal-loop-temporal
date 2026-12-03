/** Exact native Goal Workflow chain: start, recover, observe, controls, messages and delivery facts. Shared by the CLI and goal Activities; no registry or cursor store. */
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import type {Client} from '@temporalio/client';
import {defaultPayloadConverter,WorkflowIdConflictPolicy,WorkflowIdReusePolicy} from '@temporalio/common';
import {inspectTurnArtifacts} from './authoring-artifacts.mjs';
import {goalMessageSchema,type GoalMessageAcknowledgment} from './goal-workflow-contract.js';

/** A saved exact execution reference; goalChain marks a Goal Workflow whose identity follows verified Continue-As-New edges. */
export type GoalExecutionReference={workflowId:string;runId:string;goalChain?:boolean;address?:string;namespace?:string;goalEvidenceRoot?:string;[key:string]:unknown};
export type GoalCondition=
 |{state:'terminal';key:string;workflowId:string;runId:string;currentRunId:string;continuationChain:string[];status:string;result?:unknown;failure?:unknown}
 |{state:'workflow-task-failed';key:string;workflowId:string;runId:string;currentRunId:string;continuationChain:string[];eventId:string;failure:unknown}
 |{state:'detached';workflowId:string;runId:string;currentRunId:string;continuationChain:string[]};
const canonical=(value:unknown)=>JSON.stringify(value,(_,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b))):item);
const decode=(payloads:any)=>payloads?.payloads?.map((payload:any)=>defaultPayloadConverter.fromPayload(payload))[0];
const closing=(event:any)=>event.workflowExecutionCompletedEventAttributes||event.workflowExecutionFailedEventAttributes||event.workflowExecutionCanceledEventAttributes||event.workflowExecutionTerminatedEventAttributes||event.workflowExecutionTimedOutEventAttributes;
const deadline=(error:any)=>error?.code===4||error?.name==='ServiceError'&&error.cause?.code===4;

/** Follow only native Continue-As-New edges, checking both sides; never follow retries, resets or ID reuse. */
export async function resolveGoalChain(client:Client,{workflowId,runId}:{workflowId:string;runId:string}){
 const origin=runId,chain:string[]=[];let previous:string|undefined;
 for(;;){
  const handle=client.workflow.getHandle(workflowId,runId,{followRuns:false}),history=await handle.fetchHistory();
  const started=history.events?.find(event=>event.workflowExecutionStartedEventAttributes)?.workflowExecutionStartedEventAttributes;
  if(!started||(started.continuedExecutionRunId||undefined)!==previous||started.firstExecutionRunId!==origin||started.originalExecutionRunId!==runId)throw Error('Goal chain refused: unrelated, reset or missing native history');
  chain.push(runId);
  const next=history.events?.find(event=>event.workflowExecutionContinuedAsNewEventAttributes)?.workflowExecutionContinuedAsNewEventAttributes?.newExecutionRunId;
  if(!next)return {handle,runId,chain,history};
  if(chain.includes(next))throw Error('Goal chain refused: repeated native run');previous=runId;runId=next;
 }
}

/** One observation, derived solely from exact native history. skip(key) keeps long-polling past conditions the caller already handled; onHistory sees each newly received page. Abort detaches this caller only. */
export async function watchGoalExecution(client:Client,reference:GoalExecutionReference,{signal=new AbortController().signal,skip=()=>false,onHistory}:{signal?:AbortSignal;skip?:(key:string)=>boolean;onHistory?:(page:{runId:string;events:any[]})=>void|Promise<void>}={}):Promise<GoalCondition>{
 if(!reference.goalChain)throw Error('watch requires an exact Goal Workflow chain reference');
 let current:any={runId:reference.runId,chain:[]},token:Uint8Array|undefined;
 const identity=()=>({workflowId:reference.workflowId,runId:reference.runId,currentRunId:current.runId as string,continuationChain:current.chain as string[]});
 const terminal=(events:any[])=>[...events].reverse().find(closing);
 const task=(events:any[])=>[...events].reverse().find((event:any)=>event.workflowTaskFailedEventAttributes||event.workflowTaskTimedOutEventAttributes||event.workflowTaskCompletedEventAttributes);
 try{return await client.connection.withAbortSignal(signal,async()=>{
  current=await resolveGoalChain(client,reference);
  for(;;){
   signal.throwIfAborted();
   const events=current.history.events??[],ended=terminal(events);
   if(ended){
    const description=await current.handle.describe(),completed=ended.workflowExecutionCompletedEventAttributes;
    return {state:'terminal',key:current.runId+':terminal',...identity(),status:description.status.name,...(completed?{result:decode(completed.result)}:{failure:ended.workflowExecutionFailedEventAttributes?.failure??ended.workflowExecutionCanceledEventAttributes??ended.workflowExecutionTerminatedEventAttributes??ended.workflowExecutionTimedOutEventAttributes})};
   }
   if(task(events)&&!task(events).workflowTaskCompletedEventAttributes&&!skip(current.runId+':workflow-task-failed:'+String(task(events).eventId))){
    // Refresh before diagnosing: a successful task may already supersede the snapshot failure.
    const before=current.runId;current=await resolveGoalChain(client,reference);
    if(current.runId!==before){token=undefined;continue;}
    const fresh=current.history.events??[],failed=task(fresh);
    if(terminal(fresh)||!failed||failed.workflowTaskCompletedEventAttributes)continue;
    const key=current.runId+':workflow-task-failed:'+String(failed.eventId);
    if(!skip(key))return {state:'workflow-task-failed',key,...identity(),eventId:String(failed.eventId),failure:failed.workflowTaskFailedEventAttributes??failed.workflowTaskTimedOutEventAttributes};
    continue;
   }
   // Native history is the observation authority; no status query is needed.
   let page:any;
   try{page=await client.connection.withAbortSignal(signal,()=>client.workflowService.getWorkflowExecutionHistory({namespace:client.options.namespace,execution:{workflowId:reference.workflowId,runId:current.runId},historyEventFilterType:1,waitNewEvent:true,nextPageToken:token}));}
   catch(error){signal.throwIfAborted();if(deadline(error))continue;throw error;}
   signal.throwIfAborted();
   const received=page.history?.events??[];
   // Empty infrastructure responses retain the last native cursor rather than restarting history.
   if(page.nextPageToken?.length)token=page.nextPageToken;
   const last=BigInt(events.at(-1)?.eventId??0),fresh=received.filter((row:any)=>BigInt(row.eventId)>last);
   current.history.events=[...events,...fresh];
   if(fresh.length)await onHistory?.({runId:current.runId,events:fresh});
   if(received.some((row:any)=>row.workflowExecutionContinuedAsNewEventAttributes)){
    current=await resolveGoalChain(client,reference);token=undefined;
   }
  }
 });}catch(error){if(signal.aborted)return {state:'detached',...identity()};throw error;}
}

/** Long-poll one exact run's history from its start; stop() decides from the events seen so far. Returns at closure, stop or abort. */
export async function followRunHistory(client:Client,execution:{workflowId:string;runId:string},{signal,stop=()=>false}:{signal:AbortSignal;stop?:(events:any[],fresh:any[])=>boolean|Promise<boolean>}):Promise<{events:any[];closed:boolean;stopped:boolean}>{
 const events:any[]=[];let token:Uint8Array|undefined;
 for(;;){
  signal.throwIfAborted();
  let page:any;
  try{page=await client.connection.withAbortSignal(signal,()=>client.workflowService.getWorkflowExecutionHistory({namespace:client.options.namespace,execution,historyEventFilterType:1,waitNewEvent:true,nextPageToken:token}));}
  catch(error){if(signal.aborted)throw signal.reason??error;if(deadline(error))continue;throw error;}
  if(page.nextPageToken?.length)token=page.nextPageToken;
  const last=BigInt(events.at(-1)?.eventId??0),fresh=(page.history?.events??[]).filter((row:any)=>BigInt(row.eventId)>last);events.push(...fresh);
  if(await stop(events,fresh))return {events,closed:events.some(row=>closing(row)||row.workflowExecutionContinuedAsNewEventAttributes),stopped:true};
  if(events.some(row=>closing(row)||row.workflowExecutionContinuedAsNewEventAttributes))return {events,closed:true,stopped:false};
 }
}

/** Retry a native control on a verified successor when the current run rolled over during the request. */
export async function goalControl<T>(client:Client,reference:GoalExecutionReference,operation:(handle:any)=>Promise<T>):Promise<T>{
 let current=await resolveGoalChain(client,reference);
 for(;;){try{return await operation(current.handle);}catch(error){const next=await resolveGoalChain(client,reference);if(next.runId===current.runId)throw error;current=next;}}
}

/** Native start with the exact identity policies; never a second execution for one workflowId. */
export async function startAuthored(client:Client,{workflowId,type,queue,memo}:{workflowId:string;type:string;queue:string;memo?:Record<string,unknown>},input:unknown,additionalArgs:unknown[]=[]):Promise<string>{
 const handle=await client.workflow.start(type,{workflowId,taskQueue:queue,args:[input,...additionalArgs],...(memo?{memo}:{}),workflowIdConflictPolicy:WorkflowIdConflictPolicy.FAIL,workflowIdReusePolicy:WorkflowIdReusePolicy.REJECT_DUPLICATE});
 return handle.firstExecutionRunId;
}
/** Recover the exact original run of an uncertain start; continued, reset or mismatched histories refuse. */
export async function recoverAuthored(client:Client,{workflowId,type,queue,input,additionalArgs=[],goalChain=false,memo}:{workflowId:string;type:string;queue:string;input:unknown;additionalArgs?:unknown[];goalChain?:boolean;memo?:Record<string,unknown>}):Promise<{state:'missing'}|{state:'refused';reason:string}|{state:'found';workflowId:string;runId:string;status:string}>{
 let description;try{description=await client.workflow.getHandle(workflowId).describe();}catch(error:any){if(error.name==='WorkflowNotFoundError')return {state:'missing'};throw error;}
 let runId=description.runId,history=await client.workflow.getHandle(workflowId,runId,{followRuns:false}).fetchHistory();
 if(goalChain){
  const seen=new Set();for(;;){const start=history.events?.find(event=>event.workflowExecutionStartedEventAttributes)?.workflowExecutionStartedEventAttributes;if(!start?.continuedExecutionRunId)break;if(seen.has(runId))return {state:'refused',reason:'Repeated goal chain'};seen.add(runId);runId=start.continuedExecutionRunId;history=await client.workflow.getHandle(workflowId,runId,{followRuns:false}).fetchHistory();}
  try{const resolved=await resolveGoalChain(client,{workflowId,runId});if(!resolved.chain.includes(description.runId))return {state:'refused',reason:'Latest run is not in the verified goal chain'};}catch(error:any){return {state:'refused',reason:error.message};}
 }
 const started=history.events?.find(event=>event.workflowExecutionStartedEventAttributes)?.workflowExecutionStartedEventAttributes;
 if(!started||started.continuedExecutionRunId||started.originalExecutionRunId&&started.originalExecutionRunId!==runId||started.firstExecutionRunId&&started.firstExecutionRunId!==runId)return {state:'refused',reason:'Continued/reset or absent original history'};
 if(started.workflowType?.name!==type||started.taskQueue?.name!==queue||started.input?.payloads?.length!==1+additionalArgs.length)return {state:'refused',reason:'Original Workflow type/queue/input mismatch'};
 if(canonical(started.input.payloads.map(payload=>defaultPayloadConverter.fromPayload(payload)))!==canonical([input,...additionalArgs]))return {state:'refused',reason:'Original input mismatch'};
 return {state:'found',workflowId,runId,status:description.status.name};
}

/** Submit a correlated Update by stable updateId. Refusal reaches the caller; a lost acknowledgment is recovered from the verified chain, never by a second distinct submission. */
async function submitGoalUpdate(client:Client,reference:GoalExecutionReference,name:string,updateId:string,value:unknown){
 try{return await goalControl(client,reference,handle=>handle.executeUpdate(name,{args:[value],updateId}));}
 catch(error:any){
  if(error?.name==='WorkflowUpdateFailedError')throw Object.assign(Error('Refused: '+(error.cause?.message??error.message)),{refused:true});
  const prior=await readGoalUpdate(client,reference,updateId);if(prior!==undefined)return prior;
  throw error;
 }
}
/** The native outcome of updateId in any run of the verified chain, or undefined when no run accepted it. */
export async function readGoalUpdate(client:Client,reference:GoalExecutionReference,updateId:string):Promise<any>{
 const {chain}=await resolveGoalChain(client,reference);
 for(const runId of [...chain].reverse()){
  try{return await client.workflow.getHandle(reference.workflowId,runId,{followRuns:false}).getUpdateHandle(updateId).result();}
  catch(error:any){if(error?.name==='WorkflowUpdateFailedError')throw Object.assign(Error('Refused: '+(error.cause?.message??error.message)),{refused:true});if(error?.name!=='WorkflowNotFoundError')throw error;}
 }
}
/** Temporal deduplicates an updateId per run without validating new arguments, so the id binds the content: the same message resubmitted correlates, a changed text reaches the validator and is refused. */
export const goalMessageUpdateId=(submission:{messageId:string;text:string;effects?:unknown[]})=>'message-'+submission.messageId+'-'+createHash('sha256').update(JSON.stringify([submission.text,submission.effects??[]])).digest('hex').slice(0,32);
/** Send a durable user message to running work; it reaches later turns automatically and, where supported, the active session. */
export async function submitGoalMessage(client:Client,reference:GoalExecutionReference,submission:{messageId:string;text:string;effects?:import('./goal-workflow-contract.js').UncertainEffect[]}):Promise<GoalMessageAcknowledgment>{
 const value=goalMessageSchema.parse(submission);return await submitGoalUpdate(client,reference,'messageGoal',goalMessageUpdateId(value),value);
}

/** Accepted messageGoal Updates in one run's history: native acceptance, sequence and text. */
export function goalMessagesInHistory(events:any[],runId:string){
 const accepted=new Map<string,{eventId:string;time:unknown;input:any}>(),rows:{messageId:string;sequence:number;text:string;updateId:string;runId:string;acceptedEventId:string;completedEventId:string;acceptedTime:unknown}[]=[];
 for(const event of events){
  const accept=event.workflowExecutionUpdateAcceptedEventAttributes;
  if(accept?.acceptedRequest?.input?.name==='messageGoal')accepted.set(String(event.eventId),{eventId:String(event.eventId),time:event.eventTime,input:decode(accept.acceptedRequest.input.args)});
  const complete=event.workflowExecutionUpdateCompletedEventAttributes,origin=complete&&accepted.get(String(complete.acceptedEventId));
  if(origin&&complete.outcome?.success){const ack=decode(complete.outcome.success);if(ack&&Number.isSafeInteger(ack.sequence)&&!rows.some(row=>row.sequence===ack.sequence))rows.push({messageId:ack.messageId,sequence:ack.sequence,text:origin.input?.text,updateId:complete.meta?.updateId,runId,acceptedEventId:origin.eventId,completedEventId:String(event.eventId),acceptedTime:origin.time});}
 }
 return rows;
}
type DeliveryRow={messageId:string;sequence:number;outcome:string};
type WarningRow={kind:'warning';afterMs:number;dueAt:string;sentAt?:string;outcome:string};
/** Message facts derived from native history, retained turn requests and host delivery.jsonl rows; no other ledger. */
export async function inspectGoalMessages(client:Client,reference:GoalExecutionReference){
 if(!reference.goalEvidenceRoot)return {state:'unavailable',reason:'Goal evidence root absent from execution reference'};
 const resolved=await resolveGoalChain(client,reference),messages:any[]=[],turns:any[]=[],warnings:any[]=[];
 for(const runId of resolved.chain){
  const history=runId===resolved.runId?resolved.history:await client.workflow.getHandle(reference.workflowId,runId,{followRuns:false}).fetchHistory(),events=history.events??[];
  for(const row of goalMessagesInHistory(events,runId))if(!messages.some(message=>message.messageId===row.messageId))messages.push({messageId:row.messageId,sequence:row.sequence,accepted:{runId,eventId:row.acceptedEventId,completedEventId:row.completedEventId,time:row.acceptedTime}});
  const activityIds=events.flatMap((event:any)=>event.activityTaskScheduledEventAttributes?.activityType?.name==='goalWorkflowTurn'?[event.activityTaskScheduledEventAttributes.activityId]:[]);
  const artifacts=inspectTurnArtifacts(reference.goalEvidenceRoot,{workflowId:reference.workflowId,runId},activityIds);
  for(const attempt of artifacts.attempts){
   const directory=attempt.files.find((file:any)=>file.path.endsWith('request.json'))?.path.slice(0,-'/request.json'.length);if(!directory)continue;
   let request:any;try{request=JSON.parse(readFileSync(join(directory,'request.json'),'utf8'));}catch{continue;}
   // Only a delivery file the artifact listing admitted as a regular file is read; a symlink is never followed.
   const deliveryPath=join(directory,'delivery.jsonl'),rows:(DeliveryRow|WarningRow)[]=attempt.files.some((file:any)=>file.path===deliveryPath)?readFileSync(deliveryPath,'utf8').split('\n').filter(Boolean).flatMap(line=>{try{return [JSON.parse(line)];}catch{return [];}}):[];
   const identity={runId,activityId:attempt.identity.activityId,attempt:attempt.identity.attempt,role:request.role};
   for(const row of rows)if('kind' in row&&row.kind==='warning')warnings.push({...identity,afterMs:row.afterMs,dueAt:row.dueAt,...(row.sentAt?{sentAt:row.sentAt}:{}),outcome:row.outcome});
   turns.push({...identity,included:(request.messages??[]).map((message:any)=>message.messageId),delivery:rows.filter((row):row is DeliveryRow=>!('kind' in row))});
  }
 }
 const closed=(resolved.history.events??[]).some(closing);
 return {state:'available',messages:messages.sort((a,b)=>a.sequence-b.sequence).map(message=>{
  const includedIn=turns.filter(turn=>turn.included.includes(message.messageId)).map(({runId,activityId,attempt,role})=>({runId,activityId,attempt,role}));
  const delivery=turns.flatMap(turn=>turn.delivery.filter((row:DeliveryRow)=>row.messageId===message.messageId).map((row:DeliveryRow)=>({runId:turn.runId,activityId:turn.activityId,attempt:turn.attempt,role:turn.role,outcome:row.outcome})));
  // A closed chain whose turns never included the message cannot deliver it any more.
  const injection=delivery.some(row=>row.outcome==='injected')?'injected':delivery.some(row=>row.outcome==='uncertain')?'uncertain':closed&&!includedIn.length?'undelivered':'next-turn';
  return {...message,includedIn,delivery,injection};
 }),warnings,coverage:'Acceptance from native history; inclusion from retained turn requests; injection from host delivery rows. A message no live session received reaches the next fresh turn; undelivered means the goal closed before any turn included it. Each work warning row belongs to the one turn whose host armed it: injected, unsupported or uncertain is the live route answer at sentAt; not-active means no prompt was in flight at dueAt; not-due means the turn ended before dueAt.'};
}
