/** Native Temporal controls for one Plain Goal Direct run directory: start, status (Query), message (Update) and result. */
import {Client,Connection} from '@temporalio/client';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
import {prepareGoalWorkflow,startAuthored,submitGoalMessage,type GoalWorkflowResult,type GoalWorkflowStatus} from './goal-workflow-host.js';
import {readRunConfiguration} from './worker.js';

/** Offline admission (configuration, profile, sessions and the confirmed GOAL.md hash), then a native start with the exact identity policies. */
export async function startGoal(client:Client,directory:string,{workflowId=`goal-${randomUUID()}`}:{workflowId?:string}={}){
 const {agentHost,goalHost,taskQueue}=readRunConfiguration(directory);
 const {input}=prepareGoalWorkflow(JSON.parse(readFileSync(join(directory,'input.json'),'utf8')),goalHost,agentHost);
 const runId=await startAuthored(client,{workflowId,type:'goalWorkflow',queue:taskQueue},input);
 return {workflowId,runId};
}

const usage=`usage: npm run goal -- start <run-directory> [--workflow-id <id>]
       npm run goal -- status <workflow-id>
       npm run goal -- message <workflow-id> <message-id> <text>
       npm run goal -- result <workflow-id>`;

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {positionals,values}=parseArgs({allowPositionals:true,options:{'workflow-id':{type:'string'}}});
 const [command,subject,...rest]=positionals;
 if(!subject||!['start','status','message','result'].includes(command)||command==='message'&&rest.length<2){console.error(usage);process.exit(2);}
 const connection=await Connection.connect({address:process.env.TEMPORAL_ADDRESS??'localhost:7233'}),client=new Client({connection});
 try{
  if(command==='start')console.log(JSON.stringify(await startGoal(client,resolve(subject),{workflowId:values['workflow-id']})));
  else if(command==='status')console.log(JSON.stringify(await client.workflow.getHandle(subject).query<GoalWorkflowStatus>('goalWorkflowStatus'),null,2));
  else if(command==='message'){
   // The Update follows the verified Continue-As-New chain from the execution's first run.
   const history=await client.workflow.getHandle(subject).fetchHistory(),started=history.events?.find(event=>event.workflowExecutionStartedEventAttributes)?.workflowExecutionStartedEventAttributes;
   if(!started?.firstExecutionRunId)throw Error('Goal execution start not found: '+subject);
   console.log(JSON.stringify(await submitGoalMessage(client,{workflowId:subject,runId:started.firstExecutionRunId,goalChain:true},{messageId:rest[0],text:rest.slice(1).join(' ')})));
  }
  else console.log(JSON.stringify(await client.workflow.getHandle(subject).result() as GoalWorkflowResult,null,2));
 }catch(error){console.error(error instanceof Error?error.message:error);process.exitCode=1;}
 finally{await connection.close();}
}
