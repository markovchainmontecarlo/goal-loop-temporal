/** Host-owned processes: one detached group per command, complete stream files, bounded redacted previews and whole-group settlement. */
import {spawn} from 'node:child_process';
import {createWriteStream,appendFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {StringDecoder} from 'node:string_decoder';
import {z} from 'zod';
import {redact,redactionForms} from './authoring-sources.mjs';
import {pathToFileURL} from 'node:url';
import {acpProcessEnvironment,claudeAdapterSdk,claudeSessionOptions,bashDisallowed} from './agent-acp.mjs';
/** Inline budgets are internal: 8 KiB of preview per stream (4 KiB head + 4 KiB tail when truncated) and 32 KiB per serialized tool reply. */
export const streamPreviewBytes=8192,toolReplyBytes=32768;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const separator='\n…\n';
/** UTF-8 byte-bounded prefix/suffix aligned to code points. */
export function headBytes(text,limit){const bytes=Buffer.from(text);if(bytes.length<=limit)return text;let end=limit;while(end>0&&(bytes[end]&0xc0)===0x80)end--;return bytes.subarray(0,end).toString();}
export function tailBytes(text,limit){const bytes=Buffer.from(text);if(bytes.length<=limit)return text;let start=bytes.length-limit;while(start<bytes.length&&(bytes[start]&0xc0)===0x80)start++;return bytes.subarray(start).toString();}
/** Fixed head/tail selection within one preview budget. */
export function previewText(text,limit=streamPreviewBytes){if(Buffer.byteLength(text)<=limit)return text;const half=Math.floor((limit-Buffer.byteLength(separator))/2);return headBytes(text,half)+separator+tailBytes(text,half);}
/** Redact a text stream incrementally, holding back a possible secret prefix until the next chunk resolves it.
 * @param {(text:string)=>void} write */
export function redactingStream(write){
 const secrets=redactionForms(),keep=Math.max(1,...secrets.map(value=>value.length));let pending='';
 return {
  push(chunk){pending+=chunk;let cut=Math.max(0,pending.length-keep+1);for(const secret of secrets){const at=pending.lastIndexOf(secret,cut);if(at>=0&&at<cut&&at+secret.length>cut)cut=at;}const ready=pending.slice(0,cut);pending=pending.slice(cut);if(ready)write(redact(ready));},
  end(){if(pending)write(redact(pending));pending='';}
 };
}
/** Bounded preview accumulated as redacted text arrives; memory stays within the budget plus one chunk. */
function boundedPreview(limit=streamPreviewBytes){
 const half=Math.floor((limit-Buffer.byteLength(separator))/2);let whole='',head,tail='',truncated=false;
 return {
  add(text){if(!truncated){whole+=text;if(Buffer.byteLength(whole)<=limit)return;truncated=true;head=headBytes(whole,half);tail=tailBytes(whole,half);whole='';return;}tail=tailBytes(tail+text,half);},
  get text(){return truncated?head+separator+tail:whole;},
  get truncated(){return truncated;}
 };
}
const groupAlive=pid=>{try{process.kill(-pid,0);return true;}catch(error){if(error.code==='ESRCH')return false;if(error.code==='EPERM')return true;throw error;}};
/** Signal a whole group; returns false when it is gone or refused (onRefused observes EPERM). */
export function signalGroup(pid,kind,onRefused){try{process.kill(-pid,kind);return true;}catch(error){if(error.code==='EPERM'){onRefused?.(error);return false;}if(error.code==='ESRCH')return false;throw error;}}
/** SIGTERM, bounded grace, SIGKILL; throws when the group still exists.
 * @param {number|undefined} pid @param {{graceMs?:number,onRefused?:(error:any)=>void}} [options] */
export async function settleGroup(pid,{graceMs=3000,onRefused}={}){
 if(!pid||!groupAlive(pid))return;
 signalGroup(pid,'SIGTERM',onRefused);
 for(let waited=0;waited<graceMs&&groupAlive(pid);waited+=20)await sleep(20);
 if(groupAlive(pid)){signalGroup(pid,'SIGKILL',onRefused);for(let n=0;n<100&&groupAlive(pid);n++)await sleep(20);if(groupAlive(pid))throw Error('Owned process group settlement uncertain');}
}
// Live command groups of this process. Owner loss can end this process before asynchronous settlement runs, so the
// surviving owner (native-lock before releasing its writer locks, or the parent of an unlocked provider child) supplies a
// ledger of started/settled groups (PIPELINE_OWNED_GROUPS) and settles the open ones afterwards.
const live=new Set(),ledger=process.env.PIPELINE_OWNED_GROUPS;
const record=(pid,state)=>{if(ledger)try{appendFileSync(ledger,JSON.stringify({pid,state})+'\n',{mode:0o600});}catch{}};
export function killOwnedGroups(){for(const pid of live)signalGroup(pid,'SIGKILL');}
/** Register an owned group (command or long-lived preview) for owner-loss settlement. */
export function trackGroup(pid){if(!pid)return ()=>{};live.add(pid);record(pid,'started');return ()=>{if(live.delete(pid))record(pid,'settled');};}
/** Parent-owner settlement of groups a lost child started but did not settle. */
export async function settleRecordedGroups(path){
 let rows;try{rows=readFileSync(path,'utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line));}catch{return;}
 const open=new Set();for(const row of rows){if(row.state==='started')open.add(row.pid);else open.delete(row.pid);}
 for(const pid of open)await settleGroup(pid,{graceMs:2000});
}
process.once('exit',killOwnedGroups);

/**
 * One parameterized runner for Goal commands, capability run() and candidate commands.
 * Each process runs in its own group. Timeout or signal abort settles the whole group, and an ordinary exit also settles
 * descendants that remain in the group, so output-holding children cannot keep the call open. Complete raw streams stay in
 * process-N.stdout/stderr; returned stdout/stderr are bounded redacted previews with byte counts and truncation flags.
 * Interruption marks the result uncertain.
 */
// Process-wide numbering: a turn's command and capability runners share one evidence directory.
let count=0;
export function processRunner(directory,signal){
 return (executable,args,{cwd,timeoutMs,input,env}={})=>new Promise((resolve,reject)=>{
  if(signal.aborted)return reject(signal.reason);
  const id='process-'+(++count),output={stdout:join(directory,id+'.stdout'),stderr:join(directory,id+'.stderr')},bytes={stdout:0,stderr:0},previews={},files={};
  const child=spawn(executable,args,{cwd,...(env?{env}:{}),detached:true,stdio:[input===undefined?'ignore':'pipe','pipe','pipe']});
  let interrupted=false,failure,settling,timer;const release=trackGroup(child.pid);
  for(const name of ['stdout','stderr']){
   const preview=previews[name]=boundedPreview(),redacting=redactingStream(text=>preview.add(text)),file=files[name]=createWriteStream(output[name],{mode:0o600}),decoder=new StringDecoder('utf8');
   child[name].on('data',chunk=>{bytes[name]+=chunk.length;file.write(chunk);redacting.push(decoder.write(chunk));});child[name].once('close',()=>{redacting.push(decoder.end());redacting.end();file.end();});
  }
  if(input!==undefined){child.stdin.on('error',()=>{});child.stdin.end(input);}
  const settle=()=>settling??=settleGroup(child.pid,{graceMs:2000}).catch(error=>{failure??=error;}).then(async()=>{
   // Pipes drain after the group is gone. A descendant that left the group cannot hold this call open; its uncertainty is reported.
   for(let waited=0;waited<2000&&!(child.stdout.closed&&child.stderr.closed);waited+=20)await sleep(20);
   for(const name of ['stdout','stderr'])if(!child[name].closed){interrupted=true;child[name].destroy();}
  });
  const stop=()=>{interrupted=true;void settle();};
  signal.addEventListener('abort',stop,{once:true});if(timeoutMs)timer=setTimeout(stop,timeoutMs);
  child.once('error',error=>{failure=error;});
  child.once('exit',()=>{void settle();});
  child.once('close',async(code,termination)=>{
   signal.removeEventListener('abort',stop);clearTimeout(timer);await settle();release();
   await Promise.all(Object.values(files).map(file=>new Promise(done=>file.writableFinished?done():file.once('finish',done))));
   if(failure&&!interrupted)return reject(failure);
   resolve({code,signal:termination,stdout:previews.stdout.text,stderr:previews.stderr.text,uncertain:interrupted,output,bytes,truncated:{stdout:previews.stdout.truncated,stderr:previews.stderr.truncated}});
  });
 });
}

const isProcessResult=value=>value&&typeof value==='object'&&typeof value.stdout==='string'&&typeof value.stderr==='string'&&value.output&&typeof value.output==='object';
/** Bounded serialized tool text. Small payloads are unchanged. Process previews shrink first, keeping exit/uncertainty/paths;
 * otherwise a compact envelope names the retained redacted record (path, byte offset and length) instead of clipping JSON. */
export function boundedToolText(payload,{reference,limit=toolReplyBytes}={}){
 const text=redact(JSON.stringify(payload));if(Buffer.byteLength(text)<=limit)return text;
 const value=payload?.value;
 if(isProcessResult(value))for(const budget of [4096,2048,1024,512,256,0]){
  const shrunk={...payload,value:{...value,stdout:previewText(value.stdout,budget),stderr:previewText(value.stderr,budget),truncated:{stdout:value.truncated?.stdout||Buffer.byteLength(value.stdout)>budget,stderr:value.truncated?.stderr||Buffer.byteLength(value.stderr)>budget}}};
  const candidate=redact(JSON.stringify(shrunk));if(Buffer.byteLength(candidate)<=limit)return candidate;
 }
 const status=isProcessResult(value)?{code:value.code,signal:value.signal,uncertain:value.uncertain,output:value.output,bytes:value.bytes}:value&&typeof value==='object'&&!Array.isArray(value)&&typeof value.uncertain==='boolean'?{uncertain:value.uncertain}:{};
 const envelope={...(payload?.observationId?{observationId:payload.observationId}:{}),truncated:true,inlineBytes:Buffer.byteLength(text),...(payload?.error!==undefined?{failed:true}:{}),...status,...(reference?{retained:reference}:{}),
  note:'Result exceeded the inline reply budget. The complete redacted result is retained'+(reference?' at retained.path; read retained.offset for retained.length bytes in portions (read_workspace offset/limit or native file tools)':'')+'. Truncation is not success or failure of the operation.'};
 const compact=JSON.stringify(envelope);if(Buffer.byteLength(compact)<=limit)return compact;
 return JSON.stringify({...(payload?.observationId?{observationId:payload.observationId}:{}),truncated:true,...(reference?{retained:{path:headBytes(String(reference.path),2048),offset:reference.offset,length:reference.length}}:{}),...('code' in status?{code:status.code,signal:status.signal,uncertain:status.uncertain}:{})});
}

/** Claude's native Bash starts detached groups the host cannot settle, so Bash is aliased to this host owner. Commands run through the
 * shared process runner and settle their whole group before returning. The environment is the launcher environment, then session env,
 * then settings-file env resolved with the adapter's SDK merge engine. Claude merges its sandbox with permission rules and project-settings
 * trust in the CLI; the host cannot reproduce that merge, so an enabled settings-file sandbox is refused rather than approximated.
 * When the caller's native sessionMeta disallowedTools removes Bash, the session has no command: this returns undefined and no alias
 * is sent, so the native setting decides. Bash(...) permission-rule patterns stay provider-owned. */
export async function createHostCommand({profile,cwd,directory},signal){
 const options=claudeSessionOptions(profile);
 if(bashDisallowed(profile))return undefined;
 const lifetime=new AbortController();signal=AbortSignal.any([signal,lifetime.signal]);
 const {resolveSettings}=await import(pathToFileURL(claudeAdapterSdk()).href);
 const settings=(await resolveSettings({cwd,...(options.settingSources?{settingSources:options.settingSources}:{})})).effective??{};
 if(settings.sandbox?.enabled===true)throw Object.assign(new Error('Claude settings enable sandbox, but the host command that replaces Bash cannot reproduce Claude\'s sandbox merge with permission rules and project-settings trust; disable settings sandbox for this session, or or remove commands by adding Bash to sessionMeta.claudeCode.options.disallowedTools'),{kind:'unsupported'});
 const run=processRunner(directory,signal),env={...acpProcessEnvironment(profile),...options.env,...settings.env};
 return {stop:()=>lifetime.abort(new Error('Agent finished; settle outstanding host command before reassessment')),close:async()=>{},tool:{description:'Run a foreground command in the working directory. Background tasks are unavailable; the host settles the whole command process group before returning, and large output returns bounded previews with complete retained stream paths.',
  input:z.object({command:z.string().min(1),description:z.string().optional(),timeout:z.number().int().positive().max(2147483647).optional(),run_in_background:z.boolean().optional()}),
  run:async({command,timeout,run_in_background})=>{
   if(run_in_background)return {state:'refused',kind:'unsupported',reason:'Background tasks are not admitted; the host must settle each command before returning',uncertain:false};
   return run(process.env.SHELL||'/bin/sh',['-c',command],{cwd,env,timeoutMs:timeout});
  }}};
}
/** The bridge definition every route uses for the host command: refused calls are tool errors, results are bounded. */
export const hostCommandDefinition=command=>({description:command.tool.description,schema:command.tool.input,handler:async args=>{const value=await command.tool.run(args);return {...(value.state==='refused'?{isError:true}:{}),content:[{type:'text',text:boundedToolText({value})}]};}});
