/** Test-only SDK history suggestion; production uses the Server's own suggestion. */
import {workflowInfo,type WorkflowInterceptors} from '@temporalio/workflow';
let requested=false;
export function requestRollover(){requested=true;}
export function rolloverRequested(){return requested;}
export function interceptors():WorkflowInterceptors{return {internals:[{activate(input,next){
 if(requested)(workflowInfo() as {continueAsNewSuggested:boolean}).continueAsNewSuggested=true;
 next(input);
}}]};}
