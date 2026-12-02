/** Exact native Goal Workflow chain: start, messages and history. Shared by the CLI and goal Activities; no registry or cursor store. */
import {createHash} from 'node:crypto';
import type {Client} from '@temporalio/client';
import {defaultPayloadConverter,WorkflowIdConflictPolicy,WorkflowIdReusePolicy} from '@temporalio/common';
import {goalMessageSchema,type GoalMessageAcknowledgment} from './goal-workflow-contract.js';

/** A saved exact execution reference; goalChain marks a Goal Workflow whose identity follows verified Continue-As-New edges. */
export type GoalExecutionReference={workflowId:string;runId:string;goalChain?:boolean;address?:string;namespace?:string;goalEvidenceRoot?:string;[key:string]:unknown};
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
