/** Runs Goal Loop: the goalWorkflow loop and its host Activities for one run directory (host.json and goal-host.json). */
import {NativeConnection,Worker} from '@temporalio/worker';
import {Client,Connection} from '@temporalio/client';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {startScriptedModel,scriptedAccount,scriptPath} from './scripted-model.mjs';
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
 const worker=await Worker.create({connection,namespace:client.options.namespace,taskQueue,workflowsPath:fileURLToPath(new URL('./goal-workflow.js',import.meta.url)),activities:createGoalWorkflowActivities(goalHost,agentHost,{client})});
 return {worker,taskQueue};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {positionals,values}=parseArgs({allowPositionals:true,options:{script:{type:'string'}}});
 if(positionals.length!==1){console.error('usage: npm run worker -- <run-directory> [--script <achieved|exhausted|file.json>]');process.exit(2);}
 const directory=resolve(positionals[0]);
 // --script: credential-free turns through the real Claude adapter against the scripted loopback model, in a disposable HOME under the run directory.
 const model=values.script?await startScriptedModel(JSON.parse(readFileSync(scriptPath(values.script),'utf8'))):undefined;
 if(model)Object.assign(process.env,scriptedAccount(join(directory,'home'),model.url));
 const address=process.env.TEMPORAL_ADDRESS??'localhost:7233';
 const connection=await NativeConnection.connect({address}),clientConnection=await Connection.connect({address});
 const {worker,taskQueue}=await createGoalWorker({connection,client:new Client({connection:clientConnection,namespace:process.env.TEMPORAL_NAMESPACE??'default'}),directory});
 console.log(`Worker polling ${taskQueue} on ${address}. Stop with Ctrl-C.`);
 try{await worker.run();}finally{await clientConnection.close();await connection.close();await model?.close();}
}
