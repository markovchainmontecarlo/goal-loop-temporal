/** Owned process-group command runner with redacted output, used for runtime checkout commits. */
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync,appendFileSync,readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {StringDecoder} from 'node:string_decoder';
import {join} from 'node:path';

// Test-owned injection stays at this internal module seam, outside reviewed packets.
export function runDeliveryCommand({file,args,cwd,signal,env=process.env,diagnostics}){
 const redact=value=>{let text=String(value);for(const [key,secret]of Object.entries(process.env))if(/TOKEN|PASSWORD|SECRET|API_KEY|AUTHORIZATION/i.test(key)&&secret&&secret.length>=8)text=text.split(secret).join('[REDACTED]');return text;};
 const secrets=Object.entries(process.env).filter(([key,value])=>/TOKEN|PASSWORD|SECRET|API_KEY|AUTHORIZATION/i.test(key)&&value&&value.length>=8).map(([,value])=>value),keep=Math.max(1,...secrets.map(value=>value.length)),pending={stdout:'',stderr:''},decoders={stdout:new StringDecoder('utf8'),stderr:new StringDecoder('utf8')};
 const output=(stream,bytes,flush=false)=>{pending[stream]+=flush?decoders[stream].end():decoders[stream].write(bytes);let cut=flush?pending[stream].length:Math.max(0,pending[stream].length-keep+1);for(const secret of secrets){const at=pending[stream].lastIndexOf(secret,cut);if(at>=0&&at<cut&&at+secret.length>cut)cut=at;}if(cut&&paths[stream])appendFileSync(paths[stream],redact(pending[stream].slice(0,cut)));pending[stream]=pending[stream].slice(cut);};
 const invocation=randomUUID(),paths={};
 if(diagnostics){mkdirSync(diagnostics.directory,{recursive:true});for(const stream of ['stdout','stderr']){paths[stream]=join(diagnostics.directory,'command-'+invocation+'.'+stream+'.log');writeFileSync(paths[stream],'',{flag:'wx',mode:0o600});}}
 const manifest=diagnostics?join(diagnostics.directory,'command-'+invocation+'.json'):undefined;const description={invocation,command:{executable:file,args:args.map(redact),cwd},...diagnostics?.association};if(manifest)writeFileSync(manifest,JSON.stringify({...description,status:'partial',output:Object.entries(paths).map(([stream,path])=>({stream,path,status:'partial'}))}),{flag:'wx',mode:0o600});
 const finish=status=>{if(!diagnostics)return undefined;const receipt={...description,status,output:Object.entries(paths).map(([stream,path])=>{const bytes=readFileSync(path);return {stream,path,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,status:bytes.length?status:'unavailable'};})};writeFileSync(manifest,JSON.stringify(receipt),{mode:0o600});return {...receipt,path:manifest,sha256:createHash('sha256').update(readFileSync(manifest)).digest('hex')};};
 return new Promise((done,fail)=>{
  if(signal?.aborted){const error=signal.reason??new Error('Delivery canceled');if(error&&typeof error==='object')error.diagnostics=finish('partial');fail(error);return;}
  const descriptors=(process.env.PIPELINE_WRITER_LOCK_FDS??'').split(',').filter(Boolean).map(Number);
  if(!descriptors.every(fd=>Number.isSafeInteger(fd)&&fd>=3)){fail(new Error('Invalid inherited writer descriptor'));return;}
  const child=spawn(file,args,{cwd,env,stdio:Array.from({length:Math.max(3,...descriptors.map(fd=>fd+1))},(_,fd)=>fd<3?(fd===0?'ignore':'pipe'):descriptors.includes(fd)?fd:'ignore'),detached:true});
  let stdout='',stderr='',spawnError;
  child.stdout?.on('data',bytes=>{stdout+=bytes;if(paths.stdout)output('stdout',bytes);});child.stderr?.on('data',bytes=>{stderr+=bytes;if(paths.stderr)output('stderr',bytes);});
  // TERM, a fixed grace, then KILL for the whole owned process group; close is awaited in both cases.
  let escalation;
  const signalGroup=name=>{try{process.kill(-child.pid,name);}catch(error){if(error.code!=='ESRCH')spawnError=error;}};
  const abort=()=>{signalGroup('SIGTERM');if(!escalation){escalation=setTimeout(()=>signalGroup('SIGKILL'),5000);escalation.unref?.();}};
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
  child.once('error',error=>{spawnError=error;});
  child.once('close',(code,termination)=>{signal?.removeEventListener('abort',abort);if(escalation){clearTimeout(escalation);if(signal?.aborted)signalGroup('SIGKILL');}for(const stream of Object.keys(paths))output(stream,undefined,true);const receipt=finish(signal?.aborted||spawnError?'partial':'complete');if(signal?.aborted||spawnError){const error=signal?.aborted?(signal.reason??new Error('Delivery canceled')):spawnError;if(error&&typeof error==='object')error.diagnostics=receipt;fail(error);}else done({stdout,stderr,code:code??127,signal:termination,safeStdout:redact(stdout),safeStderr:redact(stderr),...(receipt?{diagnostics:receipt}:{})});});
 });
}
