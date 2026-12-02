import {execFile} from 'node:child_process';
import {resolve} from 'node:path';
import {ApplicationFailure} from '@temporalio/common';

// One non-mutating probe per interpreter/PATH in this Worker. No locks or source effects.
const probes=new Map<string,Promise<void>>();
export function pythonExecutable(){const configured=process.env.PIPELINE_PYTHON??'python3';return configured.includes('/')?resolve(configured):configured;}
export function assertRuntimeCapability():Promise<void>{
 const executable=pythonExecutable(),key=JSON.stringify([executable,process.env.PATH]);
 if(process.platform==='win32')return Promise.reject(ApplicationFailure.nonRetryable('Native Windows execution unsupported: Unix lock/process capabilities required','Prerequisite'));
 let probe=probes.get(key);if(!probe){
  probe=new Promise<void>((resolve,reject)=>execFile(executable,['-c','import fcntl, os, subprocess, inspect; assert callable(fcntl.flock) and callable(os.killpg) and callable(os.setsid); assert all(k in inspect.signature(subprocess.Popen).parameters for k in ("pass_fds", "start_new_session"))'],{encoding:'utf8'},(error,_stdout,stderr)=>{
   if(error)return reject(ApplicationFailure.nonRetryable('Configured Python lacks required Unix lock/process capabilities: '+executable+' '+(stderr||error.message),'Prerequisite'));
   resolve();
  }));
  probes.set(key,probe);probe.catch(()=>probes.delete(key));
 }
 return probe;
}
