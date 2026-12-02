/** Pure description of the native settings the host sends, shared by execution guidance and offline inspection. No provider discovery. */
import {claudeSessionOptions,bashDisallowed} from './agent-acp.mjs';
const builtinProfile=profile=>profile?.builtin==='codex'||profile?.builtin==='claude';
export const policyReasons={
 transport:{category:'historical-workaround',reason:'Pinned WebSocket reuse exhibited a five-minute idle timeout; HTTP retains account continuity.',owner:'architecture/agent-access/explicit-adapter-provisioning'},
 identity:{category:'guarantee',reason:'No silent substitution of provider, model, account or execution resource.',owner:'architecture/agent-access/governed-configuration'},
 conformanceBrowser:{category:'role-restriction',reason:'Formal assessment observes only admitted disposable environments and declared effects.',owner:'architecture/conformance-assessment/browser-boundaries'}
};
const defaultMode=profile=>profile?.builtin==='codex'?'agent-full-access':profile?.builtin==='claude'?'bypassPermissions':'adapter default';
/** Offline unsupported combinations established without starting a provider. */
function unsupported(profile,{repositoryRead}={}){
 const rows=[];const options=claudeSessionOptions(profile),inline=options.settings&&typeof options.settings==='object'?options.settings:{};
 const optedOut=options.allowDangerouslySkipPermissions===false||inline.permissions?.disableBypassPermissionsMode==='disable';
 if(profile?.builtin==='claude'&&!repositoryRead&&profile.configOptions?.mode===undefined&&!optedOut&&typeof process.geteuid==='function'&&process.geteuid()===0&&!process.env.IS_SANDBOX)rows.push('Claude bypassPermissions is unavailable when running as root without IS_SANDBOX; turns are refused');
 if(repositoryRead&&profile?.configOptions?.mode!==undefined)rows.push('configOptions.mode is refused on the repository-read route');
 return rows;
}
/** Requested and default configuration the host sends for one route. Inspection does not model provider settings-file precedence. */
export function describePolicy(profile,{role,repositoryRead=false,hostCommand=false,backend}={}){
 if(backend==='model')return {route:'model',tools:'host source readers only; the model backend has no operating-system toolkit',providerObservation:'unobserved'};
 if(backend==='harness')return {route:'harness',restriction:'repository-read only; full-access Claude authoring uses an ACP Claude profile',tools:'host source readers only',providerObservation:'unobserved'};
 const native=builtinProfile(profile),configured=profile?.configOptions?.mode;
 // A caller-native disallowedTools entry for Bash removes the host command from the session.
 hostCommand=hostCommand&&!repositoryRead&&!bashDisallowed(profile);
 return {role,access:repositoryRead?'repository-read':native?'full provider access':'custom adapter host tools',
  mode:{configured:configured??null,default:repositoryRead?(profile?.builtin==='codex'?'read-only':'adapter default with native tools disabled'):defaultMode(profile),origin:configured!==undefined?'configured':'default',effective:'read back from the session at run time'},
  configOptions:profile?.configOptions??{},
  ...(profile?.builtin==='claude'?{sessionMeta:Object.keys(claudeSessionOptions(profile)),...(hostCommand?{toolAliases:{Bash:'host command'},disallowedTools:'caller entries plus Bash'}:bashDisallowed(profile)?{commands:'none: sessionMeta disallowedTools removes Bash, so no host command is supplied'}:{})}:{}),
  ...(profile?.builtin==='codex'?{codexConfig:Object.keys(profile.codexConfig??{}),transport:'http-responses'}:{transport:'adapter-owned'}),
  nativeRestrictions:repositoryRead?'repository-read: provider tools, settings sources, plugins and ambient MCP suppressed':configured!==undefined||Object.keys(claudeSessionOptions(profile)).length||Object.keys(profile?.codexConfig??{}).length?'explicit native configuration':'none selected',
  hostReaderExclusions:'SourceRoot.exclude filters the named host readers only; it does not restrict native tools',
  instructionSources:repositoryRead?'maintained role prompt and full portable principles; ambient provider instructions suppressed':'maintained role prompt, full portable principles and provider-loaded instructions and skills, subordinate to the confirmed goal and maintained prompts',
  unsupported:unsupported(profile,{repositoryRead}),
  providerObservation:'unobserved',qualification:'offline description of requested and default configuration, not actual-provider qualification'};
}
/** Provider and preview verification guidance for Goal roles; networking follows the selected native mode. */
export function goalVerificationInstructions(role='work'){
 return 'Named host operations, including open_preview, run with host authority; use only their tool descriptions. Use configured services or the declared preview; do not self-daemonize servers or databases from commands. If required verification is unavailable, identify the failed operation and host-owned prerequisite, retain missing proof, report it to its owner and continue the remaining goal work using the supplied capabilities. Application source edits or repeated command variants cannot repair missing host access. '+(role==='assess'?'Assessors receive no capability-module action tools; their commands are recorded effects and may only observe and verify: independently read admitted result artifacts and actual image pixels. Trusted smoke evidence proves access only; candidate-controlled checks and screenshots remain worker claims, not independent acceptance or whole-goal achievement.':'Read actual result artifacts and image pixels. Tool access alone does not establish that the required behavior works.')+' When ordinary tools cannot observe a live preview, a separately admitted observe operation is required.';
}
