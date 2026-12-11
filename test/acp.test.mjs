// Local Goal Loop regression checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,existsSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runScenario,promptText,isRoleRequest,repository} from './turn-harness.mjs';

const root=repository;
const out=()=>mkdtempSync(join(tmpdir(),'goal-acp-'));
const goalTools=['mcp__goal__command','mcp__goal__write_handoff','mcp__goal__submit_report'];
const load={tool:'ToolSearch',input:{query:'select:'+goalTools.join(','),max_results:3}};
const submit=input=>({tool:'mcp__goal__submit_report',input});
const done={text:'Report submitted.'};
const assessment=(extra={})=>({decision:'continue',achieved:[],remaining:['slugify is not implemented'],progress:'Baseline only.',scope:{withinScope:true,concerns:[]},effects:[],nextWork:'Implement slugify.',assumptions:[],authority:null,wait:null,...extra});
const workReport=(extra={})=>({outcome:'progressed',summary:'Checked the target.',contribution:'Observed state.',verification:[],assumptions:[],...extra});
const initial={role:'assess',iteration:1,workRounds:2,workRoundsUsed:0,finalAssessment:false,messages:[],messageSequence:0};
const work={role:'work',iteration:2,workRounds:2,workRoundsUsed:0,finalAssessment:false,assessment:assessment(),messages:[],messageSequence:0};
const lines=path=>existsSync(path)?readFileSync(path,'utf8').split('\n').filter(Boolean).map(line=>JSON.parse(line)):[];
const submissions=directory=>lines(join(directory,'provider.jsonl')).filter(row=>row.type==='report-submission').map(({accepted,reason})=>({accepted,...(reason?{reason}:{})}));

test('assessor sessions carry the host tool surface, alias Bash to the host command and continue by default',async()=>{
 const run=await runScenario(root,out(),{turns:[{request:initial},{request:{...initial,iteration:3,workRoundsUsed:1}}],
  script:{assess:[[load,{tool:'Bash',input:{command:'git rev-parse --abbrev-ref HEAD'}},submit(assessment()),done],[load,submit(assessment()),done]]}});
 const [first,second]=run.results;
 assert.equal(first.state,'complete',first.reason);assert.equal(second.state,'complete',second.reason);
 // ACP session controls the runtime sent the adapter.
 const sent=run.acp.filter(row=>row.direction==='client-to-agent').map(row=>row.message);
 const created=sent.find(message=>message.method==='session/new').params;
 assert.deepEqual(created.mcpServers.map(server=>({type:server.type,name:server.name})),[{type:'http',name:'goal'}]);
 const options=created._meta.claudeCode.options;
 assert.deepEqual(options.toolAliases,{Bash:'mcp__goal__command'});assert.deepEqual(options.disallowedTools,['Bash']);
 assert.deepEqual(options.allowedTools,goalTools);assert.equal(options.persistSession,true);
 assert.deepEqual(sent.filter(message=>message.method==='session/set_config_option').slice(0,3).map(message=>[message.params.configId,message.params.value]),[['mode','bypassPermissions'],['model','claude-sonnet-4-6'],['effort','medium']]);
 // The default assessor session continues: the second turn loads the first turn's saved session.
 assert.ok(sent.some(message=>message.method==='session/load'));
 assert.equal(second.evidence.continuity.resumed,true);assert.equal(second.evidence.sessionId,first.evidence.sessionId);
 // What the model saw: no native Bash, the goal tools with the host's descriptions, the maintained prompt and the full principles.
 const bodies=run.bodies.filter(isRoleRequest),{createHostCommand}=await import(pathToFileURL(join(root,'dist/src/host-process.mjs')).href);
 assert.ok(!bodies[0].tools.some(tool=>tool.name==='Bash'));
 const command=bodies.flatMap(body=>body.tools).find(tool=>tool.name==='mcp__goal__command');
 assert.match(command.description,/^Run a foreground command in the working directory\. Background tasks are unavailable/);assert.ok(createHostCommand);
 const principles=readFileSync(join(root,'docs/engineering-principles.md'),'utf8'),prompt=promptText(bodies[0]);
 assert.ok(prompt.startsWith('You are the independent assessment agent for one turn of a durable goal workflow.'));
 assert.ok(prompt.includes('## Engineering principles\n'+principles));assert.ok(prompt.includes('Establish what remains across the whole outcome using the current state and applicable prior evidence. Start one checker in a fresh context window'));
 const {checkerPrompt}=await import(pathToFileURL(join(root,'src/goal-workflow-prompts.mjs')).href);
 assert.ok(prompt.includes(checkerPrompt));assert.ok(prompt.includes('Do not fork or copy this conversation into it.'));
 assert.ok(prompt.includes('Goal: '+join(realpathSync(run.prepared.workspace),'GOAL.md')));
 assert.ok(prompt.includes('Working notes: '+join(realpathSync(run.prepared.workspace),'HANDOFF.md')));
 assert.ok(prompt.endsWith('Submission confirms storage only; final host validation and effect settlement still determine completion.'));
 // The aliased Bash call is a recorded host command effect with its result.
 const ledger=lines(join(first.evidence.directory,'observations.jsonl'));
 assert.deepEqual(ledger.filter(row=>row.type==='intent').map(row=>[row.tool,row.args.command]),[['command','git rev-parse --abbrev-ref HEAD']]);
 assert.equal(ledger.find(row=>row.type==='observation'&&row.tool==='command').value.stdout.trim(),'main');
 // Attempt evidence.
 for(const name of ['request.json','provider.jsonl','observations.jsonl','report-submission.json','terminal-result.json','provider-result.json'])assert.ok(existsSync(join(first.evidence.directory,name)),name);
 assert.equal(JSON.parse(readFileSync(join(first.evidence.directory,'request.json'),'utf8')).principles,principles);
});

for(const uncertain of [false,true])test('a continue report needs a saved HANDOFF plan'+(uncertain?' with uncertainty retained':'')+'; rejection is correctable',async()=>{
 const plan='# Handoff\n\n- Implement slugify in src/slugify.js and run node --test test/*.test.js.\n';
 const effect={id:'prior-turn',tool:'native-turn',args:{},reason:'Earlier action outcome unknown'};
 const report=assessment({effects:uncertain?[{id:effect.id,state:'uncertain',observationIds:[],explanation:'Investigate the earlier action before repetition.'}]:[]});
 const run=await runScenario(root,out(),{handoff:'# Handoff\n',turns:[{request:{...initial,effects:uncertain?[effect]:[]}}],script:{assess:[[load,submit(report),{tool:'mcp__goal__write_handoff',input:{text:plan}},submit(report),done]]}});
 const [result]=run.results;
 assert.equal(result.state,'complete',result.reason);
 assert.deepEqual(submissions(result.evidence.directory).map(row=>row.accepted),[false,true]);
 assert.match(submissions(result.evidence.directory)[0].reason,/A nonempty saved plan is required before work/);
 assert.equal(readFileSync(join(run.prepared.workspace,'HANDOFF.md'),'utf8'),plan);
 assert.deepEqual(result.report.effects,report.effects);
});

test('achievement needs a fresh observation in the turn; an unsupported claim is rejected and corrected',async()=>{
 const achieved=assessment({decision:'achieved',achieved:[{claim:'The check passes.',observationIds:['obs-1']}],remaining:[],nextWork:''});
 const run=await runScenario(root,out(),{turns:[{request:{...initial,finalAssessment:true,workRounds:0}}],script:{assess:[[load,submit(achieved),{tool:'mcp__goal__command',input:{command:'git status --short'}},submit(achieved),done]]}});
 const [result]=run.results;
 assert.equal(result.state,'complete',result.reason);assert.equal(result.report.decision,'achieved');
 assert.deepEqual(submissions(result.evidence.directory).map(row=>row.accepted),[false,true]);
 assert.match(submissions(result.evidence.directory)[0].reason,/require fresh non-context observation in this turn/);
});

test('an interrupted host command ends the work turn; its unsettled effects must be addressed by the next assessment',async()=>{
 const identity=activityId=>({workflowId:'goal-acp',runId:'run-acp',activityId,attempt:1});
 const effects=['run-acp/1/1:native-turn','run-acp/1/1:act-1'];
 const settled=assessment({effects:effects.map(id=>({id,state:'settled',observationIds:['obs-1'],explanation:'Observed the target log and status.'}))});
 const run=await runScenario(root,out(),{
  turns:[{request:work,identity:identity('1')},{request:{...initial,iteration:3,workRoundsUsed:1,workFailure:'interrupted',review:{workflowId:'goal-acp',runId:'run-acp',activityId:'1',attempt:1,incomplete:'interrupted'}},identity:identity('2')}],
  script:{work:[[load,{tool:'mcp__goal__command',input:{command:'sleep 30',timeout:500}},submit(workReport()),done]],assess:[[load,{tool:'mcp__goal__command',input:{command:'git log --oneline'}},submit(assessment()),submit(settled),done]]}});
 const [worked,assessed]=run.results;
 assert.equal(worked.state,'incomplete');assert.equal(worked.kind,'uncertain');
 assert.deepEqual(worked.effects.map(effect=>effect.id),effects);
 // The work round still ends in a commit labelled with its actual outcome.
 const commits=lines(join(worked.evidence.directory,'commits.jsonl')).map(row=>row.message);
 assert.equal(commits.length,2);assert.match(commits[1],/^Goal direct work round 0: incomplete \(uncertain\)/);
 assert.equal(assessed.state,'complete',assessed.reason);assert.deepEqual(assessed.effects.map(effect=>effect.id),effects);
 assert.deepEqual(submissions(assessed.evidence.directory).map(row=>row.accepted),[false,true]);
 assert.match(submissions(assessed.evidence.directory)[0].reason,/must address exactly the supplied uncertain effects/);
 assert.ok(promptText(run.bodies.filter(isRoleRequest).at(-1)).includes('## Latest working turn did not complete\ninterrupted'));
});
