/** Pinned host-owned tools shared by Goal and candidate invocations. */
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {processRunner} from './host-process.mjs';
const toolName=/^[a-zA-Z0-9_-]{1,64}$/;
/** Load the pinned capability factory for one role. */
export async function loadCapabilities(packet,signal){
 if(!packet.capabilities)return {observe:{}};
 const {module,sha256,settings}=packet.capabilities;
 if(createHash('sha256').update(readFileSync(module)).digest('hex')!==sha256)throw Object.assign(new Error('Capability module differs from its pinned SHA-256'),{kind:'authority'});
 const loaded=await import(pathToFileURL(module).href),factory=packet.role==='repair'?loaded.repair:loaded.default;if(typeof factory!=='function')throw Object.assign(new Error('Capability module must default-export a factory'),{kind:'unsupported'});
 const capabilities=await factory({...(packet.development?{development:packet.development}:{}),role:packet.role,workspace:packet.workspace,handoffFile:packet.handoffFile??'HANDOFF.md',directory:packet.directory,settings,signal,run:processRunner(packet.directory,signal)});
 const valid=group=>group&&typeof group==='object'&&Object.entries(group).every(([name,tool])=>toolName.test(name)&&typeof tool?.description==='string'&&typeof tool.run==='function'&&typeof tool.input?.safeParse==='function');
 if(!valid(capabilities?.observe)||(capabilities.act!==undefined&&!valid(capabilities.act))||(capabilities.close!==undefined&&typeof capabilities.close!=='function')){
  const error=Object.assign(new Error('Capabilities require observe/act tools with description, zod input and run, and an optional close function'),{kind:'unsupported'});
  try{if(typeof capabilities?.close==='function')await capabilities.close();}catch{}
  throw error;
 }
 return capabilities;
}

