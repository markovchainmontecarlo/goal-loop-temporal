/** Records the ACP boundary of the pinned Claude or Codex adapter process. Loaded through NODE_OPTIONS=--import with GOAL_ACP_CAPTURE=<file>; it
 * is inert in every other process. Each JSON-RPC line the client sends to the adapter (stdin) and the adapter sends back (stdout) is
 * appended to the capture file as {direction,message}. */
import {appendFileSync} from 'node:fs';

const file=process.env.GOAL_ACP_CAPTURE;
if(file&&/claude-agent-acp[\\/]dist[\\/]index\.js$|codex-acp-patched\.mjs$/.test(process.argv[1]??'')){
 const lines=direction=>{let pending='';return chunk=>{
  pending+=Buffer.isBuffer(chunk)?chunk.toString('utf8'):String(chunk);
  const parts=pending.split('\n');pending=parts.pop();
  for(const line of parts)if(line.trim()){let message;try{message=JSON.parse(line);}catch{message={unparsed:line};}appendFileSync(file,JSON.stringify({direction,message})+'\n');}
 };};
 const received=lines('client-to-agent'),sent=lines('agent-to-client');
 const push=process.stdin.push;process.stdin.push=function(chunk,...rest){if(chunk!=null)received(chunk);return push.call(this,chunk,...rest);};
 const write=process.stdout.write;process.stdout.write=function(chunk,...rest){sent(chunk);return write.call(this,chunk,...rest);};
}
