import {spawn} from 'node:child_process';
import {appendFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {redactingStream,settleGroup,settleRecordedGroups} from './host-process.mjs';
/** Internal process seam. Never configurable through public Workflow or host inputs. onStdoutLine receives each complete stdout line; without it stdout is discarded. */
export async function executeProviderChild(requestPath:string,{signal,executable=process.execPath,parentLifetime=false,args=[fileURLToPath(new URL('./authoring-provider.mjs',import.meta.url)),requestPath],onStdoutLine,onInput}:{signal:AbortSignal;executable?:string;args?:string[];parentLifetime?:boolean;onStdoutLine?:(line:string)=>void;onInput?:(send:(line:string)=>void)=>void}):Promise<{code:number|null;signal:NodeJS.Signals|null}> {
 return await new Promise((resolveResult,reject)=>{
  if(signal.aborted){reject(signal.reason);return;}
  // Host command/preview groups started by the child live outside its group; it records them so this owner settles them after loss.
  const groups=join(dirname(requestPath),'owned-process-groups.jsonl');
  const child=spawn(executable,args,{stdio:[parentLifetime?'pipe':'ignore',onStdoutLine?'pipe':'ignore','pipe'],detached:true,env:{...process.env,PIPELINE_PARENT_LIFETIME:parentLifetime?'stdin':'',PIPELINE_OWNED_GROUPS:groups}});let error:unknown;
  if(onStdoutLine){let buffered='';child.stdout!.setEncoding('utf8');child.stdout!.on('data',chunk=>{buffered+=chunk;let newline;while((newline=buffered.indexOf('\n'))>=0){const line=buffered.slice(0,newline);buffered=buffered.slice(newline+1);try{onStdoutLine(line);}catch{}}});child.stdout!.once('end',()=>{if(buffered)try{onStdoutLine(buffered);}catch{}});}
  // Diagnostics stream to disk; never buffer provider logs in the Worker.
  const stderr=join(dirname(requestPath),'child-stderr.log');writeFileSync(stderr,'',{mode:0o600});
  const diagnostics=redactingStream(text=>appendFileSync(stderr,text));
  child.stderr!.setEncoding('utf8');child.stderr!.on('data',chunk=>diagnostics.push(chunk));
  // The shared host process owner settles the whole group with its grace/escalation bounds.
  let settling:Promise<void>|undefined;const settle=()=>settling??=settleGroup(child.pid!,{onRefused:()=>appendFileSync(stderr,'Owned process group signal refused: EPERM\n')});
  const abort=()=>{void settle().catch(()=>{});};
  signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
  child.stdin?.on('error',value=>{error=value;});
  onInput?.(line=>{if(!child.stdin||child.stdin.destroyed)throw Error('Provider input closed');child.stdin.write(line+'\n');});
  child.once('error',value=>{error=value;});child.once('close',async(code,termination)=>{signal.removeEventListener('abort',abort);diagnostics.end();
   try{await settle();await settleRecordedGroups(groups);if(error)reject(error);else resolveResult({code,signal:termination});}catch(failure){reject(failure);}
  });
 });
}
