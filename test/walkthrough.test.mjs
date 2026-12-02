// The credential-free walkthrough end to end: `node dist/src/walkthrough.js` owns an ephemeral Temporal server, runs the Worker and the
// Goal through the real Claude ACP adapter against the scripted model, and leaves its run directory for inspection.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync,execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const repository=fileURLToPath(new URL('..',import.meta.url));
function walkthrough(...args){
 const out=mkdtempSync(join(tmpdir(),'goal-walkthrough-')),env={...process.env};delete env.PIPELINE_WRITER_LOCK_FDS;
 const child=spawnSync(process.execPath,['dist/src/walkthrough.js','--out',out,...args],{cwd:repository,env,encoding:'utf8'});
 assert.equal(child.status,0,child.stderr.slice(-4000));
 const result=JSON.parse(readFileSync(join(out,'result.json'),'utf8'));
 const commits=execFileSync('git',['log','--format=%s'],{cwd:join(out,'target'),encoding:'utf8'}).trim().split('\n');
 return {out,result,commits,stdout:child.stdout};
}
const request=turn=>JSON.parse(readFileSync(join(turn.directory,'request.json'),'utf8'));

test('the achieved walkthrough implements slugify in one work round with a continuing assessor session',()=>{
 const {out,result,commits}=walkthrough();
 assert.equal(result.state,'achieved');assert.equal(result.workRoundsUsed,1);assert.equal(result.assessments,2);assert.deepEqual(result.unsettled,[]);
 const [initial,worked,final]=result.evidence;
 assert.deepEqual(result.evidence.map(turn=>[request(turn).role,request(turn).session]),[['assess','continuing'],['work','fresh'],['assess','continuing']]);
 assert.equal(final.continuity.resumed,true);assert.equal(final.sessionId,initial.sessionId);assert.notEqual(worked.sessionId,initial.sessionId);
 assert.deepEqual(commits,['Goal direct work round 1: complete','Slugify example baseline']);
 execFileSync(process.execPath,['--test','test/'],{cwd:join(out,'target')});
 assert.equal(request(initial).principles,readFileSync(join(repository,'docs/engineering-principles.md'),'utf8'));
 for(const name of ['provider.jsonl','observations.jsonl','report-submission.json'])assert.ok(existsSync(join(final.directory,name)),name);
 assert.match(readFileSync(join(out,'workspace','HANDOFF.md'),'utf8'),/Work round 1: implemented `slugify`/);
});

test('the exhausted walkthrough spends its single work round without achievement',()=>{
 const {result,commits}=walkthrough('--script','exhausted','--rounds','1');
 assert.equal(result.state,'exhausted');assert.equal(result.workRoundsUsed,1);assert.equal(result.assessments,2);
 assert.equal(result.assessment.decision,'continue');
 // The worker changed nothing, so the work round's boundary commit has nothing to record.
 assert.deepEqual(commits,['Slugify example baseline']);
});
