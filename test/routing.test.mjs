// Plain Goal Direct routing through the real goalWorkflow, ported from the reference
// packages/pipeline/tests/goal-workflow-routing.test.mjs (openspec-temporal 19467ebc). GOAL_IMPLEMENTATION_ROOT selects the built
// implementation under test, so the same scenarios run against this repository (default) and the reference package.
// Not ported: planned preparation, predecessor import and the goal watch CLI, which this example does not include (docs/AUDIT.md).
import {mkdtempSync,writeFileSync,readFileSync,mkdirSync,symlinkSync,realpathSync} from 'node:fs';import {tmpdir} from 'node:os';
import test from 'node:test';import assert from 'node:assert/strict';import {join,dirname} from 'node:path';import {createRequire} from 'node:module';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {Worker,bundleWorkflowCode} from '@temporalio/worker';import {TestWorkflowEnvironment} from '@temporalio/testing';import {Context,heartbeat} from '@temporalio/activity';import {ApplicationFailure} from '@temporalio/common';
const cli=process.env.TEMPORAL_CLI??execFileSync('which',['temporal'],{encoding:'utf8'}).trim();
const repository=fileURLToPath(new URL('..',import.meta.url));
const installed=process.env.GOAL_IMPLEMENTATION_ROOT??repository,require=createRequire(join(installed,'package.json'));
const goal=extra=>'# Goal\n\n## Intent\nI want the state to be done.\n\n## In scope\n- The state.'+(extra??'')+'\n\n## Out of scope\n- Anything else.\n\n## Achievement evidence\n- Observed state.\n';
const input={resource:{host:'fixture',storage:'/fixture',version:'1'},goalSha256:'a'.repeat(64),backend:{kind:'acp',agent:'fixture',model:'fixture-model',effort:'low'},bounds:{workRounds:2,turnTimeoutMs:10000}};
const assessment=(decision,extra={})=>({decision,achieved:decision==='achieved'?[{claim:'done',observationIds:['obs-1']}]:[],remaining:decision==='achieved'?[]:['unproven'],progress:decision,scope:{withinScope:true,concerns:[]},effects:[],nextWork:'next',assumptions:[],authority:null,...extra});
const work=(extra={})=>({outcome:'progressed',summary:'did work',contribution:'toward goal',verification:[],assumptions:[],...extra});
const complete=(role,report,request,extra={})=>({state:'complete',role,report,...(role==='assess'?{effects:[]}:{}),evidence:{directory:'/evidence/'+role+request.iteration,activityId:Context.current().info.activityId,attempt:1,sessionId:role+'-session-'+request.iteration},...extra});
// Update refusals carry the Workflow validator's reason as their cause.
const refused=(promise,pattern)=>assert.rejects(promise,error=>error.name==='WorkflowUpdateFailedError'&&pattern.test(error.cause?.message));
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const gate=()=>{let open;const opened=new Promise(resolve=>{open=resolve;});return {open,opened};};
const scheduledOf=(history,name)=>history.events.map(event=>event.activityTaskScheduledEventAttributes).filter(row=>row?.activityType?.name===name);
const timers=history=>history.events.filter(event=>event.timerStartedEventAttributes).length;
const rounds=turns=>turns.map(row=>[row.role,row.workRoundsUsed,row.finalAssessment]);
/** A client whose executeUpdate reaches the server and is accepted, then loses its response, as a connection dropped after acceptance would. */
const responseLost=client=>{
 const bound=(target,key)=>typeof target[key]==='function'?target[key].bind(target):target[key];
 const workflow=new Proxy(client.workflow,{get:(target,key)=>key!=='getHandle'?bound(target,key):(...args)=>new Proxy(target.getHandle(...args),{get:(handle,name)=>name!=='executeUpdate'?bound(handle,name):async(...update)=>{await handle.executeUpdate(...update);throw Object.assign(Error('Connection lost after the server accepted the Update'),{code:14});}})});
 return new Proxy(client,{get:(target,key)=>key==='workflow'?workflow:bound(target,key)});
};
/** The maintained goalWorkflow behind test-only interceptors: a rollover trigger and a shortened (still scheduled) 60-second pacing timer. */
async function testBundle(){
 const root=realpathSync(mkdtempSync(join(tmpdir(),'goal-routing-')));mkdirSync(join(root,'node_modules'),{recursive:true});symlinkSync(dirname(dirname(require.resolve('@temporalio/workflow/package.json'))),join(root,'node_modules/@temporalio'),'dir');
 const fixture=name=>readFileSync(join(repository,'test/fixtures',name),'utf8');
 writeFileSync(join(root,'workflows.ts'),fixture('goal-rollover-workflows.ts').replace('GOAL_WORKFLOW_MODULE',join(installed,'dist/src/goal-workflow.js')));
 writeFileSync(join(root,'rollover-interceptor.ts'),fixture('goal-rollover-interceptor.ts'));
 writeFileSync(join(root,'pacing-interceptor.ts'),fixture('goal-pacing-interceptor.ts'));
 return await bundleWorkflowCode({workflowsPath:join(root,'workflows.ts'),workflowInterceptorModules:[join(root,'rollover-interceptor.ts'),join(root,'pacing-interceptor.ts')]});
}
let env,bundle;
test.before(async()=>{env=await TestWorkflowEnvironment.createLocal({server:{executable:{type:'existing-path',path:cli}}});bundle=await testBundle();});
test.after(async()=>{await env?.teardown();});
/** Run one scripted scenario through the real Workflow; `turn` scripts host results, `admit` scripts admission, `drive` acts as the caller.
 * advanceGoalPreparation is registered only to prove plain Direct never schedules it. */
async function scenario(name,{turn,admit,archive,drive,bounds={},extra={}}){
 const turns=[],admits=[],preparations=[],queue='goal-'+name+'-'+Date.now();
 const activities={advanceGoalPreparation:async request=>{preparations.push(request);throw Error('Plain Goal Direct has no preparation stage');},goalWorkflowAdmit:async request=>{admits.push(request);if(admit){const scripted=await admit(request,admits.length);if(scripted)return scripted;}return {state:'admitted',goal:request.continuation?.goal??{revision:request.revision,sha256:'a'.repeat(64),text:goal()}};},goalWorkflowArchive:archive??(async state=>'/archive/'+state.previousRunId),goalWorkflowTurn:async request=>{turns.push(request);return turn(request,turns.filter(row=>row.role===request.role).length);}};
 const worker=await Worker.create({connection:env.nativeConnection,taskQueue:queue,workflowBundle:{code:bundle.code},activities});
 return await worker.runUntil(async()=>{
  const handle=await env.client.workflow.start('goalWorkflow',{workflowId:queue,taskQueue:queue,args:[{...input,...extra,bounds:bounds===null?undefined:{...input.bounds,...bounds}}]});
  const status=async(predicate)=>{for(let n=0;n<300;n++){const value=await handle.query('goalWorkflowStatus');if(predicate(value))return value;await sleep(20);}throw Error('Status not reached');};
  const message=(messageId,text,updateId)=>handle.executeUpdate('messageGoal',{args:[{messageId,text}],...(updateId?{updateId}:{})});
  const driven=drive?await drive({handle,status,message}):undefined;
  let result,failure;try{result=await handle.result();}catch(error){failure=error;}
  return {result,failure,turns,admits,preparations,driven,history:await handle.fetchHistory()};
 });
}

test('assessment comes first, a valid negative assessment dispatches work, and a later fresh assessment decides achievement',async()=>{
 const {result,turns}=await scenario('adapt',{turn:(request,n)=>request.role==='work'?complete('work',work({summary:'A different approach after discovery'}),request):complete('assess',assessment(n===1?'continue':'achieved'),request)});
 assert.equal(result.state,'achieved');assert.equal(result.workRoundsUsed,1);assert.equal(result.workRounds,2);assert.equal(result.assessments,2);assert.equal(result.assessmentAvailability,'valid');assert.deepEqual(turns.map(row=>row.role),['assess','work','assess']);
 assert.equal(turns[1].assessment.decision,'continue');assert.deepEqual(turns[1].assessment.remaining,['unproven']);assert.match(turns[2].work.summary,/different approach/);assert.equal(turns[2].goal.revision,0);
 assert.deepEqual(rounds(turns),[['assess',0,false],['work',1,false],['assess',1,false]],'work round 1 is counted at its dispatch; the next assessment can still dispatch');
 assert.deepEqual(result.evidence.map(row=>row.sessionId),['assess-session-1','work-session-1','assess-session-2']);
});

const continuing=request=>request.role==='work'?complete('work',work(),request):complete('assess',assessment('continue'),request);
test('one work round permits exactly one work phase between the initial and the final assessment',async()=>{
 const {result,turns,history}=await scenario('one-round',{bounds:{workRounds:1},turn:continuing});
 assert.equal(result.state,'exhausted');assert.equal(result.workRounds,1);assert.equal(result.workRoundsUsed,1);assert.equal(result.assessments,2);assert.equal(result.assessmentAvailability,'valid');
 assert.deepEqual(rounds(turns),[['assess',0,false],['work',1,false],['assess',1,true]]);
 assert.match(result.reason,/final assessment after 1 of 1 admitted work rounds did not establish achievement/);assert.doesNotMatch(result.reason,/unverified/);
 assert.equal(timers(history),0,'successful attempts are not paced');
});

test('three work rounds permit three work phases and four logical assessments',async()=>{
 const {result,turns}=await scenario('three-rounds',{bounds:{workRounds:3},turn:continuing});
 assert.equal(result.state,'exhausted');assert.equal(result.workRoundsUsed,3);assert.equal(result.assessments,4);
 assert.deepEqual(rounds(turns),[['assess',0,false],['work',1,false],['assess',1,false],['work',2,false],['assess',2,false],['work',3,false],['assess',3,true]]);
 const early=await scenario('three-rounds-early',{bounds:{workRounds:3},turn:(request,n)=>request.role==='work'?complete('work',work(),request):complete('assess',assessment(n===2?'achieved':'continue'),request)});
 assert.equal(early.result.state,'achieved','an earlier assessment ends the run when it establishes achievement');assert.equal(early.result.workRoundsUsed,1);assert.equal(early.result.assessments,2);
});

test('achievement makes remaining planned work unnecessary',async()=>{
 const {result,turns}=await scenario('achieved',{turn:request=>complete('assess',assessment('achieved'),request)});
 assert.equal(result.state,'achieved');assert.deepEqual(turns.map(row=>row.role),['assess']);assert.equal(result.workRoundsUsed,0);assert.equal(result.assessments,1);
});

test('five default work rounds allow five work dispatches; workRounds 0 assesses only',async()=>{
 const {result,turns,history}=await scenario('defaults',{bounds:null,turn:continuing});
 assert.equal(result.state,'exhausted');assert.equal(result.workRounds,5);assert.equal(result.workRoundsUsed,5);assert.equal(result.assessments,6);
 assert.equal(turns.filter(row=>row.role==='work').length,5);assert.equal(turns.filter(row=>row.role==='assess').length,6);assert.equal(turns.at(-1).role,'assess');
 assert.deepEqual(turns[0].input.sessions,{assess:'continuing',work:'fresh'});assert.equal(turns[2].assessment.decision,'continue');
 // Every Activity has one attempt and a finite total deadline.
 for(const row of [...scheduledOf(history,'goalWorkflowTurn'),...scheduledOf(history,'goalWorkflowAdmit')]){assert.equal(row.retryPolicy.maximumAttempts,1);assert.ok(Number(row.scheduleToCloseTimeout?.seconds??0)>0,'finite schedule-to-close');}
 const only=await scenario('assessment-only',{bounds:{workRounds:0},turn:continuing});
 assert.equal(only.result.state,'exhausted');assert.deepEqual(rounds(only.turns),[['assess',0,true]]);assert.equal(only.result.workRoundsUsed,0);assert.equal(only.result.assessments,1);
});

test('admission and assessment failures before dispatch leave the work round available',async()=>{
 const {result,turns,admits,history}=await scenario('failures-keep-round',{bounds:{workRounds:1},admit:(_request,n)=>n===1?{state:'refused',kind:'unavailable',reason:'EIO reading retained goal'}:undefined,turn:(request,n)=>{
  if(request.role==='work')return complete('work',work(),request);
  if(n===1)throw ApplicationFailure.nonRetryable('Provider authentication unavailable','Auth');
  return complete('assess',assessment('continue'),request);
 }});
 assert.equal(result.state,'exhausted');assert.equal(result.workRoundsUsed,1,'the requested work phase still ran');assert.equal(admits.length,4);
 assert.deepEqual(rounds(turns),[['assess',0,false],['assess',0,false],['work',1,false],['assess',1,true]]);
 assert.deepEqual(result.failures.map(row=>[row.iteration,row.workRound,row.stage]),[[1,0,'admission'],[2,0,'assessment']]);
 assert.equal(timers(history),2,'one fixed pacing sleep after each unsettled attempt');
 const invalid=await scenario('failures-keep-round-invalid',{bounds:{workRounds:1},turn:(request,n)=>request.role==='work'?complete('work',work(),request):n<=2?{state:'incomplete',kind:'invalid-output',reason:'Malformed provider report'}:complete('assess',assessment('continue'),request)});
 assert.deepEqual(rounds(invalid.turns),[['assess',0,false],['assess',0,false],['assess',0,false],['work',1,false],['assess',1,true]],'two invalid assessments still leave the one work round');
});

test('three unsettled attempts at one assessment opportunity end the run exhausted without work',async()=>{
 const {result,turns,history}=await scenario('opportunity-bound',{bounds:{workRounds:3},turn:()=>({state:'incomplete',kind:'invalid-output',reason:'Malformed provider report'})});
 assert.equal(result.state,'exhausted');assert.equal(turns.length,3);assert.equal(result.workRoundsUsed,0);assert.equal(result.assessments,3);assert.equal(result.assessmentAvailability,'unavailable');
 assert.match(result.reason,/assessment opportunity before the first work round of 3 admitted work rounds remained unsettled after 3 attempts; 3 work rounds were not used\. No valid assessment was available; achievement is unverified\./);
 assert.equal(timers(history),2,'no pacing after the attempt that exhausts the opportunity');
});

test('an interrupted work dispatch consumes its round and the final assessment receives its retained identity without a retry',async()=>{
 const {result,turns,history}=await scenario('interrupted-round',{bounds:{workRounds:1},turn:request=>{if(request.role==='work')throw ApplicationFailure.nonRetryable('Worker lost during work','Lost');return complete('assess',assessment('continue'),request);}});
 assert.equal(result.state,'exhausted');assert.equal(result.workRoundsUsed,1);assert.deepEqual(rounds(turns),[['assess',0,false],['work',1,false],['assess',1,true]]);
 assert.equal(turns[2].review.activityId,scheduledOf(history,'goalWorkflowTurn')[1].activityId);assert.equal(turns[2].review.incomplete,'Worker lost during work');
});

test('assessAfterLastWork false ends after the last dispatched work round without another admission or assessment',async()=>{
 const bounds={workRounds:1,assessAfterLastWork:false};
 // The reference runs this first case with planned preparation; plain Direct is the same route without the preparation stage.
 const plain=await scenario('no-final-assessment',{bounds,turn:continuing});
 assert.equal(plain.result.state,'exhausted');assert.deepEqual(rounds(plain.turns),[['assess',0,false],['work',1,false]]);
 assert.equal(plain.preparations.length,0);assert.equal(plain.admits.length,1);assert.equal(plain.result.assessments,1);assert.equal(plain.result.workRoundsUsed,1);
 assert.equal(plain.result.work.summary,'did work');assert.deepEqual(plain.result.effects,[]);assert.equal(plain.result.assessment.decision,'continue');
 assert.match(plain.result.reason,/The last of 1 admitted work rounds finished; this execution selects no assessment after its last work round\./);
 assert.equal(timers(plain.history),0);

 // A lost work Activity stays an unsettled work-turn effect for the next owner; nothing repeats it and no pacing delays the result.
 const lost=await scenario('no-final-assessment-lost',{bounds,turn:request=>{if(request.role==='work')throw ApplicationFailure.nonRetryable('Worker lost during work','Lost');return complete('assess',assessment('continue'),request);}});
 const workActivity=scheduledOf(lost.history,'goalWorkflowTurn')[1].activityId;
 assert.equal(lost.result.state,'exhausted');assert.deepEqual(lost.turns.map(row=>row.role),['assess','work']);assert.equal(timers(lost.history),0);
 assert.deepEqual(lost.result.effects.map(row=>[row.id,row.tool]),[[lost.history.events[0].workflowExecutionStartedEventAttributes.originalExecutionRunId+'/'+workActivity+'/1:work-turn','work-turn']]);
 assert.equal(lost.result.effects[0].args.review.incomplete,'Worker lost during work');assert.deepEqual(lost.result.unsettled,[lost.result.effects[0].id]);
 assert.match(lost.result.reason,/Last work phase incomplete: Worker lost during work.*Unsettled actions: .*:work-turn/);

 // A host-reported incomplete turn carries its own native-turn effect once, without an added work-turn effect.
 const nativeTurn={id:'run/work/1:native-turn',tool:'native-turn',args:{target:'/target'},reason:'Unacknowledged turn'};
 const interrupted=await scenario('no-final-assessment-native',{bounds,turn:request=>request.role==='work'?{state:'incomplete',kind:'interrupted',reason:'Turn interrupted',effects:[nativeTurn],evidence:{directory:'/evidence/work',activityId:Context.current().info.activityId,attempt:1}}:complete('assess',assessment('continue'),request)});
 assert.deepEqual(interrupted.turns.map(row=>row.role),['assess','work']);assert.deepEqual(interrupted.result.effects,[nativeTurn]);assert.equal(interrupted.result.review.incomplete,'Turn interrupted');
 // A dispatched turn stopped by a provider limit returns at once: the wait only served a following assessment.
 const limited=await scenario('no-final-assessment-limited',{bounds,turn:request=>request.role==='work'?{state:'incomplete',kind:'provider',reason:'rate',providerLimit:{provider:'codex',reason:'rate-limit',message:'rate',resetAt:Date.now()+3600000},preDispatchRefusal:false}:complete('assess',assessment('continue'),request)});
 assert.equal(limited.result.state,'exhausted');assert.deepEqual(limited.turns.map(row=>row.role),['assess','work']);assert.equal(timers(limited.history),0);assert.equal(limited.result.incomplete,'rate');

 // Achievement at the initial assessment needs no work.
 const achieved=await scenario('no-final-assessment-achieved',{bounds,turn:request=>complete('assess',assessment('achieved'),request)});
 assert.equal(achieved.result.state,'achieved');assert.equal(achieved.result.workRoundsUsed,0);assert.deepEqual(achieved.turns.map(row=>row.role),['assess']);
});

test('an unavailable final assessment ends exhausted with retained work and unverified achievement',async()=>{
 const {result,turns,history}=await scenario('unavailable',{bounds:{workRounds:1},turn:(request,n)=>{
  if(request.role==='work')return complete('work',work(),request);
  if(n===1)return complete('assess',assessment('continue'),request);
  if(n===2)throw ApplicationFailure.nonRetryable('Provider authentication unavailable','Auth');
  return {state:'incomplete',kind:'invalid-output',reason:'Malformed provider report'};
 }});
 assert.equal(result.state,'exhausted');assert.equal(result.workRoundsUsed,1);assert.equal(result.assessments,4);assert.equal(result.assessmentAvailability,'unavailable');
 assert.deepEqual(turns.map(row=>row.role),['assess','work','assess','assess','assess'],'three final attempts; no work after the last work round');
 const workActivity=scheduledOf(history,'goalWorkflowTurn')[1].activityId;
 for(const row of turns.slice(2))assert.equal(row.review.activityId,workActivity,'the unassessed work identity is retained for every later assessment');
 assert.match(result.reason,/final assessment opportunity of 1 admitted work rounds remained unsettled after 3 attempts; 0 work rounds were not used\. No valid assessment was available; achievement is unverified\./);
 assert.deepEqual(result.failures.map(row=>[row.iteration,row.workRound,row.stage]),[[2,1,'assessment'],[3,1,'assessment'],[4,1,'assessment']]);assert.match(result.failures[0].reason,/authentication unavailable/);
 assert.ok(result.review,'the retained work identity is reported');
 assert.equal(timers(history),2,'pacing after each unsettled attempt with another attempt remaining');
 for(const row of scheduledOf(history,'goalWorkflowTurn'))assert.equal(row.retryPolicy.maximumAttempts,1);
});

test('removed decision and recovery controls are refused immediately and never create pending state',async()=>{
 const held=gate(),release=gate();
 const {result,history}=await scenario('removed-controls',{turn:async(request,n)=>{if(n===1){held.open();await release.opened;}return complete('assess',assessment('achieved'),request);},drive:async({handle})=>{
  try{
   await held.opened;
   await refused(handle.executeUpdate('decideGoal',{args:[{decisionId:'decision-1',outcome:'answered',answer:'Yes'}]}),/never waits for external decisions or recovery/);
   await refused(handle.executeUpdate('reassessGoal',{args:[{recoveryId:'recovery-1'}]}),/never waits for external decisions or recovery/);
   // The reference also refuses these through its decision and reassessment client helpers, which this example does not include.
   const status=await handle.query('goalWorkflowStatus');assert.equal(status.pending,undefined);assert.equal(status.recovery,undefined);
  }finally{release.open();}
 }});
 assert.equal(result.state,'achieved');
 assert.equal(history.events.filter(event=>event.workflowExecutionUpdateAcceptedEventAttributes).length,0,'a refused control never enters history');
});

test('authority limitations bound the opportunity attempts and operational admission can recover',async()=>{
 const conflict=await scenario('authority',{turn:request=>complete('assess',assessment('continue',{scope:{withinScope:false,concerns:['Remote grant unavailable']},remaining:['Publishing requires a remote grant'],authority:{kind:'grants',required:'Push to the shared remote',observationIds:['obs-1']}}),request)});
 assert.equal(conflict.result.state,'exhausted');assert.equal(conflict.result.assessment.authority.required,'Push to the shared remote');assert.equal(conflict.result.workRoundsUsed,0);assert.equal(conflict.result.assessments,3);
 const mismatch=await scenario('admission-authority',{admit:()=>({state:'refused',kind:'authority',reason:'Retained confirmed goal differs from the fixed goalSha256'}),turn:()=>{throw Error('No turn after an authority mismatch');}});
 assert.equal(mismatch.result.state,'exhausted');assert.equal(mismatch.result.assessments,0);assert.equal(mismatch.admits.length,3);assert.match(mismatch.result.reason,/\(authority conflict\); achievement is unverified/);assert.equal(mismatch.result.assessmentAvailability,'prevented');assert.equal(mismatch.turns.length,0);
 const unavailable=await scenario('admission-unavailable',{admit:(_request,n)=>n===1?{state:'refused',kind:'unavailable',reason:'EIO reading retained goal'}:undefined,turn:request=>complete('assess',assessment('achieved'),request)});
 assert.equal(unavailable.result.state,'achieved','storage failure is evidence, not an authority change');assert.equal(unavailable.result.assessments,1);assert.equal(unavailable.admits.length,2);
 assert.deepEqual(unavailable.result.failures.map(row=>[row.iteration,row.workRound,row.stage]),[[1,0,'admission']]);
 const turnAuthority=await scenario('turn-authority',{turn:()=>({state:'incomplete',kind:'authority',reason:'Retained confirmed goal changed'})});
 assert.equal(turnAuthority.result.state,'exhausted');assert.equal(turnAuthority.turns.length,3);
});

test('an externally edited GOAL.md is restored by the next attempt admission without an external decision',async()=>{
 const {result,turns,admits}=await scenario('edit',{turn:(request,n)=>n===1?{state:'goal-edited',text:'edited',sha256:'e'}:complete('assess',assessment('achieved'),request)});
 assert.equal(result.state,'achieved');assert.equal(result.goal.revision,0);assert.equal(turns.length,2);assert.deepEqual(admits.map(row=>row.revision),[0,0]);
 assert.match(result.failures[0].reason,/GOAL.md differed/);
});

const uncertain=state=>({effects:[{id:'work-1/1:act-1',state,observationIds:state==='settled'?['obs-1']:[],explanation:state}]});
const lostAction=[{id:'work-1/1:act-1',tool:'write_state',args:{},reason:'No result'}];
test('lost work is never retried; the next work phase can pursue recovery with the uncertain effect retained',async()=>{
 const {result,turns,history}=await scenario('lost',{bounds:{workRounds:2},turn:(request,n)=>{
  if(request.role==='work'){if(n===1)throw ApplicationFailure.nonRetryable('Worker lost during work','Lost');return complete('work',work(),request);}
  if(n===2)return {...complete('assess',assessment('continue',uncertain('uncertain')),request),effects:lostAction};
  if(n===3)return {...complete('assess',assessment('achieved',uncertain('settled')),request),effects:request.effects};
  return complete('assess',assessment(n===1?'continue':'achieved'),request);
 }});
 assert.equal(result.state,'achieved');assert.deepEqual(turns.map(row=>row.role),['assess','work','assess','work','assess']);
 const scheduled=scheduledOf(history,'goalWorkflowTurn');
 assert.equal(scheduled[1].retryPolicy.maximumAttempts,1,'work is scheduled with a single attempt');assert.deepEqual({...turns[2].review,runId:undefined},{runId:undefined,activityId:scheduled[1].activityId,attempt:1,incomplete:'Worker lost during work'});
 assert.deepEqual(turns[3].effects,lostAction);assert.equal(turns[3].review,undefined);assert.deepEqual(result.unsettled,[]);
});

test('an unresolved scope concern reported with continue prevents work without a human decision',async()=>{
 for(const scope of [{withinScope:false,concerns:['An unrelated file was edited']},{withinScope:true,concerns:['An unrelated file was edited']}]){
  const {result,turns}=await scenario('drift-'+scope.withinScope,{turn:(request,n)=>request.role==='work'?complete('work',work(),request):complete('assess',n===1?assessment('continue',{scope}):assessment('achieved'),request)});
  assert.equal(result.state,'achieved');assert.deepEqual(turns.map(row=>row.role),['assess','assess']);assert.equal(turns[1].assessment.scope.concerns[0],'An unrelated file was edited');
 }
});

test('an incomplete working turn passes its reason to the next assessment and is retained as attempt evidence',async()=>{
 const {result,turns}=await scenario('incomplete',{bounds:{workRounds:1},turn:request=>request.role==='work'?{state:'incomplete',kind:'invalid-output',reason:'Work cites observations not made in this turn',evidence:{directory:'/evidence/work',activityId:Context.current().info.activityId,attempt:1}}:complete('assess',assessment('continue'),request)});
 assert.equal(result.state,'exhausted');assert.equal(turns[2].review.incomplete,'Work cites observations not made in this turn');assert.equal(turns[2].workFailure,'Work cites observations not made in this turn');
 assert.match(result.reason,/Remaining: unproven\./);assert.deepEqual(result.failures.map(row=>[row.iteration,row.workRound,row.stage]),[[1,1,'work']]);assert.match(result.failures[0].reason,/Work incomplete \(invalid-output\)/);
 const unsupported=await scenario('unsupported-work',{bounds:{workRounds:2},turn:(request,n)=>request.role==='assess'?complete('assess',assessment(n===3?'achieved':'continue'),request):{state:'incomplete',kind:'unsupported',reason:'Duplicate goal tool name: read_workspace',evidence:{directory:'/evidence/work',activityId:'work',attempt:1}}});
 assert.equal(unsupported.result.state,'achieved','an unavailable working capability consumes its work round instead of waiting');assert.deepEqual(unsupported.turns.map(row=>row.role),['assess','work','assess','work','assess']);
});

test('cancellation reaches the running turn and cancels the Workflow',async()=>{
 let canceled=false;
 const {failure}=await scenario('cancel',{extra:{activityOptions:{heartbeatTimeout:'5 seconds'}},turn:async()=>{const context=Context.current();for(;;){heartbeat();if(context.cancellationSignal.aborted){canceled=true;throw context.cancellationSignal.reason;}await sleep(50);}},drive:async({handle,status})=>{await status(value=>value.phase==='assessing');await sleep(200);await handle.cancel();}});
 assert.equal(failure?.cause?.name,'CancelledFailure');assert.ok(canceled);
});

test('cancellation while required work is pending settles that Activity without another role',async()=>{
 let started,settled=false;const entered=new Promise(resolve=>{started=resolve;});
 const {failure,turns}=await scenario('cancel-owned-work',{bounds:null,turn:async request=>{
  if(request.role==='assess')return complete('assess',assessment('continue'),request);
  const context=Context.current(),beating=setInterval(()=>heartbeat(),20);started();try{await context.cancelled;}finally{clearInterval(beating);settled=true;}
 },drive:async({handle})=>{await entered;await handle.cancel();}});
 assert.equal(failure?.cause?.name,'CancelledFailure');assert.equal(settled,true);assert.deepEqual(turns.map(row=>row.role),['assess','work']);
});

test('invalid admitted configuration returns exhausted instead of failing the Workflow',async()=>{
 const queue='goal-invalid-'+Date.now();
 const worker=await Worker.create({connection:env.nativeConnection,taskQueue:queue,workflowBundle:{code:bundle.code},activities:{goalWorkflowAdmit:async()=>{throw Error('not reached');},goalWorkflowArchive:async()=>'/archive',goalWorkflowTurn:async()=>{throw Error('not reached');}}});
 await worker.runUntil(async()=>{
  for(const [index,bounds] of [{passes:3},{workRounds:-1},{workRounds:1.5},{workCycles:2}].entries()){
   const result=await env.client.workflow.execute('goalWorkflow',{workflowId:queue+'-'+index,taskQueue:queue,args:[{...input,bounds}]});
   assert.equal(result.state,'exhausted',JSON.stringify(bounds));assert.equal(result.assessmentAvailability,'prevented');assert.match(result.reason,/Invalid admitted Goal configuration/);
   if(bounds.passes)assert.match(result.reason,/bounds\.passes was replaced by bounds\.workRounds: passes P permitted at most P-1 work phases, so select workRounds: P-1 \(workRounds: 0 is assessment-only\)/);
  }
  const old=await env.client.workflow.execute('goalWorkflow',{workflowId:queue+'-old-envelope',taskQueue:queue,args:[input,{previousRunId:'old',iteration:2,passesUsed:2,workCyclesUsed:1,effects:[],evidence:[]}]});
  assert.equal(old.state,'exhausted');assert.equal(old.assessmentAvailability,'prevented');assert.match(old.reason,/written by an incompatible passes runtime; keep that execution on its installed runtime/);
 });
});

test('messages are durable context for every later fresh turn, deduplicated by identity, and add no allowance',async()=>{
 const held=gate(),release=gate();
 const {result,turns}=await scenario('messages',{turn:async(request,n)=>{if(request.role==='work')return complete('work',work(),request);if(n===1){held.open();await release.opened;return complete('assess',assessment('continue',{scope:{withinScope:true,concerns:['Which directory is in scope?']}}),request);}return complete('assess',assessment(n===3?'achieved':'continue'),request);},drive:async({status,message})=>{
  try{
   await held.opened;
   assert.deepEqual(await message('m1','Use the target directory'),{messageId:'m1',sequence:1,state:'accepted'});
   assert.deepEqual(await message('m1','Use the target directory',randomUUID()),{messageId:'m1',sequence:1,state:'accepted'},'same identity returns the prior acknowledgment, not a second message');
   await refused(message('m1','Different text'),/already accepted with different text/);
   await refused(message('bad id','x'),/Message ID/);await refused(message('m2','  '),/nonempty/);
   const still=await status(value=>value.messageSequence===1);assert.equal(still.workRounds,2,'a message grants no allowance');
  }finally{release.open();}
 }});
 assert.equal(result.state,'achieved');
 assert.deepEqual(turns.map(row=>[row.role,row.messageSequence,row.messages.map(item=>item.messageId)]),[['assess',0,[]],['assess',1,['m1']],['work',1,['m1']],['assess',1,['m1']]]);
 assert.equal(turns[1].messages[0].text,'Use the target directory');
});

test('initial input messages are accepted at start: every turn includes them, their effects block work until assessed and resubmission deduplicates',async()=>{
 const carried={id:'stage-1:act-1',tool:'native-turn',args:{},reason:'Unsettled at the end of the earlier stage'};
 const messages=[{messageId:'restriction',text:'Write tests but do not run them'},{messageId:'carry-over',text:'Observe the earlier stage effect first',effects:[carried]}];
 const {result,turns,driven}=await scenario('initial-messages',{extra:{messages},turn:(request,n)=>{
  if(request.role==='work')return complete('work',work(),request);
  const effects=request.effects??[];
  return {...complete('assess',assessment(n===2?'achieved':'continue',{effects:effects.map(row=>({id:row.id,state:'settled',observationIds:['obs-1'],explanation:'observed'}))}),request),effects};
 },drive:async({status,message})=>{
  const started=await status(value=>value.messageSequence===2);
  return {sequence:started.messageSequence,same:await message('restriction','Write tests but do not run them'),added:await message('later','Later steering')};
 }});
 assert.equal(result.state,'achieved',JSON.stringify(result));
 assert.equal(driven.sequence,2,'both initial messages are accepted before any turn');assert.deepEqual(driven.same,{messageId:'restriction',sequence:1,state:'accepted'},'resubmitting an initial message returns its acknowledgment');assert.equal(driven.added.sequence,3);
 assert.deepEqual(turns[0].messages.map(row=>[row.messageId,row.sequence]),[['restriction',1],['carry-over',2]],'the first assessment evaluates the initial messages');assert.deepEqual(turns[0].effects,[carried],'their effects are unsettled until observed');
 for(const row of turns)assert.ok(['restriction','carry-over'].every(id=>row.messages.some(message=>message.messageId===id)),'every later turn includes them');
 assert.deepEqual(result.effects,[]);assert.equal(result.pendingMessages.length,0);
});

test('a correction accepted while an assessment runs prevents stale achievement; a correction to a final continuing assessment is reported unevaluated',async()=>{
 const held=gate(),sent=gate();
 const {result,turns}=await scenario('race',{bounds:null,turn:async(request,n)=>{if(n===1){held.open();await sent.opened;}return complete('assess',assessment('achieved'),request);},drive:async({message})=>{await held.opened;await message('fix','Also verify the corrected directory');sent.open();}});
 assert.equal(result.state,'achieved');assert.deepEqual(turns.map(row=>[row.messageSequence,row.messages.length]),[[0,0],[1,1]],'the stale achievement did not finish; the next assessment included the correction');
 const exact=gate(),late=gate();
 const bounded=await scenario('race-budget',{bounds:{workRounds:0},turn:async request=>{exact.open();await late.opened;return complete('assess',assessment('continue'),request);},drive:async({message})=>{await exact.opened;await message('fix','Recheck');late.open();}});
 assert.equal(bounded.result.state,'exhausted','a correction to a final continuing assessment creates no extra attempt');assert.equal(bounded.turns.length,1);assert.deepEqual(bounded.result.unevaluatedMessages,[1]);assert.match(bounded.result.reason,/Unevaluated messages: 1/);
 const recheck=gate(),again=gate();
 const final=await scenario('race-final-achieved',{bounds:{workRounds:0},turn:async(request,n)=>{if(n===1){recheck.open();await again.opened;}return complete('assess',assessment('achieved'),request);},drive:async({message})=>{await recheck.opened;await message('fix','Recheck');again.open();}});
 assert.equal(final.result.state,'achieved','a correction to a final achieved assessment is evaluated by another attempt before achievement');assert.deepEqual(final.turns.map(row=>[row.messageSequence,row.finalAssessment]),[[0,true],[1,true]]);
});

test('late correction to a continuing assessment is evaluated before any work dispatch',async()=>{
 const entered=gate(),released=gate();
 const {result,turns}=await scenario('late-continue',{turn:async(request,n)=>{if(n===1){entered.open();await released.opened;}return complete('assess',assessment(n===1?'continue':'achieved'),request);},drive:async({message})=>{await entered.opened;await message('changed','The required state is already present; verify it.');released.open();}});
 assert.equal(result.state,'achieved');assert.deepEqual(turns.map(row=>row.role),['assess','assess']);assert.equal(result.workRoundsUsed,0);
});

test('message handing over an uncertain action during assessment requires fresh observation and binds effects to message identity',async()=>{
 const effect={id:'director:direction-effect',tool:'restore_helper',args:{},reason:'Unknown restoration outcome'};let release;const held=new Promise(resolve=>{release=resolve;});
 const {result,turns}=await scenario('message-effects',{turn:async(request,n)=>{assert.equal(request.role,'assess');if(n===1){await held;return complete('assess',assessment('achieved'),request);}assert.deepEqual(request.effects,[effect]);return complete('assess',assessment('achieved',{effects:[{id:effect.id,state:'settled',observationIds:['obs-1'],explanation:'Observed restored helper'}]}),request,{effects:request.effects});},drive:async({handle,status})=>{
  await status(value=>value.phase==='assessing');const value={messageId:'direction-effect',text:'Observe the uncertain restoration before more work.',effects:[effect]};
  await handle.executeUpdate('messageGoal',{args:[value]});await refused(handle.executeUpdate('messageGoal',{args:[{...value,effects:[{...effect,id:'different-effect'}]}]}),/different text/);release();
 }});
 assert.equal(result.state,'achieved');assert.equal(turns.length,2);assert.deepEqual(turns[1].messages[0].effects,[effect]);
});

test('one required work Activity owns completion without polling roles; messages reach its fresh assessment',async()=>{
 let release,entered;const held=new Promise(resolve=>{release=resolve;}),started=new Promise(resolve=>{entered=resolve;});let settled=false,roles=[];
 const {result,turns}=await scenario('owned-completion',{bounds:null,turn:async(request,n)=>{
  roles.push(request.role);
  if(request.role==='work'){entered();await held;settled=true;return complete('work',work(),request);}
  if(n>1){assert.equal(settled,true);assert.equal(request.messages[0].text,'Keep the approved local scope');}
  return complete('assess',assessment(n===1?'continue':'achieved'),request);
 },drive:async({handle,message})=>{
  let failed=true;try{
   await started;await message('while-owned','Keep the approved local scope');
   for(let n=0;n<3;n++){assert.equal((await handle.query('goalWorkflowStatus')).phase,'working');await sleep(30);}
   assert.deepEqual(roles,['assess','work'],'no extra model role merely to poll');failed=false;
  }finally{release();if(failed)await handle.cancel().catch(()=>{});await handle.result().catch(()=>{});}
 }});
 assert.equal(result.state,'achieved');assert.deepEqual(turns.map(row=>row.role),['assess','work','assess']);
});

test('rollover preserves role checkpoints and consumed work rounds and grants no extra work',async()=>{
 const queue='final-rollover-'+Date.now(),working=gate(),release=gate(),calls=[],archived=[],checkpoint={channel:'assess',id:'native-session',binding:{account:'fixture'},replyHash:'a'.repeat(64),assistantCount:1};
 const activities={goalWorkflowAdmit:async request=>({state:'admitted',goal:request.continuation?.goal??{revision:0,sha256:'a'.repeat(64),text:goal()}}),goalWorkflowArchive:async state=>{archived.push(state);assert.equal(state.workRoundsUsed,1);assert.equal(state.assessments,1);assert.equal(state.opportunityAttempts,0);assert.deepEqual(state.checkpoints.assess,checkpoint);return '/archive/'+state.previousRunId;},goalWorkflowTurn:async request=>{calls.push(request);if(request.role==='work'){working.open();await release.opened;return complete('work',work(),request);}if(request.workRoundsUsed===0)return complete('assess',assessment('continue'),request,{checkpoint});assert.deepEqual(request.checkpoint,checkpoint);return complete('assess',assessment('continue'),request);}};
 const worker=await Worker.create({connection:env.nativeConnection,taskQueue:queue,workflowBundle:{code:bundle.code},activities});
 await worker.runUntil(async()=>{const handle=await env.client.workflow.start('goalWorkflow',{workflowId:queue,taskQueue:queue,args:[{...input,bounds:{workRounds:1}}]});await working.opened;await handle.signal('rollover');for(let n=0;n<300&&!await handle.query('testRolloverRequested');n++)await sleep(10);release.open();const result=await handle.result();assert.equal(result.state,'exhausted');assert.equal(result.assessments,2);assert.equal(result.workRoundsUsed,1);assert.equal(result.archive,'/archive/'+archived[0].previousRunId);assert.deepEqual(rounds(calls),[['assess',0,false],['work',1,false],['assess',1,true]]);});
 assert.equal(archived.length,1);
});

test('a failed rollover archive keeps the complete state in the native continuation and consumes no extra work round',async()=>{
 const queue='archive-failure-'+Date.now(),calls=[],working=gate(),release=gate();let attempts=0;
 const worker=await Worker.create({connection:env.nativeConnection,taskQueue:queue,workflowBundle:{code:bundle.code},activities:{goalWorkflowAdmit:async request=>({state:'admitted',goal:request.continuation?.goal??{revision:0,sha256:'a'.repeat(64),text:goal()}}),goalWorkflowTurn:async request=>{calls.push(request);if(request.role==='work'){working.open();await release.opened;return complete('work',work(),request);}return complete('assess',assessment(request.workRoundsUsed===1?'achieved':'continue'),request);},goalWorkflowArchive:async()=>{attempts++;throw ApplicationFailure.nonRetryable('Retained rollover evidence unavailable: EEXIST','GoalWorkflowEvidence');}}});
 await worker.runUntil(async()=>{
  const started=await env.client.workflow.start('goalWorkflow',{workflowId:queue,taskQueue:queue,args:[{...input,bounds:{workRounds:2}}]});
  await working.opened;await started.signal('rollover');for(let n=0;n<300&&!await started.query('testRolloverRequested');n++)await sleep(10);release.open();
  const result=await started.result();
  assert.equal(result.state,'achieved');assert.equal(attempts,1,'one bounded archive attempt');assert.equal(result.workRoundsUsed,1);assert.equal(result.assessments,2);
  assert.deepEqual(rounds(calls),[['assess',0,false],['work',1,false],['assess',1,false]]);
  assert.equal(result.evidence.length,3,'evidence the missing archive would have owned stays in the continuation');assert.equal(result.archive,undefined);
  const first=await env.client.workflow.getHandle(queue,started.firstExecutionRunId,{followRuns:false}).fetchHistory();
  const continued=first.events.find(event=>event.workflowExecutionContinuedAsNewEventAttributes);assert.ok(continued,'native Continue-As-New still occurred');
 });
});

test('messages cross native rollover; a resubmitted identity returns its prior acknowledgment',async()=>{
 const queue='rollover-messages-'+Date.now(),calls=[],archiving=gate(),archived=gate(),firstHeld=gate(),firstRelease=gate(),secondHeld=gate(),secondRelease=gate();
 const {submitGoalMessage,readGoalUpdate,goalMessageUpdateId}=await import(pathToFileURL(join(installed,'dist/src/goal-execution.js')).href);
 const activities={goalWorkflowAdmit:async request=>({state:'admitted',goal:request.continuation?.goal??{revision:0,sha256:'a'.repeat(64),text:goal()}}),goalWorkflowArchive:async state=>{archiving.open();await archived.opened;return '/archive/'+state.previousRunId;},goalWorkflowTurn:async request=>{calls.push(request);
  if(calls.length===1){firstHeld.open();await firstRelease.opened;return complete('assess',assessment('continue',{scope:{withinScope:true,concerns:['Awaiting the corrected directory']}}),request);}
  if(calls.length===2){secondHeld.open();await secondRelease.opened;return complete('assess',assessment('continue',{scope:{withinScope:true,concerns:['Awaiting the corrected directory']}}),request);}
  return complete('assess',assessment('achieved'),request);}};
 const worker=await Worker.create({connection:env.nativeConnection,taskQueue:queue,workflowBundle:{code:bundle.code},activities});
 await worker.runUntil(async()=>{
  const first=await env.client.workflow.start('goalWorkflow',{workflowId:queue,taskQueue:queue,args:[{...input,bounds:{workRounds:2}}]}),origin=first.firstExecutionRunId,reference={workflowId:queue,runId:origin,goalChain:true};
  const head=env.client.workflow.getHandle(queue,origin,{followRuns:false});
  await firstHeld.opened;
  assert.equal((await submitGoalMessage(env.client,reference,{messageId:'m0',text:'Origin-only correction'})).sequence,1);
  await head.signal('rollover');for(let n=0;n<300&&!await head.query('testRolloverRequested');n++)await sleep(10);
  firstRelease.open();
  // A message accepted while the rollover archive Activity runs is carried live into the successor.
  await archiving.opened;assert.equal((await submitGoalMessage(env.client,reference,{messageId:'during-archive',text:'Sent during rollover'})).sequence,2);archived.open();
  let next;for(let n=0;n<300&&!next;n++){next=(await head.fetchHistory()).events.find(row=>row.workflowExecutionContinuedAsNewEventAttributes)?.workflowExecutionContinuedAsNewEventAttributes.newExecutionRunId;if(!next)await sleep(10);}
  assert.ok(next,'rolled over');const successor=env.client.workflow.getHandle(queue,next,{followRuns:false});
  await secondHeld.opened;
  assert.deepEqual(calls[1].messages.map(row=>row.messageId),['m0','during-archive']);assert.equal(calls[1].iteration,2,'the attempt index crossed rollover');
  assert.equal((await successor.query('goalWorkflowStatus')).messageSequence,2);
  assert.deepEqual(await submitGoalMessage(env.client,reference,{messageId:'m0',text:'Origin-only correction'}),{messageId:'m0',sequence:1,state:'accepted'},'same identity across rollover adds no second message');
  await assert.rejects(submitGoalMessage(env.client,reference,{messageId:'m0',text:'Changed'}),error=>error.refused===true&&/different text/.test(error.message));
  assert.equal((await submitGoalMessage(env.client,reference,{messageId:'m1',text:'After rollover'})).sequence,3);
  assert.deepEqual(await submitGoalMessage(responseLost(env.client),reference,{messageId:'m2',text:'Response lost'}),{messageId:'m2',sequence:4,state:'accepted'},'a lost response is recovered from the native Update, never by a second message');
  assert.deepEqual(await readGoalUpdate(env.client,reference,goalMessageUpdateId({messageId:'m1',text:'After rollover'})),{messageId:'m1',sequence:3,state:'accepted'},'a lost acknowledgment is recovered by correlation');
  assert.deepEqual(await readGoalUpdate(env.client,reference,goalMessageUpdateId({messageId:'m0',text:'Origin-only correction'})),{messageId:'m0',sequence:1,state:'accepted'},'readback reaches the predecessor run');
  assert.equal(await readGoalUpdate(env.client,reference,'message-never-sent'),undefined);
  secondRelease.open();
  const result=await successor.result();assert.equal(result.state,'achieved');assert.equal(result.assessments,3);assert.deepEqual(calls[2].messages.map(row=>[row.messageId,row.sequence]),[['m0',1],['during-archive',2],['m1',3],['m2',4]]);
 });
});

test('a rolled-over chain resolves to its origin and refuses unrelated or reset runs',async()=>{
 const queue='chain-'+Date.now();
 const activities={goalWorkflowAdmit:async request=>({state:'admitted',goal:request.continuation?.goal??{revision:0,sha256:'a'.repeat(64),text:goal()}}),goalWorkflowArchive:async state=>'/archive/'+state.previousRunId,goalWorkflowTurn:async request=>complete('assess',assessment(request.iteration===3?'achieved':'continue',{scope:{withinScope:true,concerns:['observe only']}}),request)};
 const worker=await Worker.create({connection:env.nativeConnection,taskQueue:queue,workflowBundle:{code:bundle.code},activities});
 await worker.runUntil(async()=>{
  const first=await env.client.workflow.start('goalWorkflow',{workflowId:queue,taskQueue:queue,args:[{...input,bounds:{workRounds:2}}]}),origin=first.firstExecutionRunId;
  await first.signal('rollover');
  // The reference observes the chain through its goal watch CLI; this example reads the result through the native handle.
  const {resolveGoalChain}=await import(pathToFileURL(join(installed,'dist/src/goal-execution.js')).href);
  const observed=await first.result();assert.equal(observed.state,'achieved');assert.equal(observed.assessments,3);
  const chain=await resolveGoalChain(env.client,{workflowId:queue,runId:origin});assert.equal(chain.chain.length,2);assert.notEqual(chain.runId,origin);
  await assert.rejects(resolveGoalChain(env.client,{workflowId:queue,runId:chain.chain[1]}),/unrelated, reset/,'A successor cannot impersonate the saved origin');
  const original=await env.client.workflow.getHandle(queue,origin,{followRuns:false}).fetchHistory();
  const finish=original.events.find(event=>event.workflowTaskCompletedEventAttributes);
  const reset=await env.client.workflowService.resetWorkflowExecution({namespace:env.client.options.namespace,workflowExecution:{workflowId:queue,runId:origin},workflowTaskFinishEventId:finish.eventId,reason:'Reset refusal qualification',requestId:randomUUID()});
  assert.ok(reset.runId);
  try{await assert.rejects(resolveGoalChain(env.client,{workflowId:queue,runId:reset.runId}),/unrelated, reset/);}
  finally{await env.client.workflow.getHandle(queue,reset.runId,{followRuns:false}).terminate('Reset refusal fixture cleanup');}
 });
});

test('provider assessment refusals and planning uncertainty stay in one final logical assessment',async()=>{
 const effect={id:'planning',tool:'canonical-planning',args:{},reason:'planning interrupted'};
 const {result,turns,history}=await scenario('provider-final',{bounds:{workRounds:0},turn:(request,n)=>n<3?{state:'incomplete',kind:'provider',reason:'quota',providerLimit:{provider:'claude',reason:'usage-exhausted',message:'quota',resetAt:Date.now()+1000},effects:[effect]}:complete('assess',assessment('achieved',{effects:[{id:effect.id,state:'settled',observationIds:['obs-1'],explanation:'observed'}]}),request,{effects:[effect]})});
 assert.equal(result.state,'achieved');assert.equal(result.assessments,1);assert.equal(result.workRoundsUsed,0);assert.equal(turns.length,3);assert.deepEqual(turns[1].effects,[effect]);assert.equal(timers(history),2);assert.equal(turns.every(row=>row.iteration===1&&row.finalAssessment===true),true);
});
test('dispatched limited work spends one work round and is assessed after the wait; proven pre-dispatch refusal retries within the same round',async()=>{
 for(const preDispatchRefusal of [false,true]){
  const {result,turns,history}=await scenario('provider-work-'+preDispatchRefusal,{turn:(request,n)=>request.role==='assess'?complete('assess',assessment(n===1?'continue':'achieved'),request):n===1?{state:'incomplete',kind:'provider',reason:'rate',providerLimit:{provider:'codex',reason:'rate-limit',message:'rate',resetAt:Date.now()+1000},preDispatchRefusal}:complete('work',work(),request)});
  assert.equal(result.state,'achieved');assert.equal(result.assessments,2);assert.equal(result.workRoundsUsed,1);assert.equal(turns.filter(row=>row.role==='work').length,preDispatchRefusal?2:1);assert.equal(timers(history),1);
 }
});

test('plain Goal Direct runs no preparation stage',async()=>{
 const value=await scenario('plain',{turn:(request,n)=>request.role==='work'?complete('work',work(),request):complete('assess',assessment(n===1?'continue':'achieved'),request)});
 assert.equal(value.result.state,'achieved');assert.equal(value.preparations.length,0);assert.equal(value.result.reviewedPreparation,undefined);
});

const refusal=(kind,extra={})=>({state:'incomplete',kind,reason:kind+' refused before dispatch',preDispatchRefusal:true,effects:[],...extra});
const carried={id:'carried',tool:'native-turn',args:{},reason:'earlier uncertainty'};
test('a deterministic pre-dispatch assessment refusal ends the opportunity at once and adds no effects',async()=>{
 for(const kind of ['permission','authority']){
  const {result,turns,history}=await scenario('refused-assess-'+kind,{turn:()=>refusal(kind)});
  assert.equal(result.state,'exhausted');assert.equal(turns.length,1,'identical inputs are not repeated');assert.equal(result.assessments,1);assert.equal(timers(history),0,'no pacing sleep');
  assert.deepEqual(result.unsettled,[]);assert.match(result.reason,new RegExp('refused before any prompt was dispatched \\('+kind+'\\)'));assert.match(result.reason,/2 of 2 admitted work rounds were not used/);
  assert.equal(result.assessmentAvailability,kind==='authority'?'prevented':'unavailable');
 }
});
test('dispatched invalid output and transient pre-dispatch provider failures keep three paced attempts without new effects',async()=>{
 const invalid=await scenario('invalid-assess',{turn:()=>({state:'incomplete',kind:'invalid-output',reason:'schema mismatch',effects:[carried]})});
 assert.equal(invalid.result.state,'exhausted');assert.equal(invalid.turns.length,3);assert.equal(timers(invalid.history),2,"paced between attempts");assert.deepEqual(invalid.result.unsettled,['carried'],'a dispatched turn keeps its uncertain effect');
 const transient=await scenario('transient-assess',{turn:()=>refusal('provider',{reason:'adapter exited before dispatch'})});
 assert.equal(transient.result.state,'exhausted');assert.equal(transient.turns.length,3);assert.equal(timers(transient.history),2);assert.deepEqual(transient.result.unsettled,[]);
});
test('a reconstructed assessor conversation is reported in the run result',async()=>{
 const {result}=await scenario('reconstructed',{turn:request=>complete('assess',assessment('achieved'),request,{evidence:{directory:'/evidence/a',activityId:'1',attempt:1,continuity:{reused:false,resumed:false,recovery:'native-session-unavailable; rebuilt from authoritative context'}}})});
 assert.equal(result.state,'achieved');assert.equal(result.evidence[0].continuity.recovery,'native-session-unavailable; rebuilt from authoritative context');
 assert.deepEqual(result.failures.map(row=>[row.stage,row.reason]),[['assessment','Assessor conversation reconstructed: native-session-unavailable; rebuilt from authoritative context']]);
});
test('a deterministic pre-dispatch work refusal consumes its round once and is never redispatched',async()=>{
 const {result,turns,history}=await scenario('refused-work',{bounds:{workRounds:3},turn:(request,n)=>request.role==='work'?refusal('permission'):complete('assess',assessment('continue'),request)});
 assert.equal(result.state,'exhausted');assert.deepEqual(turns.map(row=>row.role),['assess','work']);assert.equal(result.workRoundsUsed,1);assert.equal(timers(history),0);assert.deepEqual(result.unsettled,[]);
 assert.match(result.reason,/Work round 1 was consumed without dispatching a prompt/);assert.match(result.reason,/2 of 3 admitted work rounds were not used/);assert.equal(result.assessment.decision,'continue','the last valid assessment remains reported');
});

test('a continuing assessment that waits holds a durable timer, spends no work round and is assessed again after it',async()=>{
 const later=ms=>({until:new Date(Date.now()+ms).toISOString(),reason:'nightly candidate cut'});
 const {result,turns,history,driven}=await scenario('wait',{bounds:{workRounds:1},turn:(request,n)=>request.role==='work'?complete('work',work(),request):complete('assess',n<=3?assessment('continue',{wait:later(700)}):assessment('achieved'),request),drive:async({status})=>await status(value=>value.phase==='waiting'&&value.wait?.reason==='nightly candidate cut')});
 assert.equal(driven.wait.reason,'nightly candidate cut');assert.equal(driven.workRoundsUsed,0);
 assert.equal(result.state,'achieved');assert.equal(result.workRoundsUsed,0,'waiting spends no work round');
 assert.deepEqual(turns.map(row=>row.role),['assess','assess','assess','assess'],'three waits are not unsettled attempts and dispatch no work');
 assert.ok(timers(history)>=3,'each wait is a Temporal timer in history');
});

test('a message ends a wait early and reaches the next assessment',async()=>{
 const started=Date.now();
 const {result,turns}=await scenario('wait-message',{turn:(request,n)=>complete('assess',n===1?assessment('continue',{wait:{until:new Date(Date.now()+3600000).toISOString(),reason:'staging qualification'}}):assessment('achieved'),request),drive:async({status,message})=>{await status(value=>value.phase==='waiting');await message('wake','The build finished; check now');}});
 assert.equal(result.state,'achieved');assert.ok(Date.now()-started<60000,'the hour-long wait ended at the message');
 assert.deepEqual(turns.map(row=>[row.role,row.messages.map(item=>item.messageId)]),[['assess',[]],['assess',['wake']]]);
});

test('a wait already due dispatches work as an ordinary continuing assessment',async()=>{
 const {turns}=await scenario('wait-past',{bounds:{workRounds:1},turn:(request,n)=>request.role==='work'?complete('work',work(),request):complete('assess',assessment('continue',{wait:{until:new Date(Date.now()-1000).toISOString(),reason:'already happened'}}),request)});
 assert.deepEqual(rounds(turns),[['assess',0,false],['work',1,false],['assess',1,true]]);
});
