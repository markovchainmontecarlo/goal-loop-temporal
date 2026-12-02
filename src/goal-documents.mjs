/** Fixed working-document paths and per-file atomic saves; native history owns acknowledgment. */
import {existsSync,realpathSync,mkdirSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {join,normalize,relative,isAbsolute,dirname,basename,sep} from 'node:path';
import {randomUUID} from 'node:crypto';
export function handoffPath(workspace,plan){
 const lexical=normalize(plan);let ancestor=join(workspace,lexical);const suffix=[];
 while(!existsSync(ancestor)&&ancestor!==workspace){suffix.unshift(basename(ancestor));ancestor=dirname(ancestor);}
 const actual=relative(workspace,join(realpathSync(ancestor),...suffix));
 const protectedPath=path=>{const lower=path.toLowerCase();return isAbsolute(path)||!lower||lower==='.'||lower==='..'||lower.startsWith('..'+sep)||['goal.md','.goal-workflow.lock','evidence'].some(root=>lower===root||lower.startsWith(root+sep));};
 if(protectedPath(lexical)||protectedPath(actual))throw Error('Handoff must be a workspace-relative file other than GOAL.md, evidence/ and the workspace lock');
 return lexical;
}
export function writeWorkingDocument(workspace,handoff,text){
 if(typeof text!=='string'||!text.trim())throw Error('Working document must be nonempty');
 const name=handoffPath(workspace,handoff),path=join(workspace,name);
 mkdirSync(dirname(path),{recursive:true,mode:0o700});
 const temporary=path+'.'+randomUUID()+'.tmp';
 try{writeFileSync(temporary,text,{flag:'wx',mode:0o600});renameSync(temporary,path);}finally{try{unlinkSync(temporary);}catch(error){if(error.code!=='ENOENT')throw error;}}
 return {path:name,bytes:Buffer.byteLength(text)};
}
