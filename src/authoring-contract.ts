import { z } from 'zod';
export { z };
export type ProviderLimit = {provider:string;reason:'rate-limit'|'usage-exhausted';message:string;resetAt?:number};
export type Json = null | boolean | number | string | Json[] | {[key: string]: Json};
export type Resource = {host: string; storage: string; version: string};
export type AgentBackend = {kind:'harness';runtime:string;model:string} | {kind:'model';provider:string;model:string} | {kind:'acp';agent:string;model:string;effort:string};
/** capabilities ['repository-read'] is the explicit scoped-reading restriction; omitting it gives ACP turns the provider's full access. */
export type AgentSelection = {backend:AgentBackend;role:string;capabilities?:readonly 'repository-read'[];sources:readonly string[]};
export type ArtifactRef = {path:string;sha256?:string;bytes?:number;state:'complete'|'partial'};
export type TurnEvidence = {workflowId:string;runId:string;activityId:string;attempt:number;request:ArtifactRef;providerLog?:ArtifactRef;result?:ArtifactRef;sourceReads?:ArtifactRef;submission?:ArtifactRef;conversation?:Json};
export type AgentResult<T> = {state:'complete';value:T;evidence:TurnEvidence} | {state:'incomplete';kind:'unsupported'|'permission'|'provider'|'invalid-output'|'source'|'limit'|'uncertain';reason:string;providerLimit?:ProviderLimit;evidence?:TurnEvidence};
export type AgentRunPolicy = {maxCalls?:number};
export type AgentTurnWireInput = {resource:Resource;agent:AgentSelection;instructions:string;context?:Json;schema:Record<string,unknown>;timeoutMs?:number;maxTurns?:number;label?:string;conversation?:{owner:string;checkpoint?:Json}};
export type AgentTurnWireResult = AgentResult<Json>;
export type TurnProgress = {label?:string;state:'scheduled'|'complete'|'incomplete';result?:AgentTurnWireResult};
export const resourceSchema = z.strictObject({host:z.string().min(1),storage:z.string().min(1),version:z.string().min(1)});
export const backendSchema = z.discriminatedUnion('kind',[
 z.strictObject({kind:z.literal('harness'),runtime:z.string().min(1),model:z.string().min(1)}),
 z.strictObject({kind:z.literal('model'),provider:z.string().min(1),model:z.string().min(1)}),
 z.strictObject({kind:z.literal('acp'),agent:z.string().min(1),model:z.string().min(1),effort:z.string().min(1)})
]);
export const selectionSchema = z.strictObject({backend:backendSchema,role:z.string().min(1),capabilities:z.tuple([z.literal('repository-read')]).optional(),sources:z.array(z.string().min(1))});
export const policySchema = z.strictObject({maxCalls:z.number().int().positive().safe().optional()});
/** Only an enforced repository-read selection establishes a non-effectful turn. */
export const repositoryRead=(agent:{capabilities?:readonly string[]})=>agent.capabilities?.length===1&&agent.capabilities[0]==='repository-read';
/** ACP turns without repository-read have the provider's full tools and may cause effects; the model backend has only host source readers. */
export const effectCapable=(agent:{backend:AgentBackend;capabilities?:readonly string[]})=>agent.backend.kind==='acp'&&!repositoryRead(agent);
export function supportedBackend(backend:AgentBackend):boolean {switch(backend.kind){case 'harness':return backend.runtime==='claude-code';case 'model':return backend.provider==='openai';case 'acp':return true;}}
/** Static controls shared by offline author schemas, Workflow and host admission. */
export function agentTurnControls(backend:AgentBackend,maxTurns?:number):{kind:'limit'|'unsupported';reason:string}|undefined {
 if(maxTurns!==undefined&&(!Number.isSafeInteger(maxTurns)||maxTurns<1))return {kind:'limit',reason:'Explicit positive finite maxTurns required'};
 if(backend.kind==='acp'&&maxTurns!==undefined)return {kind:'unsupported',reason:'Generic ACP cannot enforce provider maxTurns'};
}
/** Fail closed on schemas whose runtime meaning cannot cross the JSON boundary. */
export function structuralSchema(schema:z.ZodType):Record<string,unknown> {
 const seen=new Set<unknown>();
 const visit=(value:any):void=>{
  if(!value||typeof value!=='object'||seen.has(value))return;seen.add(value);
  if(value._zod?.def){const def=value._zod.def;
   if(!['object','array','string','number','boolean','null','enum','literal','union','optional','nullable'].includes(def.type))throw Error('Unsupported structural schema: '+def.type);
   if(def.checks?.some((check:any)=>check._zod?.def?.check==='custom'))throw Error('Custom refinements are unsupported');
   for(const [key,child]of Object.entries(def))if(key!=='checks'&&!(key==='catchall'&&(child as any)?._zod?.def?.type==='never'))visit(child);
  }else for(const child of Object.values(value))visit(child);
 };
 visit(schema);return z.toJSONSchema(schema,{unrepresentable:'throw'}) as Record<string,unknown>;
}
