/** Test-only rollover trigger: changes the SDK suggestion, never a product input budget. The routing test points the import at the
 * implementation root under test (this repository or the reference package). */
import {defineSignal,defineQuery,setHandler} from '@temporalio/workflow';
import {goalWorkflow as maintained,type GoalWorkflowInput,type GoalContinuation} from 'GOAL_WORKFLOW_MODULE';
import {requestRollover,rolloverRequested} from './rollover-interceptor.js';
export async function goalWorkflow(input:GoalWorkflowInput,state?:GoalContinuation){
 setHandler(defineSignal('rollover'),requestRollover);
 setHandler(defineQuery('testRolloverRequested'),rolloverRequested);
 return await maintained(input,state);
}
