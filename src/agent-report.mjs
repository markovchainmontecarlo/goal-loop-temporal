/** Host-owned report persistence. A submission acknowledges storage, never native completion. */
import {readFileSync,writeFileSync,renameSync,mkdirSync,rmSync} from 'node:fs';
import {dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {redact} from './authoring-sources.mjs';
export const reportInstructions=(name='submit_report',wrapped=false)=>`Submit the required report through ${name}${wrapped?' using its report argument':''}. Correct validation feedback through that tool. After successful submission, end with a brief text acknowledgment so native conversation history can be verified. Final text is not parsed as the report. Submission confirms storage only; final host validation and effect settlement still determine completion.`;
export function createReportSubmission({path,schema,validate=()=>{},wrapped=false,name='submit_report',log=()=>{},sanitize=redact}){
 const save=record=>{mkdirSync(dirname(path),{recursive:true,mode:0o700});const temporary=path+'.'+randomUUID()+'.tmp';try{writeFileSync(temporary,sanitize(JSON.stringify(record))+'\n',{flag:'wx',mode:0o600});renameSync(temporary,path);}finally{rmSync(temporary,{force:true});}};
 const read=()=>{const record=JSON.parse(readFileSync(path,'utf8'));if(record.state!=='submitted')throw Error('No valid report submitted through '+name);const value=schema.parse(record.report);validate(value);return value;};
 return {path,read,tool:{schema:wrapped?z.object({report:schema}):schema,description:reportInstructions(name,wrapped),async handler(args){
  // SDK shape errors never reach this handler. A schema-admitted replacement invalidates the old value.
  rmSync(path,{force:true});
  const raw=wrapped?args.report:args;
  try{save({state:'rejected',report:raw,reason:'Validation pending'});const value=schema.parse(JSON.parse(sanitize(JSON.stringify(raw))));validate(value);save({state:'submitted',report:value});log({type:'report-submission',path,accepted:true});return {content:[{type:'text',text:'Report saved. End with a brief text acknowledgment; final host acceptance remains pending.'}]};}
  catch(error){const reason=sanitize(String(error.message??error));try{save({state:'rejected',report:raw,reason});}catch{rmSync(path,{force:true});}log({type:'report-submission',path,accepted:false,reason});return {isError:true,content:[{type:'text',text:reason}]};}
 }}};
}
