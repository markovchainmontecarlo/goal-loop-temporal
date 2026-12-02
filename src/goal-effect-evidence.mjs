import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
/** Actions recorded as intended without a settled result, from one earlier attempt's retained log. IDs are qualified by that attempt.
 * Callers never apply this to a refusal before prompt dispatch: no agent work ran, so there is nothing uncertain to observe. */
export function uncertainEffects(directory,attempt,incomplete=false){
 const requestPath=join(directory,'request.json'),request=existsSync(requestPath)?JSON.parse(readFileSync(requestPath,'utf8')):undefined;
 const planning=incomplete&&request?.planningEligible?[{id:attempt+':canonical-planning',tool:'canonical-planning',args:{planning:request.planning,attempt:{directory}},reason:'Canonical planning write may have occurred; read back admitted artifacts and retained attempt evidence before repetition or achievement'}]:[];
 // Every built-in turn has the provider's full tools, so any unacknowledged turn may have caused effects. Only the explicit
 // repository-read route establishes a non-effectful tool set, and Goal turns never select it. A checkout target's interrupted
 // files are committed as source at the next boundary, so its item concerns effects beyond that committed source.
 const native=incomplete&&request&&'builtin' in (request.profile??{})?[{id:attempt+':native-turn',tool:'native-turn',args:{target:request.target??request.workspace},reason:'The '+(request.preparation?'preparation '+request.preparation.kind:request.role)+' turn was not acknowledged and had full provider tools; '+(request.checkout?'its checkout files are committed as interrupted source; observe effects beyond that source':'observe the target, workspace')+' and retained attempt evidence before any repetition'}]:[];
 const path=join(directory,'observations.jsonl');if(!existsSync(path))return [...native,...planning];
 const rows=readFileSync(path,'utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line)),results=new Map(rows.filter(row=>row.type==='result').map(row=>[row.id,row]));
 return [...native,...planning,...rows.filter(row=>row.type==='intent'&&(!results.has(row.id)||results.get(row.id).uncertain)).map(row=>({id:attempt+':'+row.id,tool:row.tool,args:row.args,reason:results.has(row.id)?'The action failed or reported an uncertain outcome: '+(results.get(row.id).error??'interrupted'):'No result was recorded; the attempt ended while the action was running'}))];
}

/** Presence, not semantic proof or per-claim provenance. Only this attempt's retained events count. */
export function hasCurrentGoalEvidence(directory) {
 const rows=name=>{const path=join(directory,name);return existsSync(path)?readFileSync(path,'utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line)):[];};
 if(rows('observations.jsonl').some(row=>row.type==='observation'&&row.kind!=='context'))return true;
 const calls=new Map();
 for(const row of rows('provider.jsonl'))if(row.type==='session-update'&&row.currentTurn===true&&['tool_call','tool_call_update'].includes(row.update?.sessionUpdate)){
  const update=row.update;calls.set(update.toolCallId,{...calls.get(update.toolCallId),...update});
 }
 return [...calls.values()].some(update=>['completed','failed'].includes(update.status)&&['read','search','execute','fetch'].includes(update.kind)&&update._meta?.is_mcp_tool_call!==true);
}
