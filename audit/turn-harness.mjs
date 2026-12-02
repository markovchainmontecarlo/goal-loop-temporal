/** Drives one goalWorkflowTurn of a built implementation root (this repository or the reference package) through the real Claude ACP
 * adapter against the scripted loopback model, and returns every Anthropic Messages request body the adapter sent. Runs reuse one fixed
 * directory, identity and Git dates, so two roots driven in sequence see identical absolute paths and checkout state. */
import {cpSync,mkdirSync,readFileSync,rmSync,existsSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {startScriptedModel} from '../src/scripted-model.mjs';

export const repository=fileURLToPath(new URL('..',import.meta.url));
const example=join(repository,'examples','slugify');
const DATE='2026-01-01T00:00:00Z';
export const resource={host:'parity',storage:'/parity',version:'1'};
export const backend={kind:'acp',agent:'claude',model:'claude-sonnet-4-6',effort:'medium'};
const profile={id:'claude',builtin:'claude',authentication:{mode:'existing',expectedKind:'api_key'}};

/** A fresh workspace (example GOAL.md and HANDOFF.md, or the given handoff) and a Git target with a fixed-date baseline commit. */
export function prepare(out,{handoff}={}){
 rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true});
 const workspace=join(out,'workspace'),target=join(out,'target'),home=join(out,'home');
 cpSync(join(example,'workspace'),workspace,{recursive:true});cpSync(join(example,'target'),target,{recursive:true});mkdirSync(join(home,'.claude'),{recursive:true});
 if(handoff!==undefined)writeFileSync(join(workspace,'HANDOFF.md'),handoff);
 const git=(...args)=>execFileSync('git',args,{cwd:target,env:{...process.env,GIT_AUTHOR_DATE:DATE,GIT_COMMITTER_DATE:DATE}});
 git('init','-q','-b','main');git('add','-A');git('-c','user.name=Goal Loop Example','-c','user.email=example@goal-loop.invalid','commit','-q','-m','Slugify example baseline');
 const goalText=readFileSync(join(workspace,'GOAL.md'),'utf8');
 return {out,workspace,target,home,goal:{revision:0,sha256:createHash('sha256').update(goalText).digest('hex'),text:goalText}};
}

/** The admitted Goal input the turns carry: fresh sessions, as API-key admission requires. */
export const goalInput=goal=>({resource,goalSha256:goal.sha256,backend,sessions:{assess:'fresh',work:'fresh'},bounds:{workRounds:2,turnTimeoutMs:600000}});

/** Run one turn: `request` is the GoalTurnRequest without input and goal; `script` is the scripted-model script for this turn. */
export async function runTurn(root,prepared,{request,script,identity={workflowId:'goal-parity',runId:'run-parity',activityId:'1',attempt:1}}){
 const {workspace,target,home,goal,out}=prepared;
 const require=createRequire(join(root,'package.json'));
 // The implementation's own @temporalio/testing, so Context.current() resolves in that root's @temporalio/activity.
 const {MockActivityEnvironment}=require('@temporalio/testing');
 const {createGoalWorkflowActivities}=await import(pathToFileURL(join(root,'dist/src/goal-workflow-host.js')).href);
 const bodies=[];const model=await startScriptedModel(script,{onRequest:body=>bodies.push(body)});
 const saved={...process.env};
 Object.assign(process.env,{HOME:home,ANTHROPIC_API_KEY:'dummy-local-only',ANTHROPIC_BASE_URL:model.url,CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',GIT_AUTHOR_DATE:DATE,GIT_COMMITTER_DATE:DATE});
 delete process.env.PIPELINE_WRITER_LOCK_FDS;
 try{
  const activities=createGoalWorkflowActivities({resource,workspace,target},{resource,sources:[{id:'workspace',path:workspace},{id:'target',path:target}],backends:[backend],evidenceRoot:join(out,'agent-evidence'),acpProfiles:[profile]});
  const env=new MockActivityEnvironment({workflowExecution:{workflowId:identity.workflowId,runId:identity.runId},activityId:identity.activityId,attempt:identity.attempt,heartbeatTimeoutMs:0});
  const result=await env.run(activities.goalWorkflowTurn,{input:goalInput(goal),goal,...request});
  return {result,bodies,directory:result.evidence?.directory};
 }finally{for(const key of Object.keys(process.env))if(!(key in saved))delete process.env[key];Object.assign(process.env,saved);await model.close();}
}

const text=content=>typeof content==='string'?content:(content??[]).map(block=>block.type==='text'?block.text:'').join('');
/** The role conversation's first Messages request: the prompt, system and tool surface the model saw. */
export function roleRequest(bodies){
 const body=bodies.find(row=>row.stream&&/You are the independent assessment agent|Work toward the confirmed goal/.test(text(row.messages?.[0]?.content)));
 if(!body)throw Error('No role request captured');
 return body;
}
export const promptText=body=>text(body.messages[0].content);
export const toolSurface=body=>(body.tools??[]).map(tool=>({name:tool.name,description:tool.description,input_schema:tool.input_schema}));
export const evidenceFiles=directory=>existsSync(directory)?execFileSync('ls',[directory],{encoding:'utf8'}).split('\n').filter(Boolean):[];
