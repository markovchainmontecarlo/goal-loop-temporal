/** One foreground command that runs a Plain Goal Direct goal end to end: by default the slugify example in a disposable workspace and Git
 * target, or an existing --workspace (GOAL.md, HANDOFF.md) and --target checkout. It writes the run directory's native configuration, owns an ephemeral Temporal dev server, runs the same Worker and start path as `npm run worker` and
 * `npm run goal`, waits for the Goal result, prints it with its evidence locations and shuts everything down.
 * Both routes use the Claude account profile and the default sessions (assessor continuing, worker fresh).
 * Default: credential-free, through the real Claude ACP adapter against the scripted loopback model. --live: the signed-in Claude account. */
import {TestWorkflowEnvironment} from '@temporalio/testing';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,readdirSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {createGoalWorker} from './worker.js';
import {startGoal} from './cli.js';
import {startScriptedModel,scriptedAccount} from './scripted-model.mjs';
import type {GoalWorkflowResult} from './goal-workflow-host.js';

const {values}=parseArgs({options:{live:{type:'boolean',default:false},script:{type:'string',default:'achieved'},rounds:{type:'string'},out:{type:'string'},workspace:{type:'string'},target:{type:'string'},model:{type:'string'},effort:{type:'string'}}});
const repository=fileURLToPath(new URL('../../',import.meta.url)),example=join(repository,'examples','slugify');
const live=values.live,rounds=values.rounds===undefined?undefined:Number(values.rounds);
if(rounds!==undefined&&(!Number.isSafeInteger(rounds)||rounds<0))throw Error('--rounds must be a whole number');
const temporal=(()=>{try{return execFileSync('which',['temporal'],{encoding:'utf8'}).trim();}catch{throw Error('The Temporal CLI (temporal) must be on PATH; see the README prerequisites');}})();

// 1. The workspace (GOAL.md, HANDOFF.md, evidence) and a separate target checkout: given, or disposable copies of the example.
const out=values.out?resolve(values.out):mkdtempSync(join(tmpdir(),'goal-loop-'));
const workspace=values.workspace?resolve(values.workspace):join(out,'workspace'),target=values.target?resolve(values.target):join(out,'target'),home=join(out,'home');
mkdirSync(out,{recursive:true});
const git=(...args:string[])=>execFileSync('git',args,{cwd:target,encoding:'utf8'}).trim();
if(!values.workspace)cpSync(join(example,'workspace'),workspace,{recursive:true});
if(!values.target){
 cpSync(join(example,'target'),target,{recursive:true});
 git('init','-q','-b','main');git('add','-A');git('-c','user.name=Goal Loop Example','-c','user.email=example@goal-loop.invalid','commit','-q','-m','Slugify example baseline');
}

// 2. The run directory's native configuration: agent host, goal host and Goal input with the bound GOAL.md hash.
const resource={host:'local',storage:out,version:'goal-loop-temporal-v1'};
const profile={id:'claude',builtin:'claude',authentication:{mode:'existing',expectedKind:'account'}};
const backend={kind:'acp',agent:'claude',model:values.model??(live?'opus':'claude-sonnet-4-6'),effort:values.effort??'medium'};
const write=(name:string,value:unknown)=>writeFileSync(join(out,name),JSON.stringify(value,null,2)+'\n');
write('host.json',{resource,sources:[{id:'workspace',path:workspace},{id:'target',path:target}],backends:[backend],evidenceRoot:join(out,'agent-evidence'),acpProfiles:[profile]});
write('goal-host.json',{resource,workspace,target});
write('input.json',{resource,goalSha256:createHash('sha256').update(readFileSync(join(workspace,'GOAL.md'))).digest('hex'),backend,...(rounds===undefined?{}:{bounds:{workRounds:rounds}})});

// 3. Ephemeral Temporal server owned by this command (started before the credential-free environment below applies).
const env=await TestWorkflowEnvironment.createLocal({server:{executable:{type:'existing-path',path:temporal}}});
// 4. Credential-free route: a disposable HOME whose Claude settings point the adapter at the scripted loopback model (scriptedAccount).
// --script names a shipped example script (achieved, exhausted) or a script file path.
const scriptPath=/[\\/]|\.json$/.test(values.script)?resolve(values.script):join(example,'scripts',values.script+'.json');
const model=live?undefined:await startScriptedModel(JSON.parse(readFileSync(scriptPath,'utf8')));
if(model)Object.assign(process.env,scriptedAccount(home,model.url));

// 5. The same Worker and start path, then the Goal result.
let result:GoalWorkflowResult,workflowId:string;
try{
 const {worker}=await createGoalWorker({connection:env.nativeConnection,client:env.client,directory:out});
 ({workflowId}=await startGoal(env.client,out));
 console.log(`Started ${workflowId} (${live?'live Claude account':'credential-free scripted model: '+values.script}); run directory ${out}`);
 result=await worker.runUntil(env.client.workflow.getHandle(workflowId).result() as Promise<GoalWorkflowResult>);
}finally{await env.teardown();await model?.close();}
write('result.json',{workflowId,...result});

// 6. Where to look.
const files=(directory:string):string[]=>readdirSync(directory).flatMap(name=>{const path=join(directory,name);return statSync(path).isDirectory()?files(path):[path];});
console.log(JSON.stringify({workflowId,state:result.state,workRoundsUsed:result.workRoundsUsed,assessments:result.assessments,reason:result.reason,unsettled:result.unsettled},null,2));
console.log('\nTurn evidence (request.json holds the turn context and principles; provider.jsonl the ACP stream; observations.jsonl the tool ledger; report-submission.json the report):');
for(const turn of result.evidence)console.log(' ',turn.directory);
console.log('\nResult:',join(out,'result.json'));
console.log('Workspace:',workspace,'('+files(workspace).filter(path=>!path.includes('/evidence/')).map(path=>path.slice(workspace.length+1)).join(', ')+')');
try{console.log('Target commits:\n'+git('log','--format=  %h %s'));}catch{console.log('Target:',target,'(not a Git checkout; no commits)');}
