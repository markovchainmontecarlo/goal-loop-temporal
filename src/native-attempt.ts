/** Temporal requires an attempt or schedule timeout. This technical ceiling is not a logical work budget.
 * Heartbeats detect a lost Worker sooner; goal work reconciles effects before another turn.
 * Kept below Node's signed 32-bit timer range; no provider timer is derived from it. */
export const nativeAttemptTimeoutMs=2147483647;
export function nativeAttemptOptions(policy:{startToCloseTimeoutMs?:number;scheduleToCloseTimeoutMs?:number}={}):{startToCloseTimeout?:number;scheduleToCloseTimeout?:number}{
 return {...(policy.startToCloseTimeoutMs!==undefined?{startToCloseTimeout:policy.startToCloseTimeoutMs}:policy.scheduleToCloseTimeoutMs===undefined?{startToCloseTimeout:nativeAttemptTimeoutMs}:{}),...(policy.scheduleToCloseTimeoutMs!==undefined?{scheduleToCloseTimeout:policy.scheduleToCloseTimeoutMs}:{})};
}
