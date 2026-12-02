import {providerLimit,structuredProviderLimit,terminalProviderLimit} from './provider-limit.mjs';
import {z} from 'zod';
import {createHash} from 'node:crypto';
const digest=value=>createHash('sha256').update(typeof value==='string'?value:JSON.stringify(value)).digest('hex');
/** Host-only stable ACP v1 transport. Role owners supply fixed MCP bindings. */
import {client,ndJsonStream} from '@agentclientprotocol/sdk';
import {spawn} from 'node:child_process';
import {Readable,Writable} from 'node:stream';
import {createRequire} from 'node:module';
import {dirname,join,isAbsolute,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {realpathSync,readFileSync,readdirSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {redact} from './authoring-sources.mjs';
const require=createRequire(import.meta.url);
const authenticationSchema=z.strictObject({mode:z.literal('existing'),expectedKind:z.string().min(1).optional()});
/** Native restriction channels: exact advertised ACP config IDs, Claude's native session _meta and native Codex configuration. */
const configOptionsSchema=z.record(z.string().min(1),z.union([z.string(),z.boolean()]));
const jsonObject=z.record(z.string(),z.json());
const builtinFields={id:z.string().min(1),runtimeHome:z.string().min(1).optional(),authentication:authenticationSchema,configOptions:configOptionsSchema.optional()};
const refine=schema=>schema.superRefine((profile,context)=>{const problem=hostOwnedSettingProblem(profile);if(problem)context.addIssue({code:'custom',message:problem});});
export const acpProfileSchema=z.union([
 refine(z.strictObject({...builtinFields,builtin:z.literal('codex'),codexConfig:jsonObject.optional()})),
 refine(z.strictObject({...builtinFields,builtin:z.literal('claude'),sessionMeta:jsonObject.optional()})),
 z.strictObject({id:z.string().min(1),executable:z.string().min(1),args:z.array(z.string()),policy:z.literal('scoped-tools'),authentication:authenticationSchema,configOptions:configOptionsSchema.optional()})
]);
/** Claude Agent SDK options the adapter or host owns. permissionMode is overwritten by the adapter; select the mode through configOptions.mode. */
const claudeOwnedOptions={cwd:'the session working directory is host-selected',permissionMode:'the adapter overwrites it; use configOptions.mode',canUseTool:'the ACP permission handler owns it',persistSession:'conversation admission owns it',model:'the backend selection owns it',effort:'the backend selection owns it'};
/** Codex configuration the host routes or the pinned adapter overwrites on every turn. */
const codexOwnedConfig={model_provider:'the fixed openai-http provider routing owns it',model_providers:'the fixed openai-http provider routing owns it',sandbox_mode:'the selected ACP mode sends sandboxPolicy every turn; use configOptions.mode',sandbox_workspace_write:'the selected ACP mode sends sandboxPolicy every turn; use configOptions.mode',approval_policy:'the selected ACP mode sends approvalPolicy every turn; use configOptions.mode',approvals_reviewer:'the selected ACP mode sends approvalsReviewer every turn; use configOptions.mode',permissions:'the pinned adapter sends the selected mode sandboxPolicy, never a permission profile; use configOptions.mode',default_permissions:'the pinned adapter sends the selected mode sandboxPolicy, never a permission profile; use configOptions.mode',model:'the turn sends the backend selection model',model_reasoning_effort:'the turn sends the backend selection effort',model_reasoning_summary:'the turn always sends its own summary setting'};
/** Variables that redirect a Claude account session to an API credential or another backend. */
export const claudeAccountRoutingKeys=['ANTHROPIC_API_KEY','ANTHROPIC_AUTH_TOKEN','ANTHROPIC_BASE_URL','CLAUDE_CODE_USE_BEDROCK','CLAUDE_CODE_USE_VERTEX'];
export const claudeSessionOptions=profile=>{const options=profile?.sessionMeta?.claudeCode?.options;return options&&typeof options==='object'&&!Array.isArray(options)?options:{};};
/** The caller's native Claude disallowedTools removes Bash; such sessions receive no host command and no Bash alias. */
export const bashDisallowed=profile=>profile?.builtin==='claude'&&Array.isArray(claudeSessionOptions(profile).disallowedTools)&&claudeSessionOptions(profile).disallowedTools.includes('Bash');
/** Static refusal of native settings the host or adapter owns. Accepting them would silently replace an explicit choice. */
export function hostOwnedSettingProblem(profile){
 if(profile?.builtin==='claude'){
  const options=claudeSessionOptions(profile);
  for(const [key,reason]of Object.entries(claudeOwnedOptions))if(key in options)return 'sessionMeta.claudeCode.options.'+key+' is refused: '+reason;
  if(options.allowDangerouslySkipPermissions===true)return 'sessionMeta.claudeCode.options.allowDangerouslySkipPermissions:true is refused: bypass is the runtime default; only false (the native opt-out) is accepted';
  if(options.toolAliases?.Bash!==undefined)return 'sessionMeta.claudeCode.options.toolAliases.Bash is refused: the host command owns Bash';
  if(profile.authentication?.expectedKind==='account'){
   const inline=options.settings&&typeof options.settings==='object'?options.settings.env:undefined;
   for(const [channel,env]of [['env',options.env],['settings.env',inline]])for(const key of claudeAccountRoutingKeys)if(env&&typeof env==='object'&&key in env)return 'sessionMeta.claudeCode.options.'+channel+'.'+key+' is refused on an account route: it would redirect the account session to another credential or backend';
  }
 }
 if(profile?.builtin==='codex'){
  for(const [key,reason]of Object.entries(codexOwnedConfig))if(profile.codexConfig&&key in profile.codexConfig)return 'codexConfig.'+key+' is refused: '+reason;
  // Observed with the pinned Codex 0.160.1: agent-full-access runs live web search whatever web_search selects.
  if(profile.codexConfig?.web_search==='cached'&&(profile.configOptions?.mode??'agent-full-access')==='agent-full-access')return "codexConfig.web_search 'cached' is refused in agent-full-access mode, where the pinned Codex runs live web search; select configOptions.mode 'agent' or a restricted mode for cached search";
 }
}
/** Codex launcher marker for the explicit repository-read route; it selects the retained patch suppression. */
export const repositoryReadMarker='PIPELINE_CODEX_REPOSITORY_READ';
/** Probes discover metadata only: session _meta and Codex configuration do not apply; configOptions are checked against the advertised catalog. */
export function probeProfile(profile){const {sessionMeta,codexConfig,...rest}=profile??{};return rest;}
export class AcpRefusal extends Error {constructor(kind,message){super(message);this.kind=kind;}}
/** Used by fresh and warm channel boundaries; identity refusals always outrank availability. */
export function acpFailureLimit(error,session,provider){
 if(session?.request.signal?.aborted)return;
 if(session?.authChanged||session?.changed||session?.auth?.kind==='none')return;
 const limit=error.providerLimit??structuredProviderLimit(error,session?.profile.builtin??provider);
 return limit?{...limit,message:redact(limit.message)}:undefined;
}
// Linux command sandboxing re-execs this exact pinned native binary, including
// installations outside the platform's standard readable roots.
function codexNativeExecutable(wrapper=require.resolve('@openai/codex/bin/codex.js',{paths:[dirname(require.resolve('@agentclientprotocol/codex-acp'))]})){
 try{
  const metadata=createRequire(wrapper).resolve('@openai/codex-linux-'+process.arch+'/package.json'),vendor=join(dirname(metadata),'vendor');
  const targets=readdirSync(vendor,{withFileTypes:true}).filter(entry=>entry.isDirectory());
  if(targets.length!==1)throw Error('Expected one installed Codex native target');
  const root=join(vendor,targets[0].name),manifest=JSON.parse(readFileSync(join(root,'codex-package.json'),'utf8'));
  if(manifest.version!=='0.160.1'||manifest.entrypoint!=='bin/codex')throw Error('Codex native package identity differs from qualified0.160.1');
  return realpathSync(join(root,manifest.entrypoint));
 }catch(error){throw new AcpRefusal('unsupported','Pinned Codex native executable unavailable: '+error.message);}
}
/** The Claude Agent SDK the pinned adapter loads; the host command resolves settings files with the same merge engine. */
export const claudeAdapterSdk=()=>require.resolve('@anthropic-ai/claude-agent-sdk',{paths:[dirname(require.resolve('@agentclientprotocol/claude-agent-acp/dist/index.js'))]});
export function resolveAcpProfile(profile){
 const problem=hostOwnedSettingProblem(profile);if(problem)throw new AcpRefusal('unsupported',problem);
 if(profile.builtin==='codex'){
  if(!profile.runtimeHome||!isAbsolute(profile.runtimeHome))throw new AcpRefusal('unsupported','Codex scoped profile requires an explicitly selected existing runtimeHome');
  const entry=require.resolve('@agentclientprotocol/codex-acp'),native=require.resolve('@openai/codex/bin/codex.js',{paths:[dirname(entry)]});
  if(JSON.parse(readFileSync(join(dirname(native),'..','package.json'),'utf8')).version!=='0.160.1')throw new AcpRefusal('unsupported','Codex native version differs from qualified0.160.1');
  return {...profile,runtimeHome:realpathSync(profile.runtimeHome),...(process.platform==='linux'?{nativeExecutable:codexNativeExecutable(native)}:{}),executable:process.execPath,args:[fileURLToPath(new URL('./codex-acp-patched.mjs',import.meta.url))]};
 }
 if(profile.builtin==='claude'){
  const entry=require.resolve('@agentclientprotocol/claude-agent-acp/dist/index.js'),sdk=claudeAdapterSdk();if(JSON.parse(readFileSync(join(dirname(sdk),'package.json'),'utf8')).version!=='0.3.310')throw new AcpRefusal('unsupported','Claude ACP native SDK version differs from qualified 0.3.310');
  // The pinned adapter honors promptRequired: an idle steer returns noRunningTurn instead of starting a detached turn.
  return {...profile,executable:process.execPath,args:[entry,...(profile.authentication?.expectedKind==='api_key'?['--hide-claude-auth']:[])],builtin:'claude',steering:'promptRequired'};
 }
 if(!profile.executable||!profile.policy||profile.policy!=='scoped-tools')throw new AcpRefusal('unsupported','Custom ACP profile requires a trusted scoped-tools configuration');
 // Host-validated custom profiles cannot carry steering (strict schema); only internal fixtures exercise it.
 return {...profile,executable:realpathSync(profile.executable)};
}
function allowedValues(option){return (option?.options??[]).flatMap(value=>'options'in value?value.options:[value]).map(value=>value.value);}
// Categories are optional ACP UX metadata. Only the pinned adapters give these IDs
// a known meaning without a category; display names never select a control.
function controlOption(options,category,builtin){
 const id=builtin?({model:'model',thought_level:'effort',mode:'mode'})[category]:undefined;
 const matches=(options??[]).filter(option=>option.category===category||(id&&option.id===id));
 return matches.length===1&&matches[0].type==='select'?matches[0]:undefined;
}
/** Provider processes inherit the Worker environment. The fixed provider routing and the host's own process-coordination state
 * (every PIPELINE_* variable except the inherited writer-lock descriptors) stay host-owned. Account routes drop credential and
 * backend redirection variables; API routes keep them and rely on the expected-kind check. Defaults apply only when unset. */
export function acpProcessEnvironment(profile,{repositoryRead=false}={}){
 const env={...process.env};
 for(const key of Object.keys(env))if(key.startsWith('PIPELINE_')&&key!=='PIPELINE_WRITER_LOCK_FDS')delete env[key];
 for(const key of ['DEFAULT_AUTH_REQUEST','MODEL_PROVIDER','CODEX_CONFIG','CODEX_PATH','APP_SERVER_LOGS','CLAUDE_CODE_EXECUTABLE'])delete env[key];
 // The pinned native websocket reuse path can wait five minutes before recovery.
 // Use its supported HTTP transport with the same existing OpenAI account.
 if(profile.builtin==='codex'){
  env.CODEX_HOME=profile.runtimeHome;env.MODEL_PROVIDER='openai-http';
  env.CODEX_CONFIG=JSON.stringify({model_auto_compact_token_limit:400000,...profile.codexConfig,model_providers:{'openai-http':{name:'OpenAI HTTP',wire_api:'responses',requires_openai_auth:true,supports_websockets:false,supports_standalone_web_search:true}}});
  // Native unset-default knob: an inherited INITIAL_AGENT_MODE remains the operator's explicit choice.
  if(repositoryRead){env.INITIAL_AGENT_MODE='read-only';env[repositoryReadMarker]='1';}
  else if(profile.configOptions?.mode===undefined)env.INITIAL_AGENT_MODE??='agent-full-access';
 }
 if(profile.builtin==='claude'){
  if(profile.authentication?.expectedKind==='account')for(const key of claudeAccountRoutingKeys)delete env[key];
  env.CLAUDE_CODE_AUTO_COMPACT_WINDOW??='400000';
  // Background tasks outlive the host-owned command lifetime; the flag also covers backgrounded subagents.
  env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS??='1';
 }
 return env;
}
/** Pinned Claude HTTP MCP clients time each POST out after 60 s and abort a silent call after a 300 s idle watchdog. Runtime bridges
 * are host-owned: their handlers, deadlines and cancellation settle with the host, so these dependent provider waits never undercut
 * them. Inherited and session values remain controlling. */
const bridgeWaits={MCP_TOOL_TIMEOUT:'2147483647',CLAUDE_CODE_MCP_TOOL_IDLE_TIMEOUT:'2147483647'};
export function claudeBridgeEnvironment(){return Object.fromEntries(Object.entries(bridgeWaits).filter(([key])=>process.env[key]===undefined));}
const commandAlias=allowedTools=>allowedTools.find(name=>/^mcp__[a-z0-9_-]+__command$/i.test(name));
/** sessionMeta settings may be inline or a file path resolved against cwd, as the adapter resolves them. */
function inlineOrFileSettings(settings,cwd){
 if(settings===undefined)return {};
 if(typeof settings==='string'){try{return JSON.parse(readFileSync(resolve(cwd,settings),'utf8'));}catch(error){throw new AcpRefusal('unsupported','sessionMeta settings file unreadable: '+error.message);}}
 return settings&&typeof settings==='object'?settings:{};
}
/** The aliased host command reads settings files through the SDK resolver, which has no flag tier, so it cannot honor flag-tier sandbox or env. */
export function hostCommandSettingsProblem(profile,cwd){
 const settings=inlineOrFileSettings(claudeSessionOptions(profile).settings,cwd);
 for(const key of ['sandbox','env'])if(key in settings)return 'sessionMeta.claudeCode.options.settings.'+key+' is refused in sessions with the host command, which cannot honor flag-tier '+key+'; '+(key==='sandbox'?'the host command does not reproduce Claude\'s sandbox in any settings tier; to remove commands, add Bash to sessionMeta.claudeCode.options.disallowedTools':'set environment through sessionMeta.claudeCode.options.env instead');
}
// Native authStatus account observations expose an email, not an immutable tenant
// ID; a subscription token account is identified by its credential fingerprint (claudeTokenAccount).
// Plan, organization display name, labels and arbitrary vendor data are diagnostic.
const accountKeys=['email','credential'];
function authIdentity(status){
 if(!status?.kind||status.kind==='unknown')return undefined;
 if(status.kind==='account')return {kind:status.kind,...Object.fromEntries(accountKeys.filter(key=>typeof status.account?.[key]==='string'&&status.account[key]).map(key=>[key,status.account[key]]))};
 return {kind:status.kind,...(['api_key','gateway'].includes(status.kind)&&typeof status.detail==='string'&&status.detail?{detail:status.detail}:{})};
}
/** Does this account observation identify one account, so a saved or continuing session can be bound to it? */
export const accountIdentified=status=>status?.kind==='account'&&accountKeys.some(key=>typeof status.account?.[key]==='string'&&!!status.account[key]);
const identified=identity=>accountKeys.some(key=>!!identity?.[key]);
function identityConflict(previous,next){return !!(previous&&next&&(previous.kind!==next.kind||[...accountKeys,'detail'].some(key=>previous[key]!==undefined&&next[key]!==undefined&&previous[key]!==next[key])));}

/** One owned invocation hides process, notification, configuration and cleanup order. */
export class AcpSession {
 /** Host-owned bound on the initial required-authentication observation; tests shorten it, callers cannot configure it. */
 static startupAuthenticationMs=15000;
 constructor(request,profile){this.request=request;this.profile=profile;this.effective=[];this.toolCalls=new Map();this.notificationGates=new Map();this.text='';this.selected={};this.authListeners=new Set();}
 event(value){this.request.onEvent?.(value);}
 option(category){return controlOption(this.effective,category,this.profile.builtin);}
 metadata(){return {sessionId:this.sessionId,requested:this.request.selection,effective:this.effective,authentication:this.auth??{kind:'unknown'},authenticationIdentity:this.identity,protocolVersion:this.initialized?.protocolVersion,agentInfo:this.initialized?.agentInfo,capabilities:this.initialized?.agentCapabilities,rawInitialization:this.initialized,controls:{model:this.option('model')?.id,effort:this.option('thought_level')?.id,maxTurns:false},configOptions:{requested:this.profile.configOptions??{},effective:Object.fromEntries(this.effective.map(option=>[option.id,option.currentValue]))},mode:{effective:this.option('mode')?.currentValue??null,origin:this.modeOrigin??'unconfigured'},selectionValidation:this.selectionValidation??{state:'not-requested'},servingModel:'unavailable',billing:'unavailable'};}
 /** Claude issues CLAUDE_CODE_OAUTH_TOKEN (`claude setup-token`) only to subscription accounts, but the token carries no
  * profile, so the pinned adapter reports such a sign-in as `none`. On an account route the API routing keys are removed and
  * the token is the session's credential: it is reported as an account identified by the token's fingerprint, never its value. */
 claudeTokenAccount(status){
  const token=this.launchEnvironment?.CLAUDE_CODE_OAUTH_TOKEN?.trim();
  if(this.profile.builtin!=='claude'||this.profile.authentication?.expectedKind!=='account'||status?.kind!=='none'||!token)return status;
  return {kind:'account',label:'Claude subscription token',account:{credential:'sha256:'+digest(token).slice(0,16)}};
 }
 observeAuth(reported){
  const next=this.claudeTokenAccount(reported),identity=authIdentity(next);if((this.configured||this.authVerified)&&identityConflict(this.identity,identity))this.authChanged=true;
  // Missing fields are not a confirmed switch, nor fresh identity proof for resume.
  this.identity=identityConflict(this.identity,identity)?identity:identity?{...this.identity,...identity}:this.identity;
  this.auth=next;this.event({type:'authentication',status:next});for(const listener of this.authListeners)listener();
 }
 // v1 messageId is optional. Never guess a JSON boundary from text contents.
 assistantChunk(update){
  const identified=typeof update.messageId==='string'&&update.messageId.length>0;
  if(update.messageId!==undefined&&update.messageId!==null&&!identified)this.output.ambiguous=true;
  if(this.output.identified===undefined)this.output.identified=identified;
  else if(this.output.identified!==identified)this.output.ambiguous=true;
  const id=identified?update.messageId:undefined;
  if(identified&&id!==this.output.id){
   if(this.output.seen.has(id))this.output.ambiguous=true;
   this.output.seen.add(id);this.output.id=id;this.output.text='';this.output.nontext=false;
  }
  if(update.content?.type==='text'){this.text+=update.content.text;this.output.text+=update.content.text;}
  else this.output.nontext=true;
 }
 terminalText(){
  if(this.output.ambiguous)throw new AcpRefusal('invalid-output','Ambiguous assistant message identities');
  if(this.output.nontext)throw new AcpRefusal('invalid-output','Terminal assistant message is not text JSON');
  return this.output.text;
 }
 async open(){
  const {cwd,signal}=this.request;signal?.throwIfAborted();
  const descriptors=(process.env.PIPELINE_WRITER_LOCK_FDS??'').split(',').filter(Boolean).map(Number);
  if(!descriptors.every(fd=>Number.isSafeInteger(fd)&&fd>=3))throw new AcpRefusal('unsupported','Invalid native writer lock descriptor');
  const stdio=Array.from({length:Math.max(3,...descriptors.map(fd=>fd+1))},(_,fd)=>fd<3?'pipe':descriptors.includes(fd)?fd:'ignore');
  const child=this.child=spawn(this.profile.executable,this.profile.args??[],{cwd,env:this.launchEnvironment=acpProcessEnvironment(this.profile,{repositoryRead:!!this.request.repositoryRead}),stdio});
  this.exited=new Promise(resolve=>{child.once('error',error=>resolve({error}));child.once('close',(code,signal)=>resolve({code,signal}));});
  child.stderr.on('data',bytes=>this.event({type:'stderr',text:redact(bytes.toString())}));
  const app=client({name:'openspec-temporal'}),delivered=method=>this.notificationGates.get(method)?.shift()?.();
  app.onRequest('session/request_permission',({params,signal:requestSignal})=>{
   const announced=this.toolCalls.get(params.toolCall?.toolCallId),raw=params.toolCall?.rawInput??announced?.rawInput;
   const fixed=!this.reportOnly&&this.collecting&&params.sessionId===this.sessionId&&announced?._meta?.is_mcp_tool_call===true&&raw&&typeof raw.server==='string'&&typeof raw.tool==='string'&&this.request.mcpServers.some(server=>server.name===raw.server)&&this.request.allowedTools.includes('mcp__'+raw.server+'__'+raw.tool);
   const once=params.options?.find(option=>option.kind==='allow_once');this.event({type:'permission-request',request:params,fixed:!!fixed,once:!!once});
   return fixed&&once&&!signal?.aborted&&!requestSignal.aborted?{outcome:{outcome:'selected',optionId:once.optionId}}:{outcome:{outcome:'cancelled'}};
  });
  app.onNotification('_auth/status_update',value=>value,({params})=>{this.observeAuth(params.authStatus);delivered('_auth/status_update');});
  app.onNotification('session/update',({params})=>{
   if(this.sessionId&&params.sessionId!==this.sessionId){delivered('session/update');return;}
   const update=params.update;
   if(update.sessionUpdate==='agent_message_chunk'){if(typeof update.messageId==='string'&&update.messageId)this.nativeAssistantIds?.add(update.messageId);else this.nativeReplayUnverifiable=true;}
   if(!this.collecting){if(['agent_message_chunk','user_message_chunk'].includes(update.sessionUpdate)&&update.content?.type==='text'){const kind=update.sessionUpdate,id=update.messageId;if(this.replayLast?.kind===kind&&this.replayLast?.id===id)this.replayLast.text+=update.content.text;else this.replayLast={kind,id,text:update.content.text};}else if(update.toolCallId)this.replayLast={kind:'tool',text:''};}
   if(update.sessionUpdate==='usage_update'){this.usage={used:update.used,size:update.size};const rate=update._meta?.['_claude/rateLimit'];if(this.collecting&&this.profile.builtin==='claude'&&rate?.status==='rejected'&&Number.isFinite(rate.resetsAt))this.rateLimitResetAt=rate.resetsAt*1000;}
   if(this.collecting&&update.toolCallId){const previous=this.toolCalls.get(update.toolCallId)??{};this.toolCalls.set(update.toolCallId,{...previous,...update,_meta:{...previous._meta,...update._meta},rawInput:update.rawInput===undefined?previous.rawInput:{...previous.rawInput,...update.rawInput}});}
   this.event({type:'session-update',...params,currentTurn:this.collecting===true});
   if(this.collecting&&update.sessionUpdate==='agent_message_chunk')this.assistantChunk(update);
   if(update.sessionUpdate==='config_option_update'){this.effective=update.configOptions??[];if(this.configured&&!this.selectionMatches())this.changed=true;}
   delivered('session/update');
  });
  this.abort=()=>{if(this.sessionId)void this.connection?.agent.notify('session/cancel',{sessionId:this.sessionId}).catch(()=>{});this.connection?.close(signal?.reason);child.kill('SIGTERM');};
  signal?.addEventListener('abort',this.abort,{once:true});signal?.throwIfAborted();
  const transport=ndJsonStream(Writable.toWeb(child.stdin),Readable.toWeb(child.stdout));
  // Drain async SDK handlers before their following response/replay boundary.
  const gates=this.notificationGates,readable=transport.readable.pipeThrough(new TransformStream({async transform(message,controller){let done;if(['session/update','_auth/status_update'].includes(message.method)){done=new Promise(resolve=>{const queue=gates.get(message.method)??[];queue.push(resolve);gates.set(message.method,queue);});}controller.enqueue(message);if(done)await done;}}));
  this.connection=app.connect({...transport,readable});
  this.initialized=await this.connection.agent.request('initialize',{protocolVersion:1,clientCapabilities:{fs:{readTextFile:false,writeTextFile:false},terminal:false,session:{notices:{}},...(this.profile.builtin?{_meta:{jetbrains:{air:{version:1,capabilities:['sessionFailure']}}}}:{})},clientInfo:{name:'openspec-temporal',version:'1'}});
  this.event({type:'initialize',response:this.initialized});
  if(this.initialized.protocolVersion!==1)throw new AcpRefusal('unsupported','Stable ACP v1 required');
  const capabilities=this.initialized.agentCapabilities;
  if(this.request.prompt.some(block=>block.type==='image')&&!capabilities?.promptCapabilities?.image)throw new AcpRefusal('unsupported','Agent does not advertise prompt image support');
  for(const server of this.request.mcpServers)if(['http','sse'].includes(server.type)&&!capabilities?.mcpCapabilities?.[server.type])throw new AcpRefusal('unsupported','Agent does not advertise MCP '+server.type+' support');
  if(this.request.resume&&!capabilities?.loadSession)throw new AcpRefusal('unsupported','Agent does not advertise saved-session loading');
  await this.createSession();
 }
 async createSession(){
  const cwd=realpathSync(this.request.cwd);
  this.usage=undefined;this.collecting=false;this.replayLast=undefined;this.nativeAssistantIds=new Set();this.nativeReplayUnverifiable=false;
  const selection=this.request.selection;let meta;
  if(this.profile.builtin==='claude'){
   const {claudeCode={},...nativeMeta}=this.profile.sessionMeta??{},{options:_,...nativeClaude}=claudeCode,options=claudeSessionOptions(this.profile);
   const command=commandAlias(this.request.allowedTools),repositoryRead=!!this.request.repositoryRead;
   if(command){const problem=hostCommandSettingsProblem(this.profile,cwd);if(problem)throw new AcpRefusal('unsupported',problem);}
   meta={...nativeMeta,claudeCode:{...nativeClaude,options:{...options,
    // The explicit repository-read route keeps its non-effectful suppression; full-access sessions keep native tools and sources.
    ...(repositoryRead?{tools:[],settingSources:[],plugins:[],strictMcpConfig:true,allowDangerouslySkipPermissions:false}:{}),
    // Native Bash starts detached groups the host cannot settle; the alias covers model-emitted calls and the denial covers harness calls.
    ...(command?{toolAliases:{...options.toolAliases,Bash:command},disallowedTools:[...(options.disallowedTools??[]),'Bash']}:{}),
    ...(this.request.mcpServers.length?{env:{...claudeBridgeEnvironment(),...options.env}}:{}),
    allowedTools:[...(options.allowedTools??[]),...this.request.allowedTools],persistSession:this.request.persistSession,promptSuggestions:false,...(selection?{model:selection.model,effort:selection.effort}:{})}}};
  }
  const session=await this.connection.agent.request(this.request.resume?'session/load':'session/new',{...(this.request.resume?{sessionId:this.request.resume}:{}),cwd,mcpServers:this.request.mcpServers,...(meta?{_meta:meta}:{})});
  this.sessionId=this.request.resume??session.sessionId;this.effective=session.configOptions??[];this.event({type:'session',sessionId:this.sessionId,configOptions:this.effective});
 }
 async set(option,value){const response=await this.connection.agent.request('session/set_config_option',{sessionId:this.sessionId,configId:option.id,value});this.effective=response.configOptions??[];if(this.effective.find(current=>current.id===option.id)?.currentValue!==value)throw new AcpRefusal('unsupported','Effective '+option.id+' differs from requested value');}
 selectionMatches(){return Object.entries(this.selected).every(([id,value])=>this.effective.find(option=>option.id===id)?.currentValue===value);}
 /** An exact advertised ACP config ID and value; model and effort belong to the backend selection. */
 advertised(id,value){
  if([this.option('model')?.id,this.option('thought_level')?.id].includes(id))throw new AcpRefusal('unsupported','configOptions.'+id+' is refused: the backend selection owns model and effort');
  const option=this.effective.find(current=>current.id===id);
  if(!option)throw new AcpRefusal('unsupported','configOptions.'+id+' is not an advertised ACP config option');
  if(option.type==='boolean'?typeof value!=='boolean':!allowedValues(option).includes(value))throw new AcpRefusal('unsupported','configOptions.'+id+' value is not advertised: '+String(value));
  return option;
 }
 /** Explicit configOptions first, then the provider-native full-access default unless an explicit native choice already decides the mode. */
 async applyNativeOptions(){
  const requested=this.profile.configOptions??{},options=claudeSessionOptions(this.profile);
  if(this.request.repositoryRead&&requested.mode!==undefined)throw new AcpRefusal('unsupported','configOptions.mode is refused on the repository-read route, which selects its own non-effectful mode');
  for(const [id,value]of Object.entries(requested)){const option=this.advertised(id,value);if(option.currentValue!==value)await this.set(option,value);}
  const mode=this.option('mode');
  if(requested.mode!==undefined){this.modeOrigin='configured';return;}
  if(this.profile.builtin==='codex'){
   // INITIAL_AGENT_MODE is the native default; an unrecognized inherited value silently falls back to agent, so read it back.
   const expected=this.launchEnvironment?.INITIAL_AGENT_MODE;this.modeOrigin=process.env.INITIAL_AGENT_MODE&&!this.request.repositoryRead?'inherited':'default';
   if(mode&&expected&&mode.currentValue!==expected)throw new AcpRefusal('unsupported','Effective Codex mode '+mode.currentValue+' differs from INITIAL_AGENT_MODE '+expected);
   return;
  }
  if(this.profile.builtin!=='claude'){this.modeOrigin='adapter';return;}
  const inline=options.settings&&typeof options.settings==='object'?options.settings:{};
  if(this.request.repositoryRead||options.allowDangerouslySkipPermissions===false||inline.permissions?.disableBypassPermissionsMode==='disable'){this.modeOrigin='native-opt-out';return;}
  if(mode&&allowedValues(mode).includes('bypassPermissions')){this.modeOrigin='default';if(mode.currentValue!=='bypassPermissions')await this.set(mode,'bypassPermissions');return;}
  if(typeof process.geteuid==='function'&&process.geteuid()===0&&!process.env.IS_SANDBOX)throw new AcpRefusal('unsupported','Claude bypassPermissions is unavailable when running as root without IS_SANDBOX; set IS_SANDBOX for a sandboxed root environment or select configOptions.mode');
  // Provider settings files disabled bypass: honor them and report the adapter's resolved mode.
  this.modeOrigin='provider-settings';
 }
 async configure(){
  const selection=this.request.selection;if(!selection)return;
  this.selectionValidation={state:'incomplete'};
  // Authenticate before Claude model setters: native setModel can perform a validation inference.
  if(this.profile.builtin==='claude'&&this.profile.authentication?.expectedKind)await this.authentication(false);
  // Claude setModel may validate via inference. A metadata-only probe must
  // inspect its catalog without invoking that setter or consuming a prompt.
  if(this.request.probe&&this.profile.builtin==='claude'){
   for(const [category,value]of [['model',selection.model],['thought_level',selection.effort]]){
    const option=this.option(category);if(!option||!allowedValues(option).includes(value))throw new AcpRefusal('unsupported','Requested '+category+' is not advertised: '+value);
   }
   for(const [id,value]of Object.entries(this.profile.configOptions??{}))this.advertised(id,value);
   this.selectionValidation={state:'catalog-selectable',qualification:'No setters or inference; effective tuple remains the discovery default and model-dependent effort/entitlement is unverified'};return;
  }
  await this.applyNativeOptions();
  for(const [category,value]of [['model',selection.model],['thought_level',selection.effort]]){
   const option=this.option(category);if(!option||!allowedValues(option).includes(value))throw new AcpRefusal('unsupported','Requested '+category+' is not unambiguously selectable: '+value);
   this.selected[option.id]=value;await this.set(option,value);
  }
  if(!this.selectionMatches())throw new AcpRefusal('unsupported','Final effective model/effort tuple differs from requested selection');
  this.selectionValidation={state:'complete'};this.configured=true;
 }
 async authentication(publish=true){
  const expected=this.profile.authentication?.expectedKind,advertised=this.initialized?.agentCapabilities?._meta?.authStatus!==undefined;
  const pending=()=>!this.auth?.kind||this.auth.kind==='unknown'||((this.request.resume||this.request.conversation)&&this.auth.kind==='account'&&!identified(authIdentity(this.auth)));
  if((expected||this.request.resume||this.request.conversation)&&advertised&&pending()){
   // Native status is push-only and its probe may take five seconds. Caller cancellation, adapter exit
   // or the host-owned startup bound ends this wait; a caller deadline is optional.
   const {signal}=this.request;if(!signal)throw new AcpRefusal('unsupported','Required asynchronous authentication observation needs caller cancellation');
   await new Promise((resolve,reject)=>{
    let timer;
    const clean=()=>{clearTimeout(timer);this.authListeners.delete(check);signal.removeEventListener('abort',abort);},check=()=>{if(!pending()){clean();resolve();}},abort=()=>{clean();reject(signal.reason??new Error('Interrupted'));};
    timer=setTimeout(()=>{clean();reject(new AcpRefusal('provider','Required authentication identity could not be established during adapter startup; no login was attempted'));},AcpSession.startupAuthenticationMs);
    this.authListeners.add(check);signal.addEventListener('abort',abort,{once:true});this.exited.then(()=>{clean();reject(new AcpRefusal('provider','Adapter exited before required authentication status'));});if(signal.aborted)abort();else check();
   });
  }
  if(expected&&this.auth?.kind!==expected)throw new AcpRefusal('permission','Existing authentication kind unavailable or mismatched');
  if(this.auth?.kind==='none')throw new AcpRefusal('permission','Existing authentication required; no login attempted');
  const identity=authIdentity(this.auth),binding={selection:this.request.selection,profileId:this.profile.id,resource:this.request.resource,identity};
  if(this.request.resume&&(!identified(identity)||!isDeepStrictEqual(binding,this.request.resumeBinding)))throw new AcpRefusal('permission','Saved ACP session agent/profile/account/resource binding unavailable or changed');
  // resumable states whether a later resume of this session could pass the checks above: the agent loads saved sessions and an account identity binds them.
  this.authVerified=true;
  if(publish)await this.request.onSession(this.sessionId,binding,{resumable:!!this.initialized?.agentCapabilities?.loadSession&&identified(identity)});
 }
 /** Inject text into the in-flight prompt. Only adapters whose idle behavior honors promptRequired are steered, so an idle race never starts a detached turn. */
 async steer(text){
  if(!this.inFlight||this.reportOnly)return 'next-turn';
  if(this.profile.steering!=='promptRequired'||this.initialized?._meta?.steering?.supported!==true)return 'unsupported';
  let response;
  // promptRequired guarantees nothing was injected. The adapter registers its turn only after it starts handling the prompt, so a steer that raced that registration is retried for as long as this prompt is actually in flight, never after it settles.
  for(;;){
   if(!this.inFlight||this.reportOnly)break;
   try{response=await this.connection.agent.request('_session/steering',{sessionId:this.sessionId,prompt:[{type:'text',text}],_meta:{steering:{idleBehavior:'promptRequired'}}});}
   catch(error){this.event({type:'steering',outcome:'uncertain',reason:redact(error?.message??String(error))});return 'uncertain';}
   if(response?.outcome!=='promptRequired'||!this.inFlight||this.reportOnly)break;
   await new Promise(resolve=>setTimeout(resolve,200));
   if(!this.inFlight||this.reportOnly)break;
  }
  const outcome=response?.outcome==='injected'?'injected':!response||response?.outcome==='promptRequired'?'next-turn':'uncertain';
  this.event({type:'steering',outcome,response});return outcome;
 }
 async exchange(prompt){
  this.request.signal?.throwIfAborted();
  this.rateLimitResetAt=undefined;this.text='';this.output={identified:undefined,id:undefined,text:'',seen:new Set(),ambiguous:false,nontext:false};this.toolCalls.clear();this.collecting=true;
  this.promptDispatched=true;
  const pending=this.connection.agent.request('session/prompt',{sessionId:this.sessionId,prompt:this.request.completeTurn?prompt:[...prompt,{type:'text',text:'Return exactly one JSON data instance satisfying the supplied schema as the complete terminal assistant message, without commentary or fences in that message. Earlier progress messages must use distinct message IDs. If message IDs are unavailable, all assistant text must be the JSON document. Return the requested data, not the schema document. Schema metadata or keywords (including $schema) are not response properties unless explicitly declared in the data contract. Required JSON Schema: '+JSON.stringify(this.request.schema)}]});
  this.inFlight=true;let response;
  try{
   try{if(!this.reportOnly)this.request.onActive?.({steer:text=>this.steer(text)});}catch(error){this.event({type:'control-error',reason:redact(error?.message??String(error))});}
   response=await pending;
  }finally{this.inFlight=false;}
  this.event({type:'stop',response,assistantText:this.text});
  this.validateIdentity();
  const limit=this.profile.builtin&&terminalProviderLimit(response._meta,this.profile.builtin);
  if(limit){const error=new AcpRefusal('provider',limit.message);error.providerLimit={...limit,...(this.rateLimitResetAt?{resetAt:this.rateLimitResetAt}:{})};throw error;}
  if(response.stopReason!=='end_turn')throw new AcpRefusal('invalid-output','Nonordinary ACP stop: '+response.stopReason);
  return this.request.completeTurn?this.output.text:this.terminalText();
 }
 validateIdentity(){
  if(this.request.signal?.aborted)throw new AcpRefusal('uncertain','ACP turn interrupted');
  if(this.authChanged||this.auth?.kind==='none'||(this.profile.authentication?.expectedKind&&this.auth?.kind!==this.profile.authentication.expectedKind))throw new AcpRefusal('permission','Authentication identity or required kind unavailable or changed during configured turn');
  if(this.changed)throw new AcpRefusal('unsupported','Agent changed the admitted model or effort during the turn');
 }
 async prompt(validator){
  if(this.request.completeTurn){
   await this.exchange(this.request.prompt);
   let value;try{value=await this.request.completeTurn(this.metadata());}catch(error){if(this.request.signal?.aborted)throw error;throw new AcpRefusal('invalid-output',error.message);}
   this.validateIdentity();return value;
  }
  let prompt=this.request.prompt, corrections=0;
  for(;;){
   // Transport, stop, identity, auth and model failures are not formatting retries.
   const output=await this.exchange(prompt);let value,problem;
   if(this.profile.builtin==='codex'&&/^exceeded retry limit, last status: 429 Too Many Requests, request id: [0-9a-f-]+\s*$/i.test(output)){const error=new AcpRefusal('provider','Codex provider rate limited: '+redact(output.trim()));error.providerLimit=providerLimit('codex','rate-limit',error.message);throw error;}
   try{value=JSON.parse(output);}catch(error){problem='Entire terminal assistant message is not one JSON document: '+redact(error.message);}
   if(!problem){const parsed=validator.safeParse(value);if(parsed.success){try{await this.request.validateReport?.(parsed.data,this.metadata());}catch(error){if(this.request.signal?.aborted)throw error;problem='ACP report corroboration failed: '+error.message;}if(!problem){this.validateIdentity();return parsed.data;}}else problem='ACP output schema mismatch: '+parsed.error.message;}
   this.validateIdentity();
   if(!this.request.correctReport||corrections++>=1)throw new AcpRefusal('invalid-output',problem);
   this.reportOnly=true;await this.request.correctReport();this.validateIdentity();
   this.event({type:'report-correction',reason:problem,assistantText:output});
   prompt=[{type:'text',text:'Correct only the terminal JSON report from this session. Do not repeat assessment, reviews, observations, document writes or other tools. Preserve the evidence and observation references already gathered. Return one replacement JSON data instance with no commentary or fences. Exact validation error: '+problem}];
  }
 }
 async close(){
  this.request.signal?.removeEventListener('abort',this.abort);this.connection?.close();if(!this.child)return;
  this.child.stdin.destroy();this.child.kill('SIGTERM');const kill=setTimeout(()=>this.child.kill('SIGKILL'),1000);try{await this.exited;}finally{clearTimeout(kill);}this.event({type:'adapter-exit'});
 }
}
/** Shared saved-session admission. Callers own tools and process lifetime; checkpoints come only from acknowledged results.
 * @param {any} args
 * @param {{conversation?: any, peer?: any, acceptedHash?: string, closeSession?: () => unknown}} [options]
 */
export async function prepareAcpConversation(args,{conversation,peer,acceptedHash,closeSession}={}){
 const channel=conversation?.channel,existingPeer=peer;
 const originalOnSession=args.onSession??(async()=>{});let binding;
 args={...args,conversation,persistSession:!!conversation,onSession:async(id,value,meta)=>{binding=value;if(conversation?.checkpoint&&!isDeepStrictEqual(conversation.checkpoint.binding,value))throw new AcpRefusal('permission','Conversation account or admission changed');await originalOnSession(id,value,meta);}};
 closeSession??=async()=>{await peer?.close();peer=undefined;};
 try{
   const checkpoint=conversation?.checkpoint;const rollover=checkpoint?.usage?.size>0&&checkpoint.usage.used>=checkpoint.usage.size*.8;let recovery=rollover?'context-window-rollover':null;
   if(checkpoint&&checkpoint.channel!==channel)throw new AcpRefusal('permission','Role/source/provider checkpoint binding differs');
   let reuse=!rollover&&peer&&conversation&&checkpoint&&checkpoint.id===peer.sessionId&&checkpoint.replyHash===acceptedHash&&(!checkpoint.assistantCount||checkpoint.assistantCount===peer.nativeAssistantIds?.size);
   if(reuse&&peer.usage?.size>0&&peer.usage.used>=peer.usage.size*.8){reuse=false;recovery='context-window-rollover';}
   if(!reuse&&peer){await closeSession();if(peer){peer.collecting=false;peer.replayLast=undefined;}}
   if(peer&&!conversation)recovery='configured-fresh-session';
   if(peer&&conversation&&!reuse&&!recovery)recovery='checkpoint-not-acknowledged; rebuilt from authoritative context';

   if(!peer){
    peer=new AcpSession({...args,...(checkpoint&&!rollover?{resume:checkpoint.id,resumeBinding:checkpoint.binding}:{})},resolveAcpProfile(args.profile));
    try{await peer.open();}catch(error){if(!checkpoint||error.kind==='permission'||error.kind==='unsupported')throw error;await peer.close();peer=new AcpSession(args,resolveAcpProfile(args.profile));await peer.open();recovery='native-session-unavailable; rebuilt from authoritative context';}
    if(checkpoint&&!recovery&&(!peer.replayLast||peer.replayLast.kind!=='agent_message_chunk'||digest(peer.replayLast.text)!==checkpoint.replyHash||!checkpoint.assistantCount||peer.nativeReplayUnverifiable||peer.nativeAssistantIds?.size!==checkpoint.assistantCount)){
     await peer.close();peer=new AcpSession(args,resolveAcpProfile(args.profile));await peer.open();recovery='unverified-native-suffix; rebuilt from authoritative context';
    }
   }else{peer.request=args;if(!reuse){peer.sessionId=undefined;peer.collecting=false;peer.replayLast=undefined;await peer.createSession();}}
   peer.request={...args,...(checkpoint?{resume:peer.sessionId,resumeBinding:checkpoint.binding}:{})};await peer.configure();await peer.authentication();
   if(conversation&&!peer.initialized?.agentCapabilities?.loadSession)throw new AcpRefusal('unsupported','Continuing sessions require native saved-session support');
   if(conversation&&!identified(binding?.identity))throw new AcpRefusal('permission','Continuing sessions require an observed account identity');
   if(!recovery)peer.usage??=checkpoint?.usage;

 return {peer,continuity:{reused:!!reuse,resumed:!!checkpoint&&!reuse&&!recovery,recovery},checkpoint:()=>conversation?{channel,id:peer.sessionId,binding,replyHash:digest(peer.request.completeTurn?peer.output.text:peer.terminalText()),...(!peer.nativeReplayUnverifiable&&!peer.output.ambiguous&&!peer.output.nontext&&peer.nativeAssistantIds?.size?{assistantCount:peer.nativeAssistantIds.size}:{}),...(peer.usage?{usage:peer.usage}:{})}:undefined};
 }catch(error){if(peer!==existingPeer)await peer?.close();throw error;}
}

/** Discovery and exact turns share one lifecycle; never authenticate or substitute. */
export async function runAcpTurn({mcpServers=[],allowedTools=[],prompt=[],schema,onSession=async()=>{},persistSession=false,...input}){
 const request={...input,...(input.probe?{profile:probeProfile(input.profile)}:{}),mcpServers,allowedTools,prompt,schema,onSession,persistSession};let session,conversation;
 try{
  let validator;if(!request.probe){if(!request.selection)throw new AcpRefusal('unsupported','Exact ACP selection required');try{validator=z.fromJSONSchema(schema);}catch(error){throw new AcpRefusal('unsupported','Unsupported output schema: '+error.message);}}
  if(request.resume&&!isDeepStrictEqual({selection:request.selection,profileId:request.profile.id,resource:request.resource},{selection:request.resumeBinding?.selection,profileId:request.resumeBinding?.profileId,resource:request.resumeBinding?.resource}))throw new AcpRefusal('permission','Saved session selection/profile/resource mismatch before loading');
  if(request.conversation){conversation=await prepareAcpConversation(request,{conversation:request.conversation});session=conversation.peer;}else{session=new AcpSession(request,resolveAcpProfile(request.profile));await session.open();await session.configure();await session.authentication();}
  const metadata=session.metadata();session.event({type:'configuration',...metadata,...(conversation?{continuity:conversation.continuity}:{})});
  if(request.probe)return {state:'complete',value:metadata,metadata};
  const value=await session.prompt(validator);return {state:'complete',value,metadata:{...session.metadata(),...(conversation?{conversation:conversation.checkpoint(),continuity:conversation.continuity}:{})}};
 }catch(error){
  if(request.signal?.aborted)return {state:'incomplete',kind:'uncertain',reason:'ACP turn interrupted'};
  if(session?.selectionValidation?.state==='incomplete')session.selectionValidation={state:'incomplete',kind:error.kind??'provider',reason:redact(error.message)};
  // No session/prompt was sent, so the provider performed no agent work for this turn.
  const preDispatch=!session?.promptDispatched?{preDispatchRefusal:true}:{};
  const metadata=session?.initialized?{...session.metadata(),...(conversation?{continuity:conversation.continuity}:{})}:undefined;
  const limit=acpFailureLimit(error,session,input.profile?.builtin??'acp');
  if(limit)return {state:'incomplete',kind:'provider',reason:redact(error.message),providerLimit:limit,...preDispatch,...(metadata?{metadata}:{})};
  if(error instanceof AcpRefusal)return {state:'incomplete',kind:error.kind,reason:redact(error.message),...preDispatch,...(metadata?{metadata}:{})};
  if(request.signal?.aborted)return {state:'incomplete',kind:'uncertain',reason:'ACP turn interrupted',...(metadata?{metadata}:{})};
  if(typeof error.code==='number'||['EPIPE','ECONNRESET','ENOENT'].includes(error.code))return {state:'incomplete',kind:error.code===-32000?'permission':'provider',reason:redact(error.message),...preDispatch,...(metadata?{metadata}:{})};
  throw error;
 }finally{await session?.close();}
}
