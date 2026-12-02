/** Narrow provider evidence shared by hosts and deterministic Workflow delay calculation. */
export const providerLimitFailureType='ProviderUsageLimit';
export const providerLimitFallbackMs=15*60*1000;
export function providerLimitDelay(limit,now){return Number.isFinite(limit?.resetAt)&&limit.resetAt>now?limit.resetAt-now:providerLimitFallbackMs;}
export function providerLimit(provider,reason,message,resetAt){return {provider,reason,message,...(Number.isFinite(resetAt)?{resetAt}:{})};}
export function structuredProviderLimit(error,provider,now=Date.now()){
 const code=error?.data?.codexErrorInfo??error?.data?.errorKind??error?.data?.error?.code??error?.error?.code??error?.code;
 const reason=['usageLimitExceeded','quota_exhausted','insufficient_quota','billing_error','account_on_hold'].includes(code)?'usage-exhausted':['rateLimitExceeded','rate_limited','rate_limit_error','rate_limit_exceeded','rate_limit'].includes(code)||error?.statusCode===429||error?.status===429||['httpConnectionFailed','responseStreamConnectionFailed','responseStreamDisconnected','responseTooManyFailedAttempts'].some(key=>code?.[key]?.httpStatusCode===429)?'rate-limit':undefined;
 if(!reason)return;
 const retry=error?.responseHeaders?.['retry-after']??error?.headers?.get?.('retry-after');
 const resetAt=typeof retry==='string'&&/^\d+(?:\.\d+)?$/.test(retry.trim())?now+Number(retry)*1000:typeof retry==='string'&&/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(retry)?Date.parse(retry):undefined;
 return providerLimit(provider,reason,String(error.message??error?.data?.message??code),resetAt);
}
/** Only a terminal response to the active built-in session/prompt supplies this metadata. */
export function terminalProviderLimit(meta,provider){
 const air=meta?.jetbrains?.air,f=air?.sessionFailure;
 if(air?.version!==1||!f||typeof f.id!=='string'||!f.id||!Number.isSafeInteger(f.revision)||f.revision<1||f.category!=='limit'||f.severity!=='error'||typeof f.title!=='string'||!Array.isArray(f.actions))return;
 if(f.actions.length===0)return providerLimit(provider,'usage-exhausted',f.title);
 if(f.actions.length===1&&f.actions[0]==='retry')return providerLimit(provider,'rate-limit',f.title);
}
