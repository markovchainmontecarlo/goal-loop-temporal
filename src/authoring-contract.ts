import { z } from 'zod';
export { z };
export type ProviderLimit = {provider:string;reason:'rate-limit'|'usage-exhausted';message:string;resetAt?:number};
export type Json = null | boolean | number | string | Json[] | {[key: string]: Json};
export type Resource = {host: string; storage: string; version: string};
export type AgentBackend = {kind:'harness';runtime:string;model:string} | {kind:'model';provider:string;model:string} | {kind:'acp';agent:string;model:string;effort:string};
export const resourceSchema = z.strictObject({host:z.string().min(1),storage:z.string().min(1),version:z.string().min(1)});
export const backendSchema = z.discriminatedUnion('kind',[
 z.strictObject({kind:z.literal('harness'),runtime:z.string().min(1),model:z.string().min(1)}),
 z.strictObject({kind:z.literal('model'),provider:z.string().min(1),model:z.string().min(1)}),
 z.strictObject({kind:z.literal('acp'),agent:z.string().min(1),model:z.string().min(1),effort:z.string().min(1)})
]);
export function supportedBackend(backend:AgentBackend):boolean {switch(backend.kind){case 'harness':return backend.runtime==='claude-code';case 'model':return backend.provider==='openai';case 'acp':return true;}}
