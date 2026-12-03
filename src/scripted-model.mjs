/** Credential-free model for the walkthrough: a loopback Anthropic Messages server that the pinned Claude ACP adapter calls with a dummy
 * API key. It replays a scripted tool sequence for each assessment and work turn, so the real adapter, MCP tool bridge, host command,
 * report submission and Temporal loop all run without paid inference. Only the model's choices are scripted. */
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';

/** The credential-free account route. On an account profile the runtime removes API keys and base-URL overrides from the adapter's
 * environment, so the disposable HOME's Claude user settings point Claude Code at the scripted model, and a placeholder subscription
 * token gives the session an account identity. That identity is what lets assessor sessions continue, as they do by default.
 * PLAYWRIGHT_BROWSERS_PATH keeps the caller's installed browsers reachable for a declared preview.
 * Returns the environment variables to apply to the Worker process. */
export function scriptedAccount(home,url){
 mkdirSync(join(home,'.claude'),{recursive:true});
 writeFileSync(join(home,'.claude','settings.json'),JSON.stringify({env:{ANTHROPIC_BASE_URL:url}},null,2)+'\n');
 // The disposable HOME would hide the installed Playwright browsers that a declared preview launches; keep their native location.
 const browsers=process.env.PLAYWRIGHT_BROWSERS_PATH??join(homedir(),...(process.platform==='darwin'?['Library','Caches']:process.platform==='win32'?['AppData','Local']:['.cache']),'ms-playwright');
 return {HOME:home,CLAUDE_CODE_OAUTH_TOKEN:'scripted-local-only',CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',PLAYWRIGHT_BROWSERS_PATH:browsers};
}

/** A shipped example script name (achieved, exhausted) or a script file path. */
export const scriptPath=script=>/[\\/]|\.json$/.test(script)?resolve(script):fileURLToPath(new URL('../../examples/slugify/scripts/'+script+'.json',import.meta.url));

const ROLE_MARKERS={assess:'You are the independent assessment agent for one turn of a durable goal workflow.',work:'Work toward the confirmed goal within the user\'s explicit constraints and execution limits.'};
const text=content=>typeof content==='string'?content:(content??[]).map(block=>block.type==='text'?block.text:'').join('');

/** script: {assess:Step[][],work:Step[][]}; a Step is {tool,input} or {text}. A turn is the latest role prompt in the conversation, so a
 * continuing session's later prompts are new turns. Turns are counted per role in order of first appearance; a turn beyond the script
 * repeats the role's last scripted turn. After the steps, the model ends its turn with a short acknowledgment. */
export async function startScriptedModel(script,{onRequest}={}){
 const turns={assess:new Map(),work:new Map()};
 const server=createServer(async(req,res)=>{
  let body='';for await(const chunk of req)body+=chunk;
  if(!req.url.includes('/messages')){res.writeHead(200,{'content-type':'application/json'});res.end('{}');return;}
  const request=JSON.parse(body||'{}');onRequest?.(request);
  // Identifiers derive from the conversation alone, so identical conversations receive identical replies.
  const conversation=createHash('sha256').update(JSON.stringify(request.messages??[])).digest('hex');
  const emit=(event,data)=>res.write(`event: ${event}\ndata: ${JSON.stringify({type:event,...data})}\n\n`);
  const reply=block=>{
   if(!request.stream){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({id:'scripted',type:'message',role:'assistant',model:request.model,content:[block.type==='tool_use'?block:{type:'text',text:block.text}],stop_reason:block.type==='tool_use'?'tool_use':'end_turn',stop_sequence:null,usage:{input_tokens:1,output_tokens:1}}));return;}
   res.writeHead(200,{'content-type':'text/event-stream'});
   emit('message_start',{message:{id:'msg_'+conversation.slice(0,16),type:'message',role:'assistant',model:request.model,content:[],stop_reason:null,stop_sequence:null,usage:{input_tokens:1,output_tokens:0}}});
   emit('content_block_start',{index:0,content_block:block.type==='tool_use'?{type:'tool_use',id:block.id,name:block.name,input:{}}:{type:'text',text:''}});
   emit('content_block_delta',{index:0,delta:block.type==='tool_use'?{type:'input_json_delta',partial_json:JSON.stringify(block.input)}:{type:'text_delta',text:block.text}});
   emit('content_block_stop',{index:0});
   emit('message_delta',{delta:{stop_reason:block.type==='tool_use'?'tool_use':'end_turn',stop_sequence:null},usage:{output_tokens:1}});
   emit('message_stop',{});res.end();
  };
  const messages=request.messages??[],roleOf=message=>message.role==='user'?Object.keys(ROLE_MARKERS).find(key=>text(message.content).includes(ROLE_MARKERS[key])):undefined;
  const start=messages.findLastIndex(message=>roleOf(message)),role=start<0?undefined:roleOf(messages[start]);
  // Auxiliary requests (session titles, validation) carry no tools; they are answered without consuming a scripted step.
  if(!role||!request.stream||!request.tools?.length){reply({type:'text',text:'Scripted session'});return;}
  const key=createHash('sha256').update(text(messages[start].content)).digest('hex'),seen=turns[role];if(!seen.has(key))seen.set(key,seen.size);
  const scripted=script[role]??[],steps=scripted[Math.min(seen.get(key),scripted.length-1)]??[];
  const step=steps[messages.slice(start).filter(message=>message.role==='assistant').length];
  if(!step){reply({type:'text',text:'Report submitted.'});return;}
  if(step.text!==undefined){reply({type:'text',text:step.text});return;}
  reply({type:'tool_use',id:'toolu_'+conversation.slice(0,20),name:step.tool,input:step.input});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {url:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(resolve=>{server.closeAllConnections();server.close(()=>resolve());})};
}
