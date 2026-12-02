/** Serializable native Temporal ActivityOptions a caller may set for the main Workflows. Caller values override defaults; fields the
 * runtime owns are refused. Workflow-safe: it imports only zod. */
import {z} from 'zod';
const duration=z.union([z.string().min(1),z.number().int().positive()]);
export const nativeActivityOptionsSchema=z.strictObject({
 startToCloseTimeout:duration.optional(),scheduleToCloseTimeout:duration.optional(),scheduleToStartTimeout:duration.optional(),heartbeatTimeout:duration.optional(),
 summary:z.string().min(1).optional(),
 priority:z.strictObject({priorityKey:z.number().int().positive().optional(),fairnessKey:z.string().min(1).optional(),fairnessWeight:z.number().positive().optional()}).optional(),
 taskQueue:z.never({error:'activityOptions.taskQueue is refused: the resource-bound Worker queue owns scheduling'}).optional(),
 cancellationType:z.never({error:'activityOptions.cancellationType is refused: Activities must wait for cancellation to complete'}).optional(),
 retry:z.never({error:'activityOptions.retry is refused: effectful Activities keep one native attempt'}).optional()
});
/** The options a Workflow schedules its Activities with: owner defaults, then validated caller values, then the fields the runtime
 * owns (one attempt, waited cancellation). A refused caller value returns its problem instead of options. */
export function nativeActivityOptions(defaults,requested,owned){
 const parsed=nativeActivityOptionsSchema.safeParse(requested??{});
 return parsed.success?{options:{...defaults,...parsed.data,...owned}}:{problem:parsed.error.issues.map(issue=>issue.message).join('; ')};
}
