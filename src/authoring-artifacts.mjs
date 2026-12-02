/** One private native-attempt layout shared by the writer and read-only inspection. */
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {readdirSync,readFileSync,statSync,lstatSync} from 'node:fs';
export const attemptDirectory=(root,...identity)=>join(root,...identity.map(value=>createHash('sha256').update(String(value)).digest('hex')));
export function inspectTurnArtifacts(root,{workflowId,runId},activityIds){
 const directory=attemptDirectory(root,workflowId,runId),attempts=[];
 let activities;try{activities=readdirSync(directory,{withFileTypes:true});}catch(error){if(error.code==='ENOENT')return {state:'unavailable',reason:'No retained attempt artifacts',attempts};throw error;}
 for(const activity of activities){if(!activity.isDirectory()||activity.isSymbolicLink())continue;
  for(const attempt of readdirSync(join(directory,activity.name),{withFileTypes:true})){if(!attempt.isDirectory()||attempt.isSymbolicLink())continue;
   const path=join(directory,activity.name,attempt.name),request=join(path,'request.json');let identity;
   try{if(!lstatSync(request).isFile())continue;identity=JSON.parse(readFileSync(request,'utf8')).identity;}catch(error){if(error.code==='ENOENT'||error instanceof SyntaxError)continue;throw error;}
   if(!identity||identity.workflowId!==workflowId||identity.runId!==runId||!activityIds.includes(identity.activityId)||!Number.isSafeInteger(identity.attempt)||identity.attempt<1||attemptDirectory(root,workflowId,runId,identity.activityId,String(identity.attempt))!==path)continue;
   const files=[];for(const name of ['request.json','provider-request.json','provider.jsonl','provider-result.json','terminal-result.json','sources.jsonl','observations.jsonl','report.json','report-submission.json','delivery.jsonl','child-stderr.log']){const file=join(path,name);try{if(lstatSync(file).isFile())files.push({path:file,bytes:statSync(file).size});}catch(error){if(error.code!=='ENOENT')throw error;}}
   let diagnostics;
   const admitted=name=>files.find(file=>file.path===join(path,name));
   if(admitted('terminal-result.json')){try{const terminal=JSON.parse(readFileSync(join(path,'terminal-result.json'),'utf8'));if(JSON.stringify(terminal.identity)===JSON.stringify(identity)){
    const rows=name=>{if(!admitted(name))return {rows:[],partial:false};const text=readFileSync(join(path,name),'utf8'),lines=text.split('\n'),partial=!!lines.at(-1);if(partial)lines.pop();return {rows:lines.filter(Boolean).flatMap(line=>{try{return [JSON.parse(line)];}catch{return [];}}),partial};};
    const log=rows('observations.jsonl'),provider=rows('provider.jsonl'),results=new Set(log.rows.filter(row=>row.type==='result'&&!row.uncertain).map(row=>row.id));
    diagnostics={terminal,cleanupEntered:provider.rows.some(row=>row.type==='cleanup-entered'),cleanupSettled:provider.rows.some(row=>row.type==='cleanup-settled'),unresolvedActions:log.rows.filter(row=>row.type==='intent'&&!results.has(row.id)).map(({id,tool})=>({id,tool})),lastDocumentSave:log.rows.filter(row=>row.kind==='context'&&!row.error).at(-1),incompleteTrailingData:log.partial||provider.partial,observedAt:new Date().toISOString()};
   }}catch{diagnostics={unavailable:'Invalid terminal diagnostic'};}}
   attempts.push({identity,files,...(diagnostics?{diagnostics}:{}),acknowledgment:'Not established by artifact presence; consult native history/results'});
  }
 }
 attempts.sort((a,b)=>a.identity.activityId.localeCompare(b.identity.activityId)||a.identity.attempt-b.identity.attempt);
 return {state:'available',attempts,coverage:'Retained diagnostics only; absent artifacts do not establish that an attempt did not occur'};
}
