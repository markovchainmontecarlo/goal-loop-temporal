/** Full portable engineering instructions, read from the existing packaged Markdown owner. */
import {existsSync,readFileSync} from 'node:fs';
export function engineeringPrinciples(){
 const root=new URL(existsSync(new URL('../package.json',import.meta.url))?'../':'../../',import.meta.url);
 return readFileSync(new URL('docs/engineering-principles.md',root),'utf8');
}
/** Preserve role assignments and avoid duplicating guidance already supplied by Goal. */
export function withEngineeringGuidance(assignment){
 const principles=engineeringPrinciples();
 return assignment.includes(principles)?assignment:assignment+'\n\n## Required engineering guidance\nRead and apply the complete principles below before choosing, implementing or judging an approach. Design toward the intended end state, use existing native capabilities, make the engineering decisions needed to finish, and remove replaced machinery. Apply these principles to the user’s application and dependencies as well as workflow implementation. Follow the assignment and instruction priority.\n\n'+principles;
}
