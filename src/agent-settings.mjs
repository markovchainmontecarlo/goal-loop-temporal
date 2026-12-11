/** Tool and service guidance for Goal roles; networking follows the selected native mode. */
export function goalToolInstructions(role='work'){
 const operations='Use named host operations according to their tool descriptions. Use configured services or the declared preview; keep server and database lifecycle with the existing owner.';
 if(role==='work')return operations;
 return operations+' Assessment has observation tools. When an observation is unavailable, identify the failed operation and the host-owned prerequisite. When ordinary tools cannot observe a live preview, use an admitted observation operation. Smoke evidence establishes access. Judge the behavior against the Goal using actual results and applicable retained evidence.';
}
