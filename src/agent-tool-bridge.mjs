/** One invocation's in-process MCP endpoint; existing host closures own all effects. */
import {createServer} from 'node:http';import {randomBytes,timingSafeEqual} from 'node:crypto';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
const authorized=(req,secret)=>{const supplied=Buffer.from(req.headers.authorization??''),expected=Buffer.from('Bearer '+secret);return supplied.length===expected.length&&timingSafeEqual(supplied,expected);};
/** Control I/O can end at turn completion; dispatched tool effects must settle before teardown. */
export async function createAgentToolBridge(name,definitions,{control,onLifecycle}={}){
 const secret=randomBytes(32).toString('hex'),controlSecret=control?randomBytes(32).toString('hex'):undefined;
 const servers=new Map(),effects=new Set(),requests=new Set(),teardowns=new Set(),failures=[];
 let closed=false,toolsClosed=false,closing,stopControl;const controlEnded=new Promise(resolve=>stopControl=resolve);
 const stage=phase=>onLifecycle?.({type:'bridge-cleanup',phase,effects:effects.size,requests:requests.size,transports:servers.size,teardowns:teardowns.size});
 const track=async work=>{effects.add(work);try{return await work;}finally{effects.delete(work);}};
 const closeServer=server=>{
  if(servers.get(server))return servers.get(server);
  const work=Promise.resolve().then(()=>server.close()).catch(error=>{failures.push(error);stage('transport-failed');}).finally(()=>{servers.delete(server);teardowns.delete(work);});
  servers.set(server,work);teardowns.add(work);return work;
 };
 const handle=async(req,res)=>{
  requests.add(req);res.once('close',()=>requests.delete(req));
  if(control&&!closed&&req.url==='/control'&&req.method==='POST'&&authorized(req,controlSecret)){
   const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>1048576){res.writeHead(413);res.end();return;}chunks.push(chunk);}
   let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{res.writeHead(400);res.end();return;}
   if(closed){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({outcome:'next-turn'}));return;}
   // Losing the endpoint after dispatch cannot prove whether steering injected.
   const value=await Promise.race([Promise.resolve().then(()=>control(body)),controlEnded.then(()=>({outcome:'uncertain'}))]);
   if(!res.destroyed){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(value));}return;
  }
  if(closed||req.url!=='/mcp'||req.method!=='POST'||!authorized(req,secret)){res.writeHead(403);res.end();return;}
  const server=new McpServer({name,version:'1'}),transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});servers.set(server,undefined);
  for(const [tool,definition]of Object.entries(definitions))server.registerTool(tool,{description:definition.description,inputSchema:definition.schema},async args=>{if(closed||toolsClosed)throw Error('Invocation tool admission closed');return await track(Promise.resolve().then(()=>definition.handler(args)));});
  res.once('close',()=>{void closeServer(server);});
  await server.connect(transport);await transport.handleRequest(req,res);
 };
 // Node does not consume rejected promises returned by a createServer callback.
 const listener=createServer((req,res)=>{void handle(req,res).catch(error=>{if(!res.destroyed){if(!res.headersSent)res.writeHead(Number.isInteger(error?.status)?error.status:500);res.end();}});});
 await new Promise((resolve,reject)=>{listener.once('error',reject);listener.listen(0,'127.0.0.1',resolve);});
 const port=listener.address().port;
 return {server:{type:'http',name,url:'http://127.0.0.1:'+port+'/mcp',headers:[{name:'Authorization',value:'Bearer '+secret}]},allowedTools:Object.keys(definitions).map(tool=>'mcp__'+name+'__'+tool),
  ...(control?{control:{url:'http://127.0.0.1:'+port+'/control',credential:controlSecret}}:{}),
  redact:value=>{let text=String(value).split(secret).join('[REDACTED-BRIDGE]');if(controlSecret)text=text.split(controlSecret).join('[REDACTED-BRIDGE]');return text;},
  stopTools(){toolsClosed=true;},
  close(){return closing??=(async()=>{
   closed=true;toolsClosed=true;stage('admission-stopped');stopControl();
   const listening=new Promise((resolve,reject)=>listener.close(error=>error?reject(error):resolve()));
   // Partial bodies and disconnected clients own no business effect. End their I/O
   // before draining effects, while keeping every already-dispatched handler joined.
   for(const request of requests)request.destroy();listener.closeAllConnections();
   stage('effects-draining');await Promise.allSettled([...effects]);stage('effects-settled');
   stage('transports-closing');await Promise.all([...servers.keys()].map(closeServer));await Promise.all([...teardowns]);stage('transports-settled');
   stage('listener-closing');await listening;stage('listener-settled');
   if(failures.length)throw new AggregateError(failures,'Invocation transport cleanup failed');
  })();}};
}
