/** Test-only: shortens the Goal loop's fixed 60-second pacing timer so routing exercises it without real waiting. The timer is still scheduled and counted. */
import type {WorkflowInterceptors} from '@temporalio/workflow';
export function interceptors():WorkflowInterceptors{return {outbound:[{startTimer(input,next){return next(input.durationMs===60000?{...input,durationMs:20}:input);}}]};}
