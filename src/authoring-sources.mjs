import {z} from 'zod';
/** Scoped live-tree text observations. No source commands or writes are exposed. */
import {realpathSync,statSync,readdirSync,readFileSync,appendFileSync} from 'node:fs';
import {basename,dirname,resolve,relative,isAbsolute,join,sep} from 'node:path';
import {createHash} from 'node:crypto';
export class SourceRefusal extends Error {}
export const redactionForms=()=>[...new Set(Object.entries(process.env).filter(([key,value])=>/TOKEN|PASSWORD|SECRET|API_KEY|AUTHORIZATION/i.test(key)&&value&&value.length>=8).flatMap(([,value])=>[String(value),JSON.stringify(String(value)).slice(1,-1)]))];
export const redact=value=>{let text=String(value);for(const secret of redactionForms())text=text.split(secret).join('[REDACTED]');return text;};
function canonicalDestination(path){let ancestor=path,suffix=[];while(true){try{return join(realpathSync(ancestor),...suffix);}catch(error){if(error.code!=='ENOENT')throw error;suffix.unshift(basename(ancestor));const parent=dirname(ancestor);if(parent===ancestor)throw error;ancestor=parent;}}}
const within=(root,path)=>path===root||path.startsWith(root+sep);
const safeRelative=value=>typeof value==='string'&&!isAbsolute(value)&&!value.split(/[\\/]/).includes('..')&&!value.includes('\0');
const excluded=path=>path.split(sep).some(part=>part==='.git'||part.endsWith('.memlog.md'));
export function canonicalSources(sources){
 const ids=new Set();return sources.map(source=>{
  if(!source||typeof source.id!=='string'||!source.id||ids.has(source.id))throw new SourceRefusal('Unique source IDs required');ids.add(source.id);
  if(typeof source.path!=='string'||!isAbsolute(source.path))throw new SourceRefusal('Absolute source root required');
  const path=realpathSync(source.path);if(excluded(path))throw new SourceRefusal('Excluded source root');if(!statSync(path).isDirectory())throw new SourceRefusal('Source must be a directory');
  const exclude=(source.exclude??[]).flatMap(value=>{if(!safeRelative(value)||!value)throw new SourceRefusal('Exclusion must be a relative subtree');const lexical=resolve(path,value);return [lexical,canonicalDestination(lexical)];});
  return {...source,path,exclude};
 });
}
export function createSourceTools(sources,{observations,record=value=>{},replyBytes}={}){
 const normalized=canonicalSources(sources),denied=normalized.flatMap(source=>source.exclude),seen=new Map();
 const emit=value=>{record(value);if(observations)appendFileSync(observations,redact(JSON.stringify(value))+'\n',{mode:0o600});};
 const locate=(id,path='')=>{
  const source=normalized.find(value=>value.id===id);if(!source)throw new SourceRefusal('Source not granted');
  if(!safeRelative(path)||excluded(path))throw new SourceRefusal('Source path refused');
  const lexical=resolve(source.path,path);if(denied.some(value=>within(value,lexical)))throw new SourceRefusal('Excluded source path');
  const canonical=realpathSync(lexical);
  if(!within(source.path,canonical)||excluded(canonical)||denied.some(value=>within(value,canonical)))throw new SourceRefusal('Canonical source escape or excluded path');
  return {source,canonical};
 };
 const text=(sourceId,path)=>{
  const {canonical}=locate(sourceId,path);if(!statSync(canonical).isFile())throw new SourceRefusal('Source is not a file');
  const bytes=readFileSync(canonical),sha256=createHash('sha256').update(bytes).digest('hex');if(bytes.includes(0)){emit({tool:'source-observation',sourceId,path,canonical,sha256,bytes:bytes.length,disposition:'binary-unsupported',deliveredToModel:false});throw new SourceRefusal('Binary source unsupported');}
  let content;try{content=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{emit({tool:'source-observation',sourceId,path,canonical,sha256,bytes:bytes.length,disposition:'encoding-unsupported',deliveredToModel:false});throw new SourceRefusal('Non-UTF-8 source unsupported');}
  const prior=seen.get(canonical);seen.set(canonical,sha256);
  return {canonical,content,sha256,bytes:bytes.length,changed:prior!==undefined&&prior!==sha256};
 };
 const enumerate=(sourceId,directory='')=>{
  const {source,canonical}=locate(sourceId,directory);if(!statSync(canonical).isDirectory())throw new SourceRefusal('Directory required');
  const files=[];const walk=dir=>{for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const file=join(dir,entry.name),path=relative(source.path,file);if(entry.isSymbolicLink())continue;
   try{locate(sourceId,path);}catch(error){if(error instanceof SourceRefusal||error.code==='ENOENT')continue;throw error;}
   if(entry.isDirectory())walk(file);else if(entry.isFile())files.push(path);
  }};walk(canonical);return files;
 };
 // Byte ranges address the redacted UTF-8 view, aligned to code points; original file identity stays separate.
 // A reply budget clamps the delivered portion after serialization, so a range read never needs a fallback reference.
 const range=(sourceId,path,offset,limit=Number.MAX_SAFE_INTEGER)=>{
  if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1)throw new SourceRefusal('Invalid byte range');
  const file=text(sourceId,path),view=Buffer.from(redact(file.content));if(offset>view.length)throw new SourceRefusal('Byte range beyond EOF');
  let start=offset;while(start>0&&(view[start]&0xc0)===0x80)start--;
  const boundary=end=>{if(end>=view.length)return view.length;let at=end;while(at>start&&(view[at]&0xc0)===0x80)at--;if(at===start){at=start+1;while(at<view.length&&(view[at]&0xc0)===0x80)at++;}return at;};
  const build=end=>({sourceId,path,canonical:file.canonical,sha256:file.sha256,bytes:file.bytes,viewBytes:view.length,redactedView:true,offset:start,length:end-start,nextOffset:end<view.length?end:null,eof:end>=view.length,complete:start===0&&end>=view.length,changed:file.changed,text:view.subarray(start,end).toString(),consistency:'live-tree-observation'});
  let end=boundary(Math.min(view.length,start+Math.min(limit,replyBytes??Number.MAX_SAFE_INTEGER))),result=build(end);
  const fits=value=>!replyBytes||Buffer.byteLength(JSON.stringify(value))<=replyBytes;
  if(!fits(result)){let low=boundary(start+1),high=end;result=build(low);while(high-low>1){const middle=boundary(Math.floor((low+high)/2));if(middle<=low||middle>=high)break;const candidate=build(middle);if(fits(candidate)){low=middle;result=candidate;}else high=middle;}end=low;}
  const {text:_text,...identity}=result;emit({tool:'read_file',...identity});return result;
 };
 const page=(items,cursor=0)=>{if(!Number.isSafeInteger(cursor)||cursor<0||cursor>items.length)throw new SourceRefusal('Invalid continuation cursor');const values=items.slice(cursor,cursor+100);return {values,next:cursor+values.length<items.length?cursor+values.length:null,eof:cursor+values.length===items.length};};
 return {
  list_files({sourceId,directory='',cursor=0}){const result=page(enumerate(sourceId,directory),cursor);emit({tool:'list_files',sourceId,directory,...result});return result;},
  read_file({sourceId,path,startLine=1,endLine,offset,limit}){
   if(offset!==undefined||limit!==undefined)return range(sourceId,path,offset??0,limit);
   if(!Number.isSafeInteger(startLine)||startLine<1||endLine!==undefined&&(!Number.isSafeInteger(endLine)||endLine<startLine))throw new SourceRefusal('Invalid line range');
   const file=text(sourceId,path),lines=file.content.split('\n'),end=endLine??lines.length;if(startLine>lines.length)throw new SourceRefusal('Line range beyond EOF');
   const result={sourceId,path,canonical:file.canonical,sha256:file.sha256,bytes:file.bytes,startLine,endLine:Math.min(end,lines.length),complete:startLine===1&&end>=lines.length,eof:end>=lines.length,changed:file.changed,text:lines.slice(startLine-1,end).join('\n'),consistency:'live-tree-observation'};
   emit({tool:'read_file',...result});return result;
  },
  search({sourceId,query,path='',cursor=0}){
   if(typeof query!=='string'||!query)throw new SourceRefusal('Nonempty literal search required');const hits=[];
   const target=locate(sourceId,path);const files=statSync(target.canonical).isFile()?[path]:enumerate(sourceId,path);
   for(const file of files){let value;try{value=text(sourceId,file);}catch(error){if(error instanceof SourceRefusal)continue;throw error;}
    const {content,...identity}=value;
    emit({tool:'search-observation',sourceId,path:file,...identity,complete:true,contentRetained:false,deliveredToModel:false});
    content.split('\n').forEach((line,index)=>{if(line.includes(query))hits.push({path:file,line:index+1,text:line,sha256:value.sha256,canonical:value.canonical,changed:value.changed});});
   }
   const result=page(hits,cursor);emit({tool:'search',sourceId,query,path,...result});return result;
  }
 };
}
export {within};

export const sourceToolSchemas={list_files:z.object({sourceId:z.string(),directory:z.string().optional(),cursor:z.number().int().nonnegative().optional()}),search:z.object({sourceId:z.string(),query:z.string(),path:z.string().optional(),cursor:z.number().int().nonnegative().optional()}),read_file:z.object({sourceId:z.string(),path:z.string(),startLine:z.number().int().positive().optional(),endLine:z.number().int().positive().optional(),offset:z.number().int().nonnegative().optional(),limit:z.number().int().positive().optional()})};
export const sourceToolDescriptions={list_files:'Discover files under a granted source; use next cursor until eof.',search:'Literal text search in granted source; use next cursor until eof.',read_file:'Read complete UTF-8 text or explicit line ranges, or bounded byte portions of the redacted text with offset/limit (continue from nextOffset until eof; large single-line evidence needs byte portions). Retain path/hash/range citations; follow relevant references within grants.'};
