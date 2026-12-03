import {createReportSubmission,reportInstructions} from './agent-report.mjs';
import {assessmentProblem,workProblem} from './goal-workflow-contract.js';
import {hasCurrentGoalEvidence} from './goal-effect-evidence.mjs';
/** Fixed goal-turn provider: acknowledged ACP continuity with the selected provider's full native tools; roles are responsibilities. */
import {createPreviewTool} from './preview-browser.mjs';
import {readFileSync,writeFileSync,appendFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {boundedToolText,toolReplyBytes,killOwnedGroups} from './host-process.mjs';
import {join,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {z} from 'zod';
import {runAcpTurn} from './agent-acp.mjs';
import {createAgentToolBridge} from './agent-tool-bridge.mjs';
import {createSourceTools,sourceToolSchemas,sourceToolDescriptions,redact} from './authoring-sources.mjs';
import {assessmentReportSchema,workReportSchema,assessmentCanWork,openDevelopmentGraph} from './goal-workflow-contract.js';
import {writeWorkingDocument} from './goal-documents.mjs';
import {savedGoalPlanProblem} from '../tools/goal-preparation.mjs';
import {turnPrompt} from './goal-workflow-prompts.mjs';

export const goalPlanningEligible=packet=>!!packet.planning&&packet.role==='assess'&&!openDevelopmentGraph(packet.development)&&(packet.finalAssessment===false||packet.development?.state==='complete')&&!(packet.effects??[]).length;

export {uncertainEffects} from './goal-effect-evidence.mjs';
import {uncertainEffects} from './goal-effect-evidence.mjs';

export {createHostCommand as createGoalCommand} from './host-process.mjs';
import {createHostCommand} from './host-process.mjs';

export {loadCapabilities} from './host-capabilities.mjs';
import {loadCapabilities} from './host-capabilities.mjs';

/** The steered text keeps the message's authority boundary and the turn's output contract. */
export const steeringText=message=>`The user sent message ${message.sequence} while you work. It refines the assignment within the confirmed goal; it does not change the goal or scope, answer a pending decision or grant tools.\n\n${message.text}\n\nApply this message to your existing assignment within the confirmed goal and supplied capabilities. Continue fulfilling that assignment. Use its required structured format for the terminal report.`;
const sameIdentity=(left,right)=>!!left&&!!right&&['workflowId','runId','activityId','attempt'].every(key=>left[key]===right[key]);

/** Run one role's turn. Tool results retain observations or context-save acknowledgments; actions record intent before they start. With packet.control, announce() receives the host-only control endpoint once the prompt is in flight. */
export async function runGoalTurn(packet,{signal,announce}){
 const commandUncertainty=new AbortController();signal=AbortSignal.any([...(signal?[signal]:[]),commandUncertainty.signal]);
 const {directory,workspace,role}=packet;
 packet.planningEligible=goalPlanningEligible(packet);
 const log=join(directory,'observations.jsonl'),append=row=>{const line=redact(JSON.stringify(row))+'\n',offset=existsSync(log)?statSync(log).size:0;appendFileSync(log,line,{mode:0o600});return {path:log,...(relative(workspace,log).startsWith('..')?{}:{workspacePath:relative(workspace,log)}),offset,length:Buffer.byteLength(line)};};
 writeFileSync(log,'',{flag:'a',mode:0o600});
 // Under the workspace lock, an interrupted predecessor has settled, so its log is complete.
 // Unsettled actions carried from earlier turns, plus any from the reviewed attempt.
 const reviewed=packet.review?uncertainEffects(packet.review.directory,(packet.review.runId?packet.review.runId+'/':'')+packet.review.activityId+'/'+packet.review.attempt,!!packet.review.incomplete):[];
 const effects=[...(packet.effects??[]),...reviewed.filter(effect=>!(packet.effects??[]).some(carried=>carried.id===effect.id))];
 packet.effects=effects;packet.planningEligible=goalPlanningEligible(packet);
 if(existsSync(join(directory,'request.json')))writeFileSync(join(directory,'request.json'),redact(JSON.stringify(packet)),{mode:0o600});
 let observations=0,actions=0,capabilities,bridge,command,preview,running;
 const definition=(name,kind,tool)=>({description:tool.description,schema:tool.input,handler:async args=>{
  // A provider can give up on a tool call and redispatch it while the original handler still runs. Effects run one at a
  // time per turn: a new action while an earlier one is unresolved is refused, never started, and the earlier result is retained.
  if(kind==='act'&&running){const id='obs-'+(++observations),value={state:'refused',kind:'effect-in-progress',inProgress:running.id,uncertain:false,reason:`Action ${running.id} (${running.tool}) has not settled; its reply may have been lost. This call was not started. Its result is retained under ${running.id}; observe the actual state before any repetition.`};
   const reference=append({type:'observation',id,kind,tool:name,args,value});return {content:[{type:'text',text:boundedToolText({observationId:id,value},{reference})}]};}
  const action=kind==='act'?'act-'+(++actions):undefined;if(action){running={id:action,tool:name};append({type:'intent',id:action,tool:name,args});}
  let value,error;try{value=await tool.run(args);}catch(caught){error=redact(caught?.message??caught);}finally{if(action)running=undefined;}
  const id='obs-'+(++observations);
  if(action)append({type:'result',id:action,observationId:id,uncertain:error!==undefined||value?.uncertain===true,...(error!==undefined?{error}:{})});
  const reference=append({type:'observation',id,kind,tool:name,args,...(error!==undefined?{error}:{value})});
  // An uncertain effect cannot be retried in this native turn. Durable intent/result
  // evidence is complete before cancellation; the next assessment owns settlement.
  if(command&&name==='command'&&(role==='work'||packet.planningEligible)&&(error!==undefined||value?.uncertain===true))commandUncertainty.abort(new Error('Host command outcome is uncertain; fresh assessment must observe it before further work'));
  // Oversized replies name the retained redacted observation record instead of reaching provider-private spill files.
  return {...(error!==undefined?{isError:true}:{}),content:[{type:'text',text:boundedToolText(error!==undefined?{observationId:id,error}:{observationId:id,value},{reference})}]};
 }});
 try{
  let capabilityFailure;
  try{capabilities=await loadCapabilities(packet,signal);}catch(error){
   if(signal?.aborted)throw signal.reason;
   // A pin mismatch is an authority conflict. Factory, build or service failure is recorded and the turn continues with its remaining admitted tools.
   if(error.kind==='authority'){
    const result={state:'incomplete',kind:'authority',reason:redact(error?.message??error)};
    writeFileSync(join(directory,'terminal-result.json'),redact(JSON.stringify({...result,identity:packet.identity,observedAt:new Date().toISOString(),validationScope:'capability-initialization',reportValidity:'unknown'})),{mode:0o600});
    return result;
   }
   const transient=error.isRetryable===true||['ECONNRESET','ECONNREFUSED','ETIMEDOUT','EAI_AGAIN'].includes(error.code);
   capabilityFailure={kind:transient?'transient':error.kind??'unsupported',reason:redact(error?.message??error)};
   append({type:'capability-status',state:'unavailable',...capabilityFailure,observedAt:new Date().toISOString()});
   capabilities={observe:{}};
  }
  const cwd=packet.target??workspace;
  if(packet.target&&role==='work'){mkdirSync(join(directory,'worker-observations'),{recursive:true,mode:0o700});if(packet.preview)preview=createPreviewTool({preview:packet.preview,cwd:packet.target,directory:join(directory,'worker-observations'),signal});}
  if(packet.profile?.builtin==='claude')command=await createHostCommand({profile:packet.profile,cwd,directory},signal);
  const files=createSourceTools([{id:'workspace',path:workspace,exclude:['.goal-workflow.lock']}],{replyBytes:toolReplyBytes-256}),definitions={};
  if(!packet.target)for(const [name,source]of [['list_workspace','list_files'],['search_workspace','search'],['read_workspace','read_file']])definitions[name]=definition(name,'read',{description:sourceToolDescriptions[source].replace('granted source','goal workspace'),input:sourceToolSchemas[source].omit({sourceId:true}),run:args=>files[source]({...args,sourceId:'workspace'})});
  // Every role's commands are recorded effects; an assessor's uncertain command becomes an unsettled effect for the next assessment.
  if(command)definitions.command=definition('command','act',command.tool);
  if(preview)definitions.open_preview=definition('open_preview','observe',preview.tool);
  definitions.write_handoff=definition('write_handoff','context',{description:'Atomically save concise durable working notes: designated-plan pointer, decisions, corrected assumptions, evidence, uncertainty and useful commands. Keep a plan here only when no designated plan location exists. Context saves do not prove achievement.',input:z.object({text:z.string().min(1)}),run:({text})=>writeWorkingDocument(workspace,packet.handoffFile??'HANDOFF.md',text)});
  for(const [kind,group]of [['observe',capabilities.observe],...(role==='work'?[['act',capabilities.act??{}]]:[])])for(const [name,tool]of Object.entries(group)){if(definitions[name]||['write_handoff','submit_report'].includes(name))throw Object.assign(new Error('Duplicate goal tool name: '+name),{kind:'unsupported'});definitions[name]=definition(name,kind,tool);}
  // Host messages reach the session only while its prompt is in flight; otherwise the next turn's prompt includes them.
  // A host warning is turn-scoped: it is steered verbatim into this in-flight prompt or reported not-active, never carried to another turn.
  let active;
  const control=packet.control?async body=>{
   if(!sameIdentity(body?.identity,packet.identity))throw Object.assign(new Error('Control identity mismatch'),{status:403});
   if(typeof body.text!=='string'||!body.text.trim()||(body.kind!=='warning'&&!Number.isSafeInteger(body.sequence)))throw Object.assign(new Error('Invalid message'),{status:400});
   if(body.kind==='warning'){const outcome=active?await active.steer(body.text):'next-turn';return {outcome:outcome==='next-turn'?'not-active':outcome};}
   return {outcome:active?await active.steer(steeringText(body)):'next-turn'};
  }:undefined;
  const schema=role==='assess'?assessmentReportSchema:workReportSchema;
  const corroborate=report=>{
   // A worker handoff needs a saved plan; rejecting here lets the assessor still write it.
   if(role==='assess'&&assessmentCanWork(report,packet)){const problem=savedGoalPlanProblem(packet.planning,join(workspace,packet.handoffFile??'HANDOFF.md'),packet.plannedDirect);if(problem)throw Error(problem);}
   const file=join(directory,'observations.jsonl');
   const rows=existsSync(file)?readFileSync(file,'utf8').split('\n').filter(Boolean).map(JSON.parse):[];
   const observed='builtin' in (packet.profile??{})?hasCurrentGoalEvidence(directory):new Set(rows.filter(row=>row.type==='observation'&&row.kind!=='context').map(row=>row.id));
   const problem=role==='assess'?assessmentProblem(report,observed,effects,packet.development):workProblem(report,observed);
   if(problem)throw Error(problem);
  };
  const submission=createReportSubmission({sanitize:text=>redact(bridge.redact(text)),path:join(directory,'report-submission.json'),schema,validate:corroborate,log:event=>appendFileSync(join(directory,'provider.jsonl'),JSON.stringify({...event,observedAt:new Date().toISOString()})+'\n',{mode:0o600})});
  definitions.submit_report=submission.tool;
  bridge=await createAgentToolBridge('goal',definitions,{...(control?{control}:{}),onLifecycle:event=>appendFileSync(join(directory,'provider.jsonl'),JSON.stringify({...event,observedAt:new Date().toISOString()})+'\n',{mode:0o600})});
  const prompt=(capabilityFailure?'The configured domain capability module could not initialize ('+capabilityFailure.kind+'): '+capabilityFailure.reason+'. Continue with the remaining admitted tools. This status proves only the capability failure; it is not evidence of application achievement or effect settlement.\n\n':'')+turnPrompt({...packet,effects,review:packet.review&&{...packet.review,directory:relative(workspace,packet.review.directory)},tools:Object.keys(definitions),target:packet.target,observations:packet.target&&role==='work'?join(directory,'worker-observations'):undefined})+'\n'+reportInstructions();
  // Conversation identity is the workflow and role. Current instructions reach every turn by value in the prompt,
  // and the checkpoint binding separately verifies selection, profile, resource and account at resume.
  const channel=createHash('sha256').update(JSON.stringify({owner:packet.identity?.workflowId,role})).digest('hex');
  const turn=await runAcpTurn({resource:packet.resource,...((packet.session??(role==='assess'?'continuing':'fresh'))==='continuing'?{conversation:{channel,checkpoint:packet.checkpoint}}:{}),profile:packet.profile,selection:packet.backend,cwd,prompt:[{type:'text',text:prompt}],schema:z.toJSONSchema(schema),completeTurn:async()=>{submission.read();bridge.stopTools();command?.stop();await bridge.close();return submission.read();},mcpServers:[bridge.server],allowedTools:bridge.allowedTools,signal,
   ...(control?{onActive:value=>{active=value;announce?.({kind:'goal-control-ready',identity:packet.identity,url:bridge.control.url,credential:bridge.control.credential});}}:{}),
   onEvent:event=>appendFileSync(join(directory,'provider.jsonl'),redact(bridge.redact(JSON.stringify({...event,observedAt:new Date().toISOString()})))+'\n',{mode:0o600})});
  active=undefined;
  writeFileSync(join(directory,'terminal-result.json'),redact(JSON.stringify({identity:packet.identity,observedAt:new Date().toISOString(),state:turn.state,kind:turn.kind,reason:turn.reason,validationScope:'tool-submission-and-schema',reportValidity:turn.state==='complete'?'valid':turn.kind==='invalid-output'?'invalid':'unknown'})),{mode:0o600});
  // Only a host-validated Activity result can acknowledge this candidate checkpoint.
  if(turn.state==='complete'&&role==='assess'&&assessmentCanWork(turn.value,packet)){
   const problem=savedGoalPlanProblem(packet.planning,join(workspace,packet.handoffFile??'HANDOFF.md'),packet.plannedDirect);
   if(problem)return {state:'incomplete',kind:'invalid-output',reason:problem,effects};
  }
  const sessionId=turn.metadata?.sessionId;
  return turn.state==='complete'?{state:'complete',value:turn.value,effects,sessionId,...(turn.metadata?.conversation?{checkpoint:turn.metadata.conversation}:{}),...(turn.metadata?.continuity?{continuity:turn.metadata.continuity}:{})}:{state:'incomplete',kind:turn.kind,reason:turn.reason,...(turn.providerLimit?{providerLimit:turn.providerLimit}:{}),...(turn.preDispatchRefusal?{preDispatchRefusal:true}:{}),...(turn.metadata?.continuity?{continuity:turn.metadata.continuity}:{}),effects,sessionId};
 }catch(error){writeFileSync(join(directory,'terminal-result.json'),redact(JSON.stringify({identity:packet.identity,observedAt:new Date().toISOString(),state:'incomplete',kind:error.kind??'provider',reason:String(error.message??error),reportValidity:'unknown'})),{mode:0o600});throw error;}finally{
  const event=phase=>appendFileSync(join(directory,'provider.jsonl'),JSON.stringify({type:phase,observedAt:new Date().toISOString()})+'\n',{mode:0o600});
  event('cleanup-entered');
  // Stop admission before interrupting an abandoned native command. Its handler
  // remains joined by bridge.close(), retaining interruption evidence before release.
  bridge?.stopTools();command?.stop();
  const cleanup=async(name,close)=>{event(name+'-entered');try{await close();event(name+'-settled');}catch(error){event(name+'-failed');throw error;}};
  try{await cleanup('bridge-cleanup',()=>bridge?.close());}finally{try{await cleanup('preview-cleanup',()=>preview?.close());}finally{try{await cleanup('command-cleanup',()=>command?.close());}finally{await cleanup('capability-cleanup',()=>capabilities?.close?.());}}}event('cleanup-settled');
 }
}

export async function goalProviderMain(path){
 const packet=JSON.parse(readFileSync(path,'utf8')),controller=new AbortController();let force,lost=false;
 // Parent stdin EOF follows actual Worker lifetime through the native lock wrapper.
 const abort=reason=>{controller.abort(reason);if(!force)force=setTimeout(()=>{killOwnedGroups();try{process.kill(0,'SIGKILL');}catch{process.kill(process.pid,'SIGKILL');}},3000);};
 const timer=packet.timeoutMs===undefined?undefined:setTimeout(()=>abort(new Error('Goal turn deadline exceeded')),packet.timeoutMs),cancel=()=>abort(new Error('Goal turn canceled'));process.on('SIGTERM',cancel);
 const lostParent=()=>{lost=true;abort(new Error('Goal turn owner lost'));};if(process.env.PIPELINE_PARENT_LIFETIME==='stdin'){process.stdin.on('end',lostParent);process.stdin.resume();}
 let result;
 // The single stdout line is the host's control endpoint; nothing else is written to stdout.
 try{
  // The native lock wrapper has settled the predecessor before this process starts.
  // Retain the same redacted working context that actually reaches the role session.
  const effective=JSON.parse(redact(JSON.stringify({...packet,planningEligible:goalPlanningEligible(packet),handoff:readFileSync(join(packet.workspace,packet.handoffFile??'HANDOFF.md'),'utf8')})));
  writeFileSync(path,JSON.stringify(effective),{mode:0o600});
  result=await runGoalTurn(effective,{signal:controller.signal,announce:value=>process.stdout.write(JSON.stringify(value)+'\n')});
 }
 catch(error){result={state:'incomplete',kind:controller.signal.aborted?'uncertain':error.kind??(['ENOENT','EACCES'].includes(error.code)?'permission':'provider'),reason:redact(error?.stack??error)};}
 finally{clearTimeout(timer);process.removeListener('SIGTERM',cancel);process.stdin.removeListener('end',lostParent);process.stdin.pause();}
 writeFileSync(join(packet.directory,'provider-result.json'),redact(JSON.stringify(result)),{mode:0o600});
 if(force)clearTimeout(force);if(lost){killOwnedGroups();process.kill(0,'SIGKILL');}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await goalProviderMain(process.argv[2]);
