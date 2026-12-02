/** Saved-plan admission: a worker handoff requires a nonempty saved plan (the handoff when no planning location is configured). */
import {readFileSync,realpathSync,existsSync,readdirSync,statSync} from 'node:fs';
import {join,resolve,relative,dirname,isAbsolute} from 'node:path';
import assert from 'node:assert/strict';
export function canonicalPlanningPath(path){let ancestor=resolve(path);while(!existsSync(ancestor))ancestor=dirname(ancestor);return resolve(realpathSync(ancestor),relative(ancestor,resolve(path)));}
export function planningArtifacts(planning,handoff){
 if(!planning)return [handoff];
 const root=canonicalPlanningPath(planning.root);
 return (planning.artifacts??['.']).map(file=>{assert.ok(!isAbsolute(file)&&!file.split('/').includes('..'),'Planning artifacts must stay beneath canonical root');const path=canonicalPlanningPath(join(root,file));assert.ok(path===root||path.startsWith(root+'/'),'Planning artifact escapes canonical root');return path;});
}
export function savedGoalPlanProblem(planning,handoff,plannedDirect){
 if(!plannedDirect)return savedPlanProblem(planning,handoff);
 if(!planning)return 'A designated PLAN.md is required before work';
 return savedPlanProblem({...planning,artifacts:['PLAN.md']},handoff);
}
/** Enumerate the complete admitted inventory, rejecting aliases before reading bytes. */
export function canonicalArtifactFiles(paths){
 const files=[],seen=new Set();
 const visit=(path,root)=>{
  const actual=canonicalPlanningPath(path);
  assert.ok(actual===root||actual.startsWith(root+'/'),'Canonical artifact alias escapes admitted snapshot');
  assert.ok(!seen.has(actual),'Canonical artifact alias or cycle duplicates snapshot');seen.add(actual);
  if(statSync(actual).isDirectory())for(const entry of readdirSync(actual))visit(join(actual,entry),root);
  else files.push(actual);
 };
 for(const path of paths)visit(path,canonicalPlanningPath(path));
 return files.sort();
}
/** The plan exists before work: a designated planning artifact, or the handoff without one, has content beyond headings. */
export function savedPlanProblem(planning,handoff){
 let files;try{files=canonicalArtifactFiles(planningArtifacts(planning,handoff));}catch(error){return 'The designated plan is missing ('+(error?.message??error)+'); save it before a worker handoff';}
 if(!files.some(path=>readFileSync(path,'utf8').split(/\r?\n/).some(line=>line.trim()&&!/^#+(?:\s|$)/.test(line))))return 'A nonempty saved plan is required before work: '+files.join(', ');
}
