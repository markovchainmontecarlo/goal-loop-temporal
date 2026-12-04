/** Full portable engineering instructions, read from the existing packaged Markdown owner. */
import {existsSync,readFileSync} from 'node:fs';
export function engineeringPrinciples(){
 const root=new URL(existsSync(new URL('../package.json',import.meta.url))?'../':'../../',import.meta.url);
 return readFileSync(new URL('docs/engineering-principles.md',root),'utf8');
}
