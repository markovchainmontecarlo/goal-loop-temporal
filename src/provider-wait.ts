/** Temporal owns this timer; expiry permits an operation, never establishes provider recovery. */
import {sleep} from '@temporalio/workflow';
import {providerLimitDelay,providerLimitFailureType} from './provider-limit.mjs';
import type {ProviderLimit} from './authoring-contract.js';
export type ProviderWait={limit:ProviderLimit;stage:string;dueAt:number;attempt?:unknown};
export async function waitForProvider(limit:ProviderLimit,stage:string,observe?:(wait:ProviderWait|undefined)=>void,attempt?:unknown):Promise<void>{
 const delay=providerLimitDelay(limit,Date.now());observe?.({limit,stage,dueAt:Date.now()+delay,attempt});
 try{await sleep(delay);}finally{observe?.(undefined);}
}
export function providerFailureDetail(error:unknown):any|undefined{
 for(let cause:any=error;cause;cause=cause.cause)if(cause.type===providerLimitFailureType&&cause.details?.[0]?.providerLimit)return cause.details[0];
}
