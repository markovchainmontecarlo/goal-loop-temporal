// Local Goal Loop regression checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,realpathSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {repository} from './turn-harness.mjs';

const root=repository;
const {validateGoalHost,resolveGoalProvider,admitGoalInput}=await import(pathToFileURL(join(root,'dist/src/goal-workflow-host.js')).href);
const {resolveAcpProfile}=await import(pathToFileURL(join(root,'dist/src/agent-acp.mjs')).href);
const sha256=text=>createHash('sha256').update(text).digest('hex');
const resource={host:'fixture',storage:'/fixture',version:'1'};

function fixture(){
 const dir=realpathSync(mkdtempSync(join(tmpdir(),'goal-host-'))),workspace=join(dir,'workspace'),target=join(dir,'target');
 mkdirSync(workspace);mkdirSync(target);writeFileSync(join(workspace,'GOAL.md'),'# Goal\n');
 const module=join(dir,'capabilities.mjs'),source='export default ()=>({observe:{}});\n';writeFileSync(module,source);
 const procedure=join(dir,'procedure.md');writeFileSync(procedure,'# Procedure\n\nKeep PLAN.md current.\n');
 return {dir,workspace,target,procedure,capabilities:{module,sha256:sha256(source)}};
}
const preview={command:{executable:'node',args:['server.js']},origin:'http://127.0.0.1:{port}/'};

// architecture/goal-workflows/confirmed-goal-admission; architecture/goal-workflows/fresh-role-sessions-and-capabilities ("Native local Goal
// admission", "Scoped canonical planning effects": Planning location and eligibility); architecture/development-execution/
// role-and-ownership-boundaries ("One candidate preview and browser owner").
test('host admission: target or capability module, preview needs a target, designated planning stays outside protected authority',()=>{
 const f=fixture();
 const targetless=validateGoalHost({resource,workspace:f.workspace,capabilities:f.capabilities});
 assert.equal(targetless.target,undefined);assert.equal(targetless.handoff,'HANDOFF.md');
 assert.throws(()=>validateGoalHost({resource,workspace:f.workspace}),/A target or domain capability module is required/);
 assert.throws(()=>validateGoalHost({resource,workspace:f.workspace,capabilities:f.capabilities,preview}),/A built-in preview requires an admitted native target/);
 assert.equal(validateGoalHost({resource,workspace:f.workspace,target:f.target,preview}).preview.origin,preview.origin);
 assert.throws(()=>validateGoalHost({resource,workspace:f.workspace,target:f.target,capabilities:{...f.capabilities,sha256:'0'.repeat(64)}}),/Capability module differs from its pinned SHA-256/);
 const planning={root:join(f.dir,'plans'),artifacts:['PLAN.md'],instructions:[f.procedure]};
 const planned=validateGoalHost({resource,workspace:f.workspace,target:f.target,planning});
 assert.equal(planned.planning.root,join(f.dir,'plans'));
 assert.throws(()=>validateGoalHost({resource,workspace:f.workspace,capabilities:f.capabilities,planning}),/Planning writes require an admitted native target/);
 assert.throws(()=>validateGoalHost({resource,workspace:f.workspace,target:f.target,planning:{...planning,root:'plans'}}),/Absolute canonical planning root required/);
 assert.throws(()=>validateGoalHost({resource,workspace:f.workspace,target:f.target,planning:{...planning,root:f.dir}}),/Canonical planning root cannot own the application target/);
 assert.throws(()=>validateGoalHost({resource,workspace:f.workspace,target:f.target,planning:{root:f.workspace,artifacts:['HANDOFF.md'],instructions:[f.procedure]}}),/overlap protected authority/);
 assert.throws(()=>validateGoalHost({resource,workspace:f.workspace,target:f.target,planning:{...planning,instructions:[join(f.dir,'missing.md')]}}),/ENOENT|Readable absolute planning instructions required/);
 assert.throws(()=>validateGoalHost({resource,workspace:f.workspace,target:f.target,planning:{...planning,cli:join(f.dir,'missing-cli')}}),/Selected planning CLI unavailable/);
});

test('the standalone host refuses settings of arrangements it does not include',()=>{
 const f=fixture();
 for(const extra of [{preparationReview:{backend:{kind:'acp',agent:'claude',model:'opus',effort:'medium'},instructions:[f.procedure]}},{developmentTemplate:{path:join(f.dir,'template.json'),sha256:'0'.repeat(64)}}])
  assert.throws(()=>validateGoalHost({resource,workspace:f.workspace,target:f.target,...extra}),/Unrecognized key/);
 const input={resource,goalSha256:'a'.repeat(64),backend:{kind:'acp',agent:'claude',model:'opus',effort:'medium'}};
 for(const extra of [{preparation:{rounds:3}},{predecessor:{workflowId:'w',runId:'r'}},{alternating:{order:['direct','development'],graphPolicy:'retire-at-phase-boundary'}}])
  assert.throws(()=>admitGoalInput({...input,...extra},{resource},{resource}),/Unrecognized key/);
});

const claude={id:'claude',builtin:'claude',authentication:{mode:'existing',expectedKind:'account'}};
const codex={id:'codex',builtin:'codex',runtimeHome:'/codex-home',authentication:{mode:'existing',expectedKind:'account'}};
const backends={claude:{kind:'acp',agent:'claude',model:'opus',effort:'medium'},codex:{kind:'acp',agent:'codex',model:'gpt-5.5',effort:'high'},api:{kind:'acp',agent:'claude-api',model:'opus',effort:'medium'}};

// experience/agent-access/provider-selection ("Preferred option unavailable", "No permitted option", "Recovery", "Metadata does not
// establish inference availability"); experience/agent-access/honest-provider-metadata.
test('ordered provider selection validates the whole list, then probes in order and selects the first observed available backend',async()=>{
 const f=fixture(),host={resource,workspace:f.workspace,target:f.target};
 const agent={resource,sources:[{id:'workspace',path:f.workspace},{id:'target',path:f.target}],backends:Object.values(backends),evidenceRoot:join(f.dir,'agent-evidence'),acpProfiles:[claude,codex,{id:'claude-api',builtin:'claude',authentication:{mode:'existing',expectedKind:'api_key'}}]};
 const input={resource,goalSha256:'a'.repeat(64),backend:backends.claude};
 const probed=[];
 const outcomes={claude:{state:'incomplete',kind:'permission',reason:'Not signed in'},codex:{state:'complete',metadata:{authentication:{kind:'account',account:{email:'user@example.com'}}}}};
 const selected=await resolveGoalProvider(input,host,agent,{backends:[backends.claude,backends.codex],probe:async(profile)=>{probed.push(profile.id);return outcomes[profile.id];}});
 assert.deepEqual(probed,['claude','codex']);
 assert.equal(selected.state,'selected');assert.deepEqual(selected.input.backend,backends.codex);
 assert.deepEqual(selected.observations.map(row=>row.state),['unavailable','available']);
 assert.match(selected.inferenceAvailability,/^unknown/);
 // An unknown observation never selects; API authentication cannot continue sessions, so it is unavailable for the default sessions.
 const none=await resolveGoalProvider(input,host,agent,{backends:[backends.claude,backends.api],probe:async()=>{throw Error('probe timed out');}});
 assert.equal(none.state,'unavailable');assert.deepEqual(none.observations.map(row=>row.state),['unknown','unavailable']);
 const identityless=await resolveGoalProvider(input,host,agent,{backends:[backends.claude],probe:async()=>({state:'complete',metadata:{authentication:{kind:'account'}}})});
 assert.equal(identityless.observations[0].state,'unknown','continuing sessions need an observed account identity');
 await assert.rejects(resolveGoalProvider(input,host,agent,{backends:[{...backends.claude,model:'other'}],probe:async()=>outcomes.codex}),/Ordered backend is not admitted by host/);
 await assert.rejects(resolveGoalProvider({...input,predecessor:{workflowId:'w',runId:'r'}},host,agent,{backends:[backends.claude],probe:async()=>outcomes.codex}),/Unrecognized key/);
 await assert.rejects(resolveGoalProvider(input,host,agent,{backends:[],probe:async()=>outcomes.codex}),/explicitly authorized ordered backend list/);
});

// architecture/agent-access/explicit-adapter-provisioning ("Codex runtime home omitted"); product/agent-authoring/available-backend-routes.
test('a Codex profile is admitted for a native target and resolves the pinned patched adapter; without runtimeHome it is refused',()=>{
 const f=fixture(),host=validateGoalHost({resource,workspace:f.workspace,target:f.target});
 const agent={resource,backends:[backends.codex],acpProfiles:[codex]};
 assert.equal(admitGoalInput({resource,goalSha256:'a'.repeat(64),backend:backends.codex},host,agent).profile.builtin,'codex');
 const {runtimeHome:_,...homeless}=codex;
 assert.throws(()=>resolveAcpProfile(homeless),error=>error.kind==='unsupported'&&/Codex scoped profile requires an explicitly selected existing runtimeHome/.test(error.message));
 const resolved=resolveAcpProfile({...codex,runtimeHome:f.dir});
 assert.equal(resolved.executable,process.execPath);assert.equal(resolved.args[0],join(realpathSync(root),'dist/src/codex-acp-patched.mjs'));assert.ok(existsSync(resolved.args[0]));
});
