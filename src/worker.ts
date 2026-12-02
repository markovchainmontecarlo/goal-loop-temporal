/** Runs Plain Goal Direct: the goalWorkflow loop and its host Activities for one run directory (host.json and goal-host.json). */
import {NativeConnection,Worker} from '@temporalio/worker';
import {Client,Connection} from '@temporalio/client';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createGoalWorkflowActivities,validateGoalHost,type GoalHostOptions} from './goal-workflow-host.js';
import {agentTaskQueue,type AgentHostOptions} from './authoring-host.js';

const readJson=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
/** The run directory's native configuration: the agent host (resource, backends, ACP profiles) and the goal host (workspace and target). */
export function readRunConfiguration(directory:string){
 const agentHost=readJson(join(directory,'host.json')) as AgentHostOptions,goalHost=readJson(join(directory,'goal-host.json')) as GoalHostOptions;
 return {agentHost,goalHost,taskQueue:agentTaskQueue(validateGoalHost(goalHost).resource)};
}
/** A Worker on the resource-qualified queue. The client lets each turn forward messages accepted while it runs to the live session. */
export async function createGoalWorker({connection,client,directory}:{connection:NativeConnection;client:Client;directory:string}){
 const {agentHost,goalHost,taskQueue}=readRunConfiguration(directory);
 const worker=await Worker.create({connection,taskQueue,workflowsPath:fileURLToPath(new URL('./goal-workflow.js',import.meta.url)),activities:createGoalWorkflowActivities(goalHost,agentHost,{client})});
 return {worker,taskQueue};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const directory=resolve(process.argv[2]??'');
 if(!process.argv[2]){console.error('usage: npm run worker -- <run-directory>');process.exit(2);}
 const address=process.env.TEMPORAL_ADDRESS??'localhost:7233';
 const connection=await NativeConnection.connect({address}),clientConnection=await Connection.connect({address});
 const {worker,taskQueue}=await createGoalWorker({connection,client:new Client({connection:clientConnection}),directory});
 console.log(`Worker polling ${taskQueue} on ${address}. Stop with Ctrl-C.`);
 try{await worker.run();}finally{await clientConnection.close();await connection.close();}
}
