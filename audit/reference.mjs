/** Builds the reference implementation (openspec-temporal packages/pipeline at the audited commit) into a disposable directory, reading
 * the reference repository only through `git archive`. It runs the TypeScript build, the native lock helper copy and the Codex adapter
 * patch; the package's schema generation and Workflow bundle steps are not used by these comparisons. */
import {execFileSync} from 'node:child_process';
import {copyFileSync,existsSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

export const REFERENCE_COMMIT='19467ebc29c786aca8332635551dfb43abd9e21e';

/** Returns the built package root; GOAL_REFERENCE_ROOT reuses an earlier build. */
export function referenceRoot({repository=process.env.GOAL_REFERENCE_REPOSITORY,commit=REFERENCE_COMMIT}={}){
 if(process.env.GOAL_REFERENCE_ROOT)return process.env.GOAL_REFERENCE_ROOT;
 if(!repository)throw Error('Set GOAL_REFERENCE_REPOSITORY to the openspec-temporal checkout (or GOAL_REFERENCE_ROOT to a built packages/pipeline)');
 const out=mkdtempSync(join(tmpdir(),'goal-reference-')),root=join(out,'packages/pipeline');
 execFileSync('sh',['-c','git -C "$1" archive "$2" packages/pipeline | tar -x -C "$3"','sh',repository,commit,out],{stdio:'inherit'});
 execFileSync('npm',['ci','--ignore-scripts','--no-audit','--no-fund'],{cwd:root,stdio:'inherit'});
 execFileSync(join(root,'node_modules/.bin/tsc'),['-p','tsconfig.json'],{cwd:root,stdio:'inherit'});
 copyFileSync(join(root,'src/native-lock.py'),join(root,'dist/src/native-lock.py'));
 execFileSync(process.execPath,['scripts/patch-codex-acp.mjs'],{cwd:root,stdio:'inherit'});
 if(!existsSync(join(root,'dist/src/goal-workflow-host.js')))throw Error('Reference build incomplete: '+root);
 return root;
}
