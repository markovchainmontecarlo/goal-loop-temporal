/** Built-in declared local preview plus host browser server for agent turns. Host authority, turn lifetime, one pair at a time. */
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {createRequire} from 'node:module';
import {createWriteStream,writeFileSync,realpathSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {z} from 'zod';
import {settleGroup,trackGroup} from './host-process.mjs';
import {worktreeTree} from '../tools/execution-candidates.mjs';
const require=createRequire(import.meta.url);
const startupMs=120000;
export {previewSchema} from '../tools/candidate-environment.mjs';
/** The pinned Playwright client a worker loads to connect to the returned endpoint. */
export const previewClient=()=>dirname(realpathSync(require.resolve('playwright-core')));
const freePort=()=>new Promise((resolve,reject)=>{const server=createServer();server.once('error',reject);server.listen(0,'127.0.0.1',()=>{const {port}=server.address();server.close(()=>resolve(port));});});
const sourceTree=cwd=>{try{return worktreeTree(cwd);}catch{return 'unidentified';}};

/**
 * open_preview starts the declared command once with host authority, waits for its origin, launches a host Chromium server and returns
 * launch facts. A repeated call settles the previous pair first. close() settles both at turn end. Browser and preview run with host
 * authority; screenshots and later source state remain worker observations, not exact launch-bound proof.
 * Each call owns one pair from its first step: close/cancel/replacement settle that pair once, including a browser whose launch
 * returns afterwards, and a superseded call never becomes the current endpoint.
 */
export function createPreviewTool({preview,cwd,directory,signal}){
 let active,opened=0;const settling=new Set();
 // Playwright starts the browser server as its own group leader; it is recorded like the preview command so owner loss settles both.
 const settle=pair=>pair.settled??=(pair.closed=true,(async()=>{
  const group=settleGroup(pair.pid,{graceMs:2000}).finally(()=>pair.release?.());
  try{const browser=await pair.launch?.catch(()=>undefined);try{await browser?.close();}finally{await settleGroup(browser?.process()?.pid,{graceMs:2000}).finally(()=>pair.releaseBrowser?.());}}finally{await group;}
 })());
 const close=async()=>{const current=active;active=undefined;if(current)settling.add(settle(current));await Promise.all(settling);};
 signal?.addEventListener('abort',()=>{void close().catch(()=>{});},{once:true});
 const run=async()=>{
  signal?.throwIfAborted();
  const pair={},previous=active;active=pair;if(previous)settling.add(settle(previous));await Promise.all(settling);
  const stale=()=>pair.closed||signal?.aborted,cancelled=extra=>({state:'cancelled',reason:'The preview was closed or replaced before startup completed; its processes were settled.',...extra});
  const fail=async result=>{if(active===pair)active=undefined;await settle(pair);return result;};
  const index=++opened,port=await freePort(),fill=value=>value.split('{port}').join(String(port)),origin=fill(preview.origin);
  const output={stdout:join(directory,'preview-'+index+'.stdout'),stderr:join(directory,'preview-'+index+'.stderr')};
  if(stale())return cancelled({origin});
  const child=spawn(preview.command.executable,preview.command.args.map(fill),{cwd,detached:true,env:{...process.env,PORT:String(port),PREVIEW_ORIGIN:origin},stdio:['ignore','pipe','pipe']});
  pair.pid=child.pid;pair.release=trackGroup(child.pid);
  for(const name of ['stdout','stderr'])child[name].pipe(createWriteStream(output[name],{mode:0o600}));
  let exited=false;child.once('exit',()=>{exited=true;});child.once('error',()=>{exited=true;});
  const launch={worktree:cwd,sourceTree:sourceTree(cwd),origin,database:preview.database??null,observationDirectory:directory,startedAt:new Date().toISOString()};
  const deadline=Date.now()+startupMs;let ready=false;
  while(!ready&&!exited&&Date.now()<deadline&&!stale()){try{await fetch(origin,{signal:AbortSignal.timeout(2000)});ready=true;}catch{await new Promise(resolve=>setTimeout(resolve,250));}}
  if(stale())return cancelled({origin,output,launch});
  if(!ready)return fail({state:'failed',reason:exited?'Preview command exited before its origin responded':'Preview origin did not respond within the startup bound',origin,output,launch});
  const {chromium}=await import('playwright-core');
  if(stale())return cancelled({origin,output,launch});
  let browser;try{browser=await (pair.launch=chromium.launchServer({headless:true}).then(server=>{pair.releaseBrowser=trackGroup(server.process()?.pid);return server;}));}catch(error){return fail({state:'failed',reason:'Host browser server failed to start: '+String(error?.message??error),origin,output,launch});}
  if(stale())return cancelled({origin,output,launch});
  writeFileSync(join(directory,'launch-'+index+'.json'),JSON.stringify(launch,null,2)+'\n',{mode:0o600});
  return {state:'open',origin,endpoint:browser.wsEndpoint(),client:previewClient(),observationDirectory:directory,output,launch,
   usage:`const {chromium}=require(${JSON.stringify(previewClient())});const browser=await chromium.connect(endpoint);const page=await browser.newPage({viewport:{width:1280,height:800}});await page.goto(origin);await page.screenshot({path:<observationDirectory>/desktop.png}); then repeat with a narrow viewport such as 390x844.`,
   claims:'Launch facts are host-known. Screenshots, viewports, capture times and later source changes are worker observations, not exact accepted visual verification.'};
 };
 return {close,tool:{description:'Start the declared local preview and a host-owned browser server for this turn. Returns origin, browser endpoint, the compatible Playwright client path and the observation directory for screenshots. Runs with host authority; calling again replaces the previous pair.',input:z.object({}),run}};
}
