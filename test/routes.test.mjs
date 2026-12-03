// Controlled ACP checks of the restored host routes: targetless runs with a capability module, the built-in preview and a designated
// planning location. Each drives goalWorkflowTurn Activities through the real Claude ACP adapter against the scripted model
// (test/turn-harness.mjs); GOAL_IMPLEMENTATION_ROOT selects the built implementation, as in acp.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,existsSync,readdirSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runScenario,isRoleRequest,promptText,repository,capabilityHost,previewHost,planningHost} from './turn-harness.mjs';

const root=process.env.GOAL_IMPLEMENTATION_ROOT??repository;
const out=()=>realpathSync(mkdtempSync(join(tmpdir(),'goal-routes-')));
const load=tools=>({tool:'ToolSearch',input:{query:'select:'+tools.map(name=>'mcp__goal__'+name).join(','),max_results:tools.length}});
const submit=input=>({tool:'mcp__goal__submit_report',input});
const done={text:'Report submitted.'};
const assessment=(extra={})=>({decision:'continue',achieved:[],remaining:['slugify is not implemented'],progress:'Baseline only.',scope:{withinScope:true,concerns:[]},effects:[],nextWork:'Implement slugify.',assumptions:[],authority:null,wait:null,...extra});
const workReport=(extra={})=>({outcome:'progressed',summary:'Used the admitted tools.',contribution:'Observed state.',verification:[],assumptions:[],...extra});
const assess={role:'assess',iteration:1,workRounds:2,workRoundsUsed:0,finalAssessment:false,messages:[],messageSequence:0};
const work={role:'work',iteration:2,workRounds:2,workRoundsUsed:0,finalAssessment:false,assessment:assessment(),messages:[],messageSequence:0};
const lines=path=>existsSync(path)?readFileSync(path,'utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line)):[];
const ledger=directory=>lines(join(directory,'observations.jsonl'));
/** Goal tools a role's conversation was offered across its requests (deferred MCP tools appear once ToolSearch loads them). */
const offered=(run,role)=>new Set(run.bodies.filter(isRoleRequest).filter(body=>promptText(body).startsWith('You are the independent assessment agent')===(role==='assess')).flatMap(body=>body.tools.map(tool=>tool.name)));
const submissions=directory=>lines(join(directory,'provider.jsonl')).filter(row=>row.type==='report-submission').map(({accepted,reason})=>({accepted,...(reason?{reason}:{})}));

// openspec/specs/architecture/goal-workflows/fresh-role-sessions-and-capabilities: "Assessor requests a capability-module action" and
// "Native local Goal admission"; architecture/goal-workflows/direct-worker-execution; product/package-and-cli/standard-goal-admission.
test('a targetless run offers workspace reading and capability observe tools to the assessor and capability act tools only to the worker',async()=>{
 const run=await runScenario(root,out(),{host:capabilityHost,turns:[{request:assess},{request:work}],script:{
  assess:[[load(['list_workspace','read_workspace','search_workspace','inventory_status','command','write_handoff','submit_report']),{tool:'mcp__goal__read_workspace',input:{path:'HANDOFF.md'}},{tool:'mcp__goal__inventory_status',input:{}},{tool:'mcp__goal__command',input:{command:'pwd'}},submit(assessment()),done]],
  work:[[load(['inventory_status','record_delivery','submit_report']),{tool:'mcp__goal__record_delivery',input:{item:'crate-1'}},submit(workReport()),done]]}});
 const [assessed,worked]=run.results;
 assert.equal(assessed.state,'complete',assessed.reason);assert.equal(worked.state,'complete',worked.reason);
 const requests=[assessed,worked].map(result=>JSON.parse(readFileSync(join(result.evidence.directory,'request.json'),'utf8')));
 assert.equal(requests[0].target,undefined,'targetless request carries no target');assert.equal(requests[0].capabilities.settings.count,3);
 // The goal tools each role's conversation was offered, and the ledger of what ran.
 const assessorTools=offered(run,'assess'),workerTools=offered(run,'work');
 for(const name of ['list_workspace','read_workspace','search_workspace','inventory_status'])assert.ok(assessorTools.has('mcp__goal__'+name),name+' offered to the assessor');
 assert.ok(!assessorTools.has('mcp__goal__record_delivery'),'capability act tool is unavailable to the assessor');
 assert.ok(workerTools.has('mcp__goal__record_delivery'),'capability act tool offered to the worker');
 const observed=ledger(assessed.evidence.directory).filter(row=>row.type==='observation');
 assert.match(observed.find(row=>row.tool==='read_workspace').value.text,/slugify/);
 assert.deepEqual(observed.find(row=>row.tool==='inventory_status').value,{role:'assess',count:3});
 // Without a target, host commands and the ACP session run in the workspace.
 assert.equal(observed.find(row=>row.tool==='command').value.stdout.trim(),run.prepared.workspace,'targetless command runs in the workspace');
 const sessions=run.acp.filter(row=>row.message?.method==='session/new');
 assert.ok(sessions.length&&sessions.every(row=>row.message.params.cwd===run.prepared.workspace),'targetless sessions start in the workspace');
 const acted=ledger(worked.evidence.directory);
 assert.deepEqual(acted.filter(row=>row.type==='intent').map(row=>[row.tool,row.args]),[['record_delivery',{item:'crate-1'}]],'capability act is a recorded effect');
 assert.equal(readFileSync(join(run.prepared.workspace,'deliveries.log'),'utf8'),'crate-1\n');
 assert.ok(lines(join(worked.evidence.directory,'provider.jsonl')).some(row=>row.type==='capability-cleanup-settled'));
});

// architecture/development-execution/role-and-ownership-boundaries: "One candidate preview and browser owner" (Worker scripts browser
// interaction) and "Undeclared preview"; experience/goal-workflows/explicit-run-goal-entry: "Built-in preview declared".
test('a declared preview gives the worker open_preview, which starts the command and a host browser server and settles both at turn end',async()=>{
 const run=await runScenario(root,out(),{host:previewHost,turns:[{request:assess},{request:work}],script:{
  assess:[[load(['write_handoff','submit_report']),submit(assessment()),done]],
  work:[[load(['open_preview','submit_report']),{tool:'mcp__goal__open_preview',input:{}},submit(workReport()),done]]}});
 const [assessed,worked]=run.results;
 assert.equal(assessed.state,'complete',assessed.reason);assert.equal(worked.state,'complete',worked.reason);
 assert.ok(!offered(run,'assess').has('mcp__goal__open_preview'),'the assessor has no preview tool');
 assert.ok(offered(run,'work').has('mcp__goal__open_preview'),'the worker is offered open_preview');
 const opened=ledger(worked.evidence.directory).find(row=>row.type==='observation'&&row.tool==='open_preview').value;
 assert.equal(opened.state,'open',JSON.stringify(opened));
 assert.match(opened.origin,/^http:\/\/127\.0\.0\.1:\d+\/$/);assert.match(opened.endpoint,/^ws:\/\/(127\.0\.0\.1|\[::1\]):\d+\//);
 assert.ok(existsSync(join(opened.client,'package.json')),'compatible Playwright client path');
 const observations=join(worked.evidence.directory,'worker-observations');
 assert.equal(opened.observationDirectory,observations);assert.match(opened.launch.sourceTree,/^[0-9a-f]{40}$/,'launch binds the target source tree');
 assert.deepEqual(readdirSync(observations).filter(name=>name.startsWith('launch-')),['launch-1.json']);
 const events=lines(join(worked.evidence.directory,'provider.jsonl')).map(row=>row.type);
 assert.ok(events.includes('preview-cleanup-settled'),'preview and browser settle at turn end');
 await assert.rejects(fetch(opened.origin,{signal:AbortSignal.timeout(2000)}),'the preview command no longer serves after the turn');
});

// architecture/agent-access/explicit-adapter-provisioning; product/agent-authoring/available-backend-routes; architecture/goal-workflows/
// fresh-role-sessions-and-capabilities ("Native local Goal admission"); experience/agent-access/existing-authentication.
test('a Codex goal turn runs the pinned patched adapter with the goal bridge and full role prompt; a turn without a report is refused',async()=>{
 const run=await runScenario(root,out(),{codex:true,turns:[{request:assess}]});
 const [result]=run.results;
 assert.equal(result.state,'incomplete');assert.equal(result.kind,'invalid-output','the endpoint answers without a report');
 const created=run.acp.find(row=>row.message?.method==='session/new').message.params;
 assert.equal(created.cwd,run.prepared.target);assert.deepEqual(created.mcpServers.map(server=>server.name),['goal']);
 const provider=lines(join(result.evidence.directory,'provider.jsonl'));
 assert.equal(provider.find(row=>row.type==='authentication').status.kind,'api_key');
 assert.equal(provider.find(row=>row.type==='session').configOptions.find(option=>option.id==='mode').currentValue,'agent-full-access','the native full-access default');
 const [body]=run.bodies;
 assert.equal(body.model,'gpt-6-sol');assert.equal(body.reasoning.effort,'low');
 const prompt=body.input.at(-1).content[0].text,sent=run.acp.find(row=>row.message?.method==='session/prompt').message.params.prompt[0].text;
 assert.ok(prompt.startsWith('You are the independent assessment agent'),'the assessor prompt reaches Codex');
 assert.equal(prompt,sent,'the model receives the complete ACP-bound prompt');
});

// architecture/goal-workflows/plan-write-before-work-handoff: "Continue without a plan save"; fresh-role-sessions-and-capabilities:
// "Scoped canonical planning effects" (Planning location and eligibility).
test('a designated planning location is written natively by the assessor and validated before the worker handoff',async()=>{
 const plan='# Plan\n\n- Implement slugify in src/slugify.js.\n- Run node --test test/*.test.js.\n';
 const dir=out();
 const file=join(dir,'planning','PLAN.md');
 const second=await runScenario(root,dir,{host:planningHost,turns:[{request:assess}],script:{assess:[[load(['write_handoff','submit_report']),submit(assessment()),{tool:'Write',input:{file_path:file,content:'# Plan\n\n## Steps\n'}},submit(assessment()),{tool:'Write',input:{file_path:file,content:plan}},submit(assessment()),done]]}});
 const [result]=second.results;
 assert.equal(result.state,'complete',result.reason);
 // A missing plan and a headings-only (unusable) plan are both rejected before the worker handoff; the usable plan is accepted.
 const rows=submissions(result.evidence.directory);
 assert.deepEqual(rows.map(row=>row.accepted),[false,false,true]);
 assert.match(rows[0].reason,/designated plan is missing/);assert.match(rows[1].reason,/nonempty saved plan is required/);
 assert.equal(readFileSync(join(dir,'planning','PLAN.md'),'utf8'),plan);
 const request=JSON.parse(readFileSync(join(result.evidence.directory,'request.json'),'utf8'));
 assert.equal(request.planning.root,join(dir,'planning'));assert.equal(request.planningEligible,true);
 assert.match(request.planningInstructions[0].text,/Planning procedure/);
 assert.ok(offered(second,'assess').has('mcp__goal__submit_report')&&!offered(second,'assess').has('mcp__goal__write_plan'),'Plain Goal Direct has no write_plan route; the plan is written natively');
});
