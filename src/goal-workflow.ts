import {waitForProvider} from './provider-wait.js';
/** Durable goal-assessment loop. Temporal owns order, limits, messages and acknowledged results; host Activities own effects.
 * bounds.workRounds bounds the work phases. A round is consumed when its work phase is dispatched; an assessment opportunity precedes
 * every work round and follows the last one unless bounds.assessAfterLastWork is false. Each opportunity settles by a dispatch or a terminal decision within ASSESSMENT_ATTEMPTS
 * unsettled attempts; provider-limit waits are not counted. Terminal reasons: achieved or exhausted. Native cancellation is the third reason. */
import {proxyActivities,ActivityCancellationType,type ActivityOptions,defineQuery,defineUpdate,setHandler,condition,sleep,isCancellation,ContinueAsNew,workflowInfo,continueAsNew,allHandlersFinished} from '@temporalio/workflow';
import {ActivityFailure,ChildWorkflowFailure} from '@temporalio/common';
import {goalWorkflowInputSchema,goalMessageSchema,type GoalWorkflowInput,type GoalWorkflowStatus,type GoalWorkflowResult,type UncertainEffect,type GoalAdmission,type GoalTurnRequest,type GoalTurnResult,type WorkReport,type TurnEvidence,type GoalContinuation,type GoalMessage,type GoalMessageSubmission,type GoalMessageAcknowledgment,type GoalAttemptFailure,type GoalTerminalState,type GoalSessionCheckpoint,type ConfirmedGoal} from './goal-workflow-contract.js';
export * from './goal-workflow-contract.js';
import {nativeAttemptOptions,nativeAttemptTimeoutMs} from './native-attempt.js';
/** The Goal turn Activity's options: the owner's single-attempt common options and derived deadline, then the caller's admitted native
 * activityOptions (the input schema refuses runtime-owned fields). Admission and archive Activities keep their deadlines. */
export function goalTurnActivityOptions(common:ActivityOptions,turnTimeoutMs:number|undefined,requested:GoalWorkflowInput['activityOptions']):ActivityOptions{
 return {...common,...nativeAttemptOptions({scheduleToCloseTimeoutMs:turnTimeoutMs===undefined?nativeAttemptTimeoutMs:2*turnTimeoutMs+30000}),...(requested as ActivityOptions|undefined)};
}
export const goalWorkflowStatus=defineQuery<GoalWorkflowStatus>('goalWorkflowStatus');
/** Durable user message for running work. It steers within the fixed goal and grants no allowance, goal revision or tools. */
export const messageGoal=defineUpdate<GoalMessageAcknowledgment,[GoalMessageSubmission]>('messageGoal');
/** Removed controls. They remain declared only so existing callers receive an immediate typed refusal; no progress depends on them. */
export const decideGoal=defineUpdate<never,[unknown]>('decideGoal');
export const reassessGoal=defineUpdate<never,[unknown]>('reassessGoal');
export const removedGoalControl='This Goal workflow never waits for external decisions or recovery; it continues autonomously through its admitted work rounds and assessments';
/** Unsettled attempts (admission or assessment failure, withheld work) allowed at one assessment opportunity.
 * Each can change between attempts: a dispatched model turn, a transient provider failure or newly observed state. */
export const ASSESSMENT_ATTEMPTS=3;
/** Configuration, selection, account, binding and pinned-module checks refuse before any prompt is sent; identical inputs refuse again,
 * so such a refusal ends its opportunity at once instead of being repeated. Provider limits and transient provider failures are not deterministic. */
export function deterministicRefusal(result:{preDispatchRefusal?:boolean;providerLimit?:unknown;kind?:string}):boolean {
 return !!result.preDispatchRefusal&&!result.providerLimit&&['permission','unsupported','authority'].includes(result.kind??'');
}
type Activities={
 goalWorkflowAdmit(request:{input:GoalWorkflowInput;revision:number;continuation?:GoalContinuation}):Promise<GoalAdmission>;
 goalWorkflowArchive(state:GoalContinuation):Promise<string>;
 goalWorkflowTurn(request:GoalTurnRequest):Promise<GoalTurnResult>;
};
/** Bounded serializable diagnostic; formatting never throws. */
export function describeFailure(error:unknown):string {
 try{
  // Activity and child wrappers carry the actual failure as their cause.
  let cause:any=error;while((cause instanceof ActivityFailure||cause instanceof ChildWorkflowFailure)&&cause.cause)cause=cause.cause;
  const text=String(cause instanceof Error?cause.message:cause);
  // A cancelled cause can carry an empty message; the wrapper and cause type still identify the failure.
  return (text||[(error as any)?.message,cause?.name].filter(Boolean).join(': ')||'Unknown failure').slice(0,4000);
 }catch{return 'Unserializable failure';}
}

export async function goalWorkflow(raw:GoalWorkflowInput,continuation?:GoalContinuation):Promise<GoalWorkflowResult> {
 // Fallback state exists before any fallible operation, so every path can report truthfully.
 // A fresh execution accepts its initial input messages before any handler can accept another; a continuation already carries them.
 const initial:GoalMessage[]=continuation?[]:(goalWorkflowInputSchema.safeParse(raw).data?.messages??[]).map((message,index)=>({...message,sequence:index+1}));
 const messages:GoalMessage[]=[...(continuation?.messages??initial)],failures:GoalAttemptFailure[]=[...(continuation?.failures??[])],evidence:TurnEvidence[]=[...(continuation?.evidence??[])];
 const latestMessage=()=>messages.at(-1)?.sequence??0;
 const status:GoalWorkflowStatus={phase:'admitting',iteration:continuation?.iteration??0,workRounds:0,workRoundsUsed:continuation?.workRoundsUsed??0,assessments:continuation?.assessments??0,archive:continuation?.archive,assessment:continuation?.assessment,assessmentAvailability:continuation?.assessmentAvailability,failures,messageSequence:latestMessage()};
 // Unsettled attempts at the current assessment opportunity; a work dispatch starts the next opportunity at zero.
 let opportunityAttempts=continuation?.opportunityAttempts??0;
 let closed=false,goal:ConfirmedGoal|undefined=continuation?.goal;
 // Uncertain actions stay attached until assessed as settled; recovery and independent work may continue, but achievement is refused.
 let unsettled:UncertainEffect[]=[...(continuation?.effects??[])];for(const effect of initial.flatMap(message=>message.effects??[]))if(!unsettled.some(row=>row.id===effect.id))unsettled.push(effect);
 let unassessed:number[]=[...(continuation?.unassessed??[])];
 let review:GoalTurnRequest['review']=continuation?.review,latestWork:WorkReport|undefined=continuation?.work,incomplete:string|undefined=continuation?.incomplete;
 const checkpoints:Partial<Record<'assess'|'work',GoalSessionCheckpoint>>={...(continuation?.checkpoints??{})};
 let continuationAdmitted=!continuation;
 // The first assessment of a fresh execution evaluates its initial messages.
 let assessedMessageSequence=continuation?continuation.assessedMessageSequence??(continuation.unassessed?.length?Math.min(...continuation.unassessed)-1:latestMessage()):0;
 setHandler(goalWorkflowStatus,()=>status);
 // Messages are accepted in any phase. A resubmitted identity returns its prior acknowledgment, including after rollover; it never adds a second message.
 const acknowledge=(message:GoalMessage):GoalMessageAcknowledgment=>({messageId:message.messageId,sequence:message.sequence,state:'accepted'});
 setHandler(messageGoal,raw=>{
  const submitted=goalMessageSchema.parse(raw),prior=messages.find(message=>message.messageId===submitted.messageId);if(prior)return acknowledge(prior);
  const message={...submitted,sequence:latestMessage()+1};messages.push(message);for(const effect of submitted.effects??[])if(!unsettled.some(row=>row.id===effect.id))unsettled.push(effect);status.messageSequence=message.sequence;return acknowledge(message);
 },{validator:raw=>{
  const submitted=goalMessageSchema.parse(raw),prior=messages.find(message=>message.messageId===submitted.messageId);
  if(prior&&(prior.text!==submitted.text||JSON.stringify(prior.effects??[])!==JSON.stringify(submitted.effects??[])))throw Error('Message '+submitted.messageId+' was already accepted with different text');
  if(closed&&!prior)throw Error('Goal workflow has finished; no later turn can receive the message');
 }});
 for(const removed of [decideGoal,reassessGoal])setHandler(removed,(_request:unknown)=>{throw Error(removedGoalControl);},{validator:(_request:unknown)=>{throw Error(removedGoalControl);}});
 const record=(stage:string,reason:string)=>{failures.push({iteration:status.iteration,workRound:status.workRoundsUsed,stage,reason:reason.slice(0,4000)});};
 const finish=(state:GoalTerminalState,reason:string,extra:Partial<GoalWorkflowResult>={}):GoalWorkflowResult=>{
  closed=true;status.phase=state;status.reason=reason;
  const pendingMessages=messages.filter(message=>message.sequence>assessedMessageSequence);
  unassessed=pendingMessages.map(message=>message.sequence);
  return {effects:unsettled,review:review?{...review,workflowId:review.workflowId??workflowInfo().workflowId}:undefined,work:latestWork,incomplete,pendingMessages,state,workRounds:status.workRounds,workRoundsUsed:status.workRoundsUsed,assessments:status.assessments,goal,assessment:status.assessment,assessmentAvailability:status.assessmentAvailability??'unavailable',unsettled:unsettled.map(effect=>effect.id),...(unassessed.length?{unevaluatedMessages:[...unassessed]}:{}),failures:[...failures],reason,evidence,archive:status.archive,...extra};
 };

 // Configuration and continuation admission. An invalid admitted configuration cannot be corrected inside this run.
 let input:GoalWorkflowInput;
 try{
  // Envelopes from the earlier passes-counting runtime are not reinterpreted; that execution stays on its installed runtime.
  if(continuation&&typeof (continuation as Partial<GoalContinuation>).workRoundsUsed!=='number')throw Error('Goal continuation was written by an incompatible passes runtime; keep that execution on its installed runtime');
  input=goalWorkflowInputSchema.parse(raw);
  const native=workflowInfo();
  if(continuation&&(!native.continuedFromExecutionRunId||native.continuedFromExecutionRunId!==continuation.previousRunId))throw Error('Goal continuation requires the exact native predecessor');
  if(native.continuedFromExecutionRunId&&!continuation)throw Error('Goal continuation state missing');
 }catch(error){
  return finish('exhausted','Invalid admitted Goal configuration: '+describeFailure(error),{assessmentAvailability:'prevented',authority:{kind:'resources',required:'A valid Goal workflow input and continuation for this execution: '+describeFailure(error)}});
 }
 const workRounds=(input.bounds as {workRounds:number}).workRounds,bounds=input.bounds??{};status.workRounds=workRounds;
 const noAssessmentFollows=()=>bounds.assessAfterLastWork===false&&workRounds>0&&status.workRoundsUsed>=workRounds;
 // Every Activity has one attempt and a finite total deadline; a failed attempt becomes evidence for the next attempt.
 const common:ActivityOptions={heartbeatTimeout:'60 seconds',cancellationType:ActivityCancellationType.WAIT_CANCELLATION_COMPLETED,retry:{maximumAttempts:1}};
 const {goalWorkflowAdmit:admit,goalWorkflowArchive:archive}=proxyActivities<Activities>({...common,scheduleToCloseTimeout:'5 minutes'});
 // Without an explicit turn deadline the existing native ceiling still bounds the single attempt's total schedule-to-close time.
 const {goalWorkflowTurn:turn}=proxyActivities<Activities>(goalTurnActivityOptions(common,bounds.turnTimeoutMs,input.activityOptions));

 /** Rollover is quiescent: a completed attempt boundary with no active Activity or child; every counter is carried unchanged. */
 async function rollover():Promise<never> {
  await condition(allHandlersFinished);
  const state:GoalContinuation={assessedMessageSequence,previousRunId:workflowInfo().runId,archive:status.archive,...(goal?{goal}:{}),iteration:status.iteration,workRoundsUsed:status.workRoundsUsed,assessments:status.assessments,opportunityAttempts,checkpoints,effects:unsettled,assessment:status.assessment,...(status.assessmentAvailability?{assessmentAvailability:status.assessmentAvailability}:{}),work:latestWork,review,incomplete,evidence,messages:[...messages],failures,unassessed};
  // One bounded archive attempt. On failure the complete state stays in the native continuation instead of being dropped.
  let retained:string|undefined,archiveFailure:string|undefined;
  try{retained=await archive(state);}catch(error){if(isCancellation(error))throw error;archiveFailure=describeFailure(error);}
  // Messages accepted while the archive Activity ran are carried too; nothing can be accepted between this check and continueAsNew.
  await condition(allHandlersFinished);
  const next:GoalContinuation={...state,messages:[...messages],...(retained?{archive:retained,evidence:[]}:{archiveFailure})};
  return await continueAsNew<typeof goalWorkflow>(input,next);
 }

 /** One attempt at the current assessment opportunity. The loop derives a dispatch from workRoundsUsed; providerWait marks an attempt that
  * only waited out a recognized provider limit before dispatch and is not counted toward ASSESSMENT_ATTEMPTS. */
 type AttemptOutcome={terminal:GoalWorkflowResult}|{pace:boolean;providerWait?:true;waited?:true};
 const exhaustedReason=(lead:string)=>{
  const remaining=status.assessment?.remaining.length?' Remaining: '+status.assessment.remaining.join('; ')+'.':'';
  return lead+remaining+(unassessed.length?' Unevaluated messages: '+unassessed.join(', ')+'.':'')+(incomplete?' Last work phase incomplete: '+incomplete:'')+(unsettled.length?' Unsettled actions: '+unsettled.map(effect=>effect.id).join(', '):'');
 };
 async function runAttempt(final:boolean):Promise<AttemptOutcome> {
  status.assessmentAvailability='unavailable';
  // 1. Bounded admission and restoration of the fixed goal. Operational failure is evidence; only an identity/configuration mismatch is an authority conflict.
  status.phase='admitting';
  let admission:GoalAdmission;
  try{admission=await admit({input,revision:goal?.revision??0,...(!continuationAdmitted&&continuation?{continuation}:{})});}
  catch(error){if(isCancellation(error))throw error;admission={state:'refused',kind:'unavailable',reason:describeFailure(error)};}
  if(admission.state==='refused'){
   if(admission.kind==='authority')status.assessmentAvailability='prevented';
   record('admission',admission.reason);return {pace:true};
  }
  continuationAdmitted=true;goal=admission.goal;status.goal=goal;
  // 2. One logical assessment of the latest state and retained work evidence; provider-limit waits stay inside it.
  status.phase='assessing';status.assessments++;
  let assessedSequence=latestMessage();
  let assessed:GoalTurnResult|undefined;
  for(;;){
  assessedSequence=latestMessage();
  try{assessed=await turn({input,role:'assess',checkpoint:checkpoints.assess,iteration:status.iteration,workRounds,workRoundsUsed:status.workRoundsUsed,finalAssessment:final,goal,workFailure:incomplete,assessment:status.assessment,work:latestWork,archive:status.archive,effects:unsettled,review,messages:[...messages],messageSequence:assessedSequence,failures:failures.slice(-10)});}
  catch(error){if(isCancellation(error))throw error;record('assessment','Assessment unavailable: '+describeFailure(error));return {pace:true};}
  if(assessed.state==='incomplete'&&assessed.providerLimit){
   if(assessed.evidence)evidence.push(assessed.evidence);
   for(const effect of assessed.effects??[])if(!unsettled.some(row=>row.id===effect.id))unsettled.push(effect);
   incomplete=assessed.reason;
   await waitForProvider(assessed.providerLimit,'assessment',value=>{status.providerWait=value;},assessed.evidence);continue;
  }
  break;
  }
  if(assessed.state==='goal-edited'){record('assessment','GOAL.md differed from the fixed goal; admission restores it in the next attempt');return {pace:true};}
  if(assessed.state==='incomplete'){
   if(assessed.evidence)evidence.push(assessed.evidence);
   for(const effect of assessed.effects??[])if(!unsettled.some(row=>row.id===effect.id))unsettled.push(effect);
   if(assessed.kind==='authority')status.assessmentAvailability='prevented';
   record('assessment','Assessment incomplete ('+assessed.kind+'): '+assessed.reason);
   if(deterministicRefusal(assessed))return {terminal:finish('exhausted',exhaustedReason('The assessment was refused before any prompt was dispatched ('+assessed.kind+'): '+assessed.reason+'. Identical inputs refuse again, so it was not repeated; '+(workRounds-status.workRoundsUsed)+' of '+workRounds+' admitted work rounds were not used.'))};
   return {pace:true};
  }
  if(assessed.state!=='complete'||assessed.role!=='assess'){record('assessment','Unexpected assessment role');return {pace:true};}
  // 3. A valid current assessment. Only it can establish achievement; an older one is never reused for that decision.
  if(assessed.checkpoint)checkpoints.assess=assessed.checkpoint;
  if(assessed.evidence.continuity?.recovery)record('assessment','Assessor conversation reconstructed: '+assessed.evidence.continuity.recovery);
  evidence.push(assessed.evidence);status.assessment=assessed.report;status.assessmentAvailability='valid';review=undefined;latestWork=undefined;incomplete=undefined;
  const report=assessed.report,handled=assessed.effects;
  unsettled=[...unsettled.filter(effect=>!handled.some(row=>row.id===effect.id)),...handled.filter(effect=>report.effects.some(row=>row.id===effect.id&&row.state==='uncertain'))];
  assessedMessageSequence=assessedSequence;
  unassessed=messages.filter(message=>message.sequence>assessedSequence).map(message=>message.sequence);
  // 4. Authority limitations remain assessment context; they do not terminate the run.

  // After the last work round no work can follow, so a valid continuing assessment is final; messages it did not see are reported unevaluated.
  if(final&&report.decision==='continue')return {terminal:finish('exhausted',exhaustedReason('The final assessment after '+status.workRoundsUsed+' of '+workRounds+' admitted work rounds did not establish achievement.'))};
  // A message or uncertain action handed over while this assessment ran is evaluated by another attempt at this opportunity.
  const handedOver=unsettled.some(effect=>!handled.some(row=>row.id===effect.id));
  if(unassessed.length||handedOver)return {pace:false};
  if(report.decision==='achieved'){
   if(!unsettled.length)return {terminal:finish('achieved',report.progress)};
   record('achievement','Achievement refused: uncertain effects remain unsettled');return {pace:true};
  }
  // A continuing assessment that waits on an external event holds a durable timer instead of dispatching work; a message ends it early.
  const due=report.wait?Date.parse(report.wait.until)-Date.now():0;
  if(report.wait&&due>0){
   status.phase='waiting';status.wait={...report.wait};
   try{await condition(()=>latestMessage()>assessedSequence,due);}finally{status.wait=undefined;}
   return {pace:false,waited:true};
  }
  // 5. A valid continuing assessment can dispatch in-scope work with unresolved effects retained.
  if(!report.scope.withinScope||report.scope.concerns.length){record('assessment','Work withheld: unresolved scope concerns');return {pace:true};}
  status.phase='working';
  // The work round is consumed here, synchronously in Workflow code, immediately before its effectful work is dispatched.
  status.workRoundsUsed++;
  const request:GoalTurnRequest={input,role:'work',checkpoint:checkpoints.work,iteration:status.iteration,workRounds,workRoundsUsed:status.workRoundsUsed,finalAssessment:false,goal,assessment:report,archive:status.archive,effects:unsettled};
  let worked:GoalTurnResult;
  try{for(;;){worked=await turn({...request,messages:[...messages],messageSequence:latestMessage()});if(worked.state!=='incomplete'||!worked.providerLimit||!worked.preDispatchRefusal)break;await waitForProvider(worked.providerLimit,'work',value=>{status.providerWait=value;},worked.evidence);}}
  catch(error){
   if(isCancellation(error))throw error;
   // The attempt may have acted before it was lost; the next assessment observes before anything is repeated.
   incomplete=describeFailure(error);
   if(error instanceof ActivityFailure&&error.activityId)review={runId:workflowInfo().runId,activityId:error.activityId,attempt:1,incomplete};
   // Without a following assessment nothing observes the lost turn here, so its possible effects travel with the result.
   if(noAssessmentFollows())unsettled.push({id:workflowInfo().runId+'/'+(review?.activityId??'work')+'/1:work-turn',tool:'work-turn',args:{review},reason:'The last work turn was not acknowledged and no assessment followed; observe the checkout and attempt evidence before repeating'});
   record('work',incomplete);return {pace:true};
  }
  if(worked.state==='goal-edited'){record('work','GOAL.md differed from the fixed goal; no work ran');return {pace:true};}
  if(worked.state==='incomplete'){
   incomplete=worked.reason;
   for(const effect of worked.effects??[])if(!unsettled.some(row=>row.id===effect.id))unsettled.push(effect);
   if(worked.evidence){evidence.push(worked.evidence);review={runId:worked.evidence.runId??workflowInfo().runId,activityId:worked.evidence.activityId,attempt:worked.evidence.attempt,incomplete};}

   // The provider wait exists for the next assessment; with none following, the result is returned at once.
   record('work','Work incomplete ('+worked.kind+'): '+worked.reason);
   // The round is already consumed, so pacing would only dispatch the same refused worker after every later assessment.
   if(deterministicRefusal(worked))return {terminal:finish('exhausted',exhaustedReason('Work round '+status.workRoundsUsed+' was consumed without dispatching a prompt: the work turn was refused ('+worked.kind+'): '+worked.reason+'. Identical inputs refuse again, so it was not repeated; '+(workRounds-status.workRoundsUsed)+' of '+workRounds+' admitted work rounds were not used.'))};
   if(worked.providerLimit&&!noAssessmentFollows()){await waitForProvider(worked.providerLimit,'work',value=>{status.providerWait=value;},worked.evidence);return {pace:false};}return {pace:true};
  }
  if(worked.state!=='complete'||worked.role!=='work'){record('work','Unexpected working result');return {pace:true};}
  if(worked.checkpoint)checkpoints.work=worked.checkpoint;
  evidence.push(worked.evidence);review={runId:worked.evidence.runId??workflowInfo().runId,activityId:worked.evidence.activityId,attempt:worked.evidence.attempt};latestWork=worked.report;incomplete=undefined;
  return {pace:false};
 }

 for(;;){
  if(workflowInfo().continueAsNewSuggested)return await rollover();
  // The selected bound ends the execution after its last dispatched work round; no assessment follows, and a lost last work turn travels as an unsettled work-turn effect.
  if(noAssessmentFollows())return finish('exhausted',exhaustedReason('The last of '+workRounds+' admitted work rounds finished; this execution selects no assessment after its last work round.'));
  status.iteration++;
  const roundsBefore=status.workRoundsUsed,final=roundsBefore>=workRounds;
  let outcome:AttemptOutcome;
  try{outcome=await runAttempt(final);}
  catch(error){if(isCancellation(error)||error instanceof ContinueAsNew)throw error;record('attempt','Unexpected attempt failure: '+describeFailure(error));outcome={pace:true};}
  if('terminal' in outcome)return outcome.terminal;
  // A dispatched work round or a completed wait settles the opportunity.
  if(status.workRoundsUsed>roundsBefore||outcome.waited)opportunityAttempts=0;
  else if(!outcome.providerWait&&++opportunityAttempts>=ASSESSMENT_ATTEMPTS){
   const opportunity=final?'The final assessment opportunity':'The assessment opportunity '+(roundsBefore?'after work round '+roundsBefore:'before the first work round');
   const availability=status.assessmentAvailability==='valid'?'':' No valid assessment was available'+(status.assessmentAvailability==='prevented'?' (authority conflict)':'')+'; achievement is unverified.';
   return finish('exhausted',exhaustedReason(opportunity+' of '+workRounds+' admitted work rounds remained unsettled after '+ASSESSMENT_ATTEMPTS+' attempts; '+(workRounds-roundsBefore)+' work rounds were not used.'+availability));
  }
  if(outcome.pace&&!noAssessmentFollows()){status.phase='pacing';await sleep('60 seconds');}
 }
}
