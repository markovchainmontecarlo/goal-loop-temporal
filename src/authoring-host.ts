/** Host-only normal Activity implementation. Native history owns acknowledgments. */
import {existsSync,realpathSync} from 'node:fs';
import {basename,dirname,isAbsolute,join,resolve} from 'node:path';
import {z,resourceSchema,backendSchema,supportedBackend,type Resource,type AgentBackend} from './authoring-contract.js';
import {developmentTaskQueue} from './queue.js';
import {canonicalSources,within} from './authoring-sources.mjs';
export type {Resource,AgentBackend,AgentTurnWireInput,AgentTurnWireResult} from './authoring-contract.js';
export interface SourceRoot {id:string;path:string;exclude?:readonly string[]}
type JsonObject={[key:string]:unknown};
/** configOptions: exact advertised ACP config IDs and values. sessionMeta: Claude's native session/new _meta (claudeCode.options). codexConfig: native Codex configuration. */
type BuiltinProfile={id:string;runtimeHome?:string;authentication:{mode:'existing';expectedKind?:string};configOptions?:Record<string,string|boolean>};
export type AcpProfile=(BuiltinProfile&({builtin:'claude';sessionMeta?:JsonObject}|{builtin:'codex';codexConfig?:JsonObject}))|{id:string;executable:string;args:string[];policy:'scoped-tools';authentication:{mode:'existing';expectedKind?:string};configOptions?:Record<string,string|boolean>};
export interface AgentHostOptions {resource:Resource;sources:readonly SourceRoot[];backends:readonly AgentBackend[];evidenceRoot:string;acpProfiles?:readonly AcpProfile[];providerIdleTimeoutMs?:number;candidateObservations?:{module:string;sha256:string;settings?:unknown}}
export const agentTaskQueue=developmentTaskQueue;
export {acpProfileSchema} from './agent-acp.mjs';
import {acpProfileSchema} from './agent-acp.mjs';
export const hostSchema=z.strictObject({resource:resourceSchema,sources:z.array(z.strictObject({id:z.string().min(1),path:z.string().min(1),exclude:z.array(z.string()).optional()})),backends:z.array(backendSchema).min(1),evidenceRoot:z.string().min(1),acpProfiles:z.array(acpProfileSchema).optional(),candidateObservations:z.strictObject({module:z.string().min(1).refine(isAbsolute,'Absolute capability module required'),sha256:z.string().regex(/^[a-f0-9]{64}$/),settings:z.json().optional()}).optional(),providerIdleTimeoutMs:z.number().int().min(0).max(2147483647).optional()});
function canonicalDestination(path:string):string {let ancestor=resolve(path),suffix:string[]=[];while(!existsSync(ancestor)){suffix.unshift(basename(ancestor));ancestor=dirname(ancestor);}return join(realpathSync(ancestor),...suffix);}
export function validateAgentHost(options:AgentHostOptions):AgentHostOptions {
 const parsed=hostSchema.parse(options),sources=canonicalSources(parsed.sources);
 if(parsed.backends.some(backend=>!supportedBackend(backend)))throw Error('Unsupported backend: available profiles are ACP, harness/claude-code and model/openai');
 if(!isAbsolute(parsed.evidenceRoot))throw Error('Absolute evidence root required');
 const ids=new Set<string>();for(const profile of parsed.acpProfiles??[]){if(ids.has(profile.id))throw Error('Duplicate ACP profile ID');ids.add(profile.id);if('executable'in profile&&!isAbsolute(profile.executable))throw Error('Absolute ACP executable required');}
 for(const backend of parsed.backends)if(backend.kind==='acp'&&!ids.has(backend.agent))throw Error('ACP backend has no host profile');
 const evidenceRoot=canonicalDestination(parsed.evidenceRoot);
 if(sources.some((source:any)=>within(source.path,evidenceRoot)||within(evidenceRoot,source.path)))throw Error('Evidence and source roots must not overlap');
 return {...parsed,evidenceRoot,sources:parsed.sources.map((source,index)=>({...source,path:sources[index].path}))};
}
